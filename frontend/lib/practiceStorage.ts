import type { Answer, MCQ } from '@/lib/types';

/**
 * Saves an in-progress practice session on the device, so it survives
 * refreshes and iOS killing the home-screen app in the background.
 */
const KEY = 'medigify-practice-session-v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface SavedPracticeSession {
  /** Practice filters (URL query) this session was created for. */
  paramsKey: string;
  questions: MCQ[];
  currentIndex: number;
  answers: [string, Answer][];
  isComplete: boolean;
  savedAt: number;
}

export function loadPracticeSession(paramsKey: string): SavedPracticeSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedPracticeSession;
    const fresh = Date.now() - saved.savedAt < MAX_AGE_MS;
    if (saved.paramsKey !== paramsKey || saved.isComplete || !fresh || !saved.questions?.length) {
      return null;
    }
    return saved;
  } catch {
    return null;
  }
}

export function savePracticeSession(data: Omit<SavedPracticeSession, 'savedAt'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
  } catch {
    // Storage full / private mode — session just won't survive a reload.
  }
}

export function clearPracticeSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
