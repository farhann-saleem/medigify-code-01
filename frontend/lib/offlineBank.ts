'use client';

import { createClient, getSessionUser } from '@/lib/supabase/client';
import type { MCQ } from '@/lib/types';

/**
 * Offline copy of the MCQs a student may use, kept in IndexedDB.
 *
 * - The bank on the server changes once a day (5:00 AM publish, migration 009),
 *   so the phone asks bank_version() at most every 30 minutes and only
 *   downloads when it changed: everything the first time (or after buying a
 *   module), afterwards only the MCQs published since the last sync.
 * - Owned modules: every MCQ. Other modules: a fixed 5 per subject.
 * - Answers made offline go into an outbox and are sent once back online.
 */

const DB_NAME = 'medigify-offline';
const DB_VERSION = 1;
const SYNC_EVERY_MS = 30 * 60 * 1000;

type Meta = {
  userId: string;
  version: string | null;
  owned: string[];
  syncedAt: number;
  count: number;
};

type OutboxItem = { id?: number; table: 'question_attempts' | 'test_results'; rows: Record<string, unknown>[] };

let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('questions')) d.createObjectStore('questions', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readMeta(): Promise<Meta | null> {
  const d = await db();
  return (await request(d.transaction('meta').objectStore('meta').get('bank'))) ?? null;
}

async function allQuestions(): Promise<MCQ[]> {
  const d = await db();
  return request(d.transaction('questions').objectStore('questions').getAll() as IDBRequest<MCQ[]>);
}

/** True when the failure means "no connection" rather than a real error. */
export function isOfflineError(e: unknown) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = String((e as { message?: string })?.message ?? e);
  return /Failed to fetch|NetworkError|Load failed|network/i.test(msg);
}

// ── Sync ───────────────────────────────────────────────────────────────────

let syncing: Promise<void> | null = null;

/** Download or patch the offline bank, then send queued answers. Safe to call often. */
export function syncOfflineBank({ force = false } = {}): Promise<void> {
  if (typeof indexedDB === 'undefined' || (typeof navigator !== 'undefined' && !navigator.onLine)) return Promise.resolve();
  syncing ??= (async () => {
    try {
      await flushOutbox();
      await syncBank(force);
    } catch (e) {
      if (!isOfflineError(e)) console.warn('[Medigify] offline sync failed:', e);
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

async function syncBank(force: boolean) {
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return;

  let meta = await readMeta();
  if (meta && meta.userId !== user.id) {
    await clearOfflineBank();
    meta = null;
  }
  if (meta && !force && Date.now() - meta.syncedAt < SYNC_EVERY_MS) return;

  const [{ data: version, error: vErr }, { data: owned, error: oErr }] = await Promise.all([
    supabase.rpc('bank_version'),
    supabase.rpc('my_active_modules'),
  ]);
  if (vErr || oErr) throw vErr ?? oErr;

  const ownedNow = [...((owned as string[] | null) ?? [])].sort();
  const sameOwned = !!meta && meta.owned.join('|') === ownedNow.join('|');
  if (meta && sameOwned && meta.version === version) {
    await writeMeta({ ...meta, syncedAt: Date.now() });
    return;
  }

  const since = meta && sameOwned ? meta.version : null;
  const { data, error } = await supabase.rpc('my_bank', { p_since: since });
  if (error) throw error;
  const bank = data as { version: string; owned: string[] | null; full: boolean; owned_rows: MCQ[]; free_rows: MCQ[]; removed: string[] };
  const ownedSet = new Set(bank.owned ?? []);

  // Patch: drop the old free sample (anything outside owned modules) and removed MCQs.
  const removed = new Set(bank.removed);
  const drop = bank.full ? [] : (await allQuestions()).filter((q) => !ownedSet.has(q.module) || removed.has(q.id)).map((q) => q.id);

  const d = await db();
  const tx = d.transaction(['questions', 'meta'], 'readwrite');
  const store = tx.objectStore('questions');
  if (bank.full) store.clear();
  for (const id of drop) store.delete(id);
  for (const q of [...bank.owned_rows, ...bank.free_rows]) store.put(q);
  const countReq = store.count();
  countReq.onsuccess = () => {
    tx.objectStore('meta').put(
      { userId: user.id, version: bank.version, owned: [...ownedSet].sort(), syncedAt: Date.now(), count: countReq.result } satisfies Meta,
      'bank',
    );
  };
  await done(tx);
}

async function writeMeta(meta: Meta) {
  const d = await db();
  const tx = d.transaction('meta', 'readwrite');
  tx.objectStore('meta').put(meta, 'bank');
  await done(tx);
}

/** Forget everything (sign out, or another account on this phone). */
export async function clearOfflineBank() {
  if (typeof indexedDB === 'undefined') return;
  const d = await db();
  const tx = d.transaction(['questions', 'meta', 'outbox'], 'readwrite');
  tx.objectStore('questions').clear();
  tx.objectStore('meta').clear();
  tx.objectStore('outbox').clear();
  await done(tx);
}

export async function offlineBankInfo() {
  try {
    const meta = await readMeta();
    return meta ? { count: meta.count, version: meta.version, owned: meta.owned } : null;
  } catch {
    return null;
  }
}

// ── Use offline ────────────────────────────────────────────────────────────

export interface LocalFilters {
  modules?: string[];
  subjects?: string[];
  topics?: string[];
  difficulties?: string[];
}

function matches(q: MCQ, f: LocalFilters) {
  return (
    (!f.modules?.length || f.modules.includes(q.module)) &&
    (!f.subjects?.length || f.subjects.includes(q.subject)) &&
    (!f.topics?.length || f.topics.includes(q.topic ?? '')) &&
    (!f.difficulties?.length || f.difficulties.includes(q.difficulty))
  );
}

/** Same rules as the server: the phone only holds what this user may see. */
export async function pickOfflineQuestions(f: LocalFilters & { count: number }): Promise<MCQ[]> {
  const all = (await allQuestions()).filter((q) => matches(q, f));
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, Math.max(1, Math.min(f.count, 200)));
}

export async function offlineQuestionsById(ids: string[]): Promise<Map<string, MCQ>> {
  const want = new Set(ids);
  return new Map((await allQuestions()).filter((q) => want.has(q.id)).map((q) => [q.id, q]));
}

/** Catalog counts from the offline copy (module/subject/topic/difficulty). */
export async function offlineCatalog() {
  const map = new Map<string, { block: string | null; module: string; subject: string; topic: string | null; difficulty: string; academic_year: number | null; n: number }>();
  for (const q of await allQuestions()) {
    const key = [q.module, q.subject, q.topic, q.difficulty].join('|');
    const row = map.get(key) ?? { block: q.block ?? null, module: q.module, subject: q.subject, topic: q.topic, difficulty: q.difficulty, academic_year: q.academic_year, n: 0 };
    row.n++;
    map.set(key, row);
  }
  return [...map.values()];
}

// ── Outbox: answers made without a connection ──────────────────────────────

export async function queueWrite(table: OutboxItem['table'], rows: Record<string, unknown>[]) {
  const d = await db();
  const tx = d.transaction('outbox', 'readwrite');
  tx.objectStore('outbox').add({ table, rows } satisfies OutboxItem);
  await done(tx);
}

/** The signed-in user's id, even offline (from the last sync). */
export async function offlineUserId(): Promise<string | null> {
  try {
    return (await readMeta())?.userId ?? null;
  } catch {
    return null;
  }
}

async function flushOutbox() {
  const d = await db();
  const items = await request(d.transaction('outbox').objectStore('outbox').getAll() as IDBRequest<OutboxItem[]>);
  if (!items.length) return;
  const supabase = createClient();
  for (const item of items) {
    const { error } = await supabase.from(item.table).insert(item.rows);
    if (error && isOfflineError(error)) return; // still offline: try again later
    if (error) console.warn(`[Medigify] dropped queued ${item.table}:`, error.message);
    const tx = d.transaction('outbox', 'readwrite');
    tx.objectStore('outbox').delete(item.id!);
    await done(tx);
  }
}
