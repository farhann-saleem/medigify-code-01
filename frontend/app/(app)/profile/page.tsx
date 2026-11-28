'use client';

import { clearOfflineBank } from '@/lib/offlineBank';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Moon,
  Smartphone,
  Sun,
} from 'lucide-react';
import { createClient, getSessionUser } from '@/lib/supabase/client';
import { useUserPlan } from '@/hooks/useUserPlan';
import { useTheme } from '@/hooks/useTheme';
import { MODULES, MODULE_VALIDITY_DAYS, getDaysRemaining } from '@/lib/pricing';
import { mapAuthErrorMessage, normalizeText } from '@/lib/auth';
import { fetchMyStats } from '@/lib/questions';

const ACADEMIC_YEARS = [1, 2, 3, 4, 5];

interface ProfileData {
  first_name: string;
  last_name: string;
  username: string;
  examining_body_id: string;
  college_id: string;
  academic_year: number | null;
}

interface StudyNumbers {
  answered: number;
  accuracy: number | null;
  tests: number;
  cards: number;
}

/* ── small building blocks ───────────────────────────────────────────── */

/** Collapsible settings group: header shows title + one-line summary; tap to open. */
function Group({
  title,
  summary,
  open,
  onToggle,
  action,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = `group-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section className="mt-3 overflow-hidden rounded-[22px] border border-border">
      <div className="flex items-center">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-h-[60px] flex-1 items-center gap-3 px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="display block text-[19px] text-text-primary">{title}</span>
            {summary && <span className="block truncate text-sm text-text-secondary">{summary}</span>}
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-text-secondary transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && action && <div className="pr-3">{action}</div>}
      </div>
      {open && (
        <div id={id} className="divide-y divide-border border-t border-border">
          {children}
        </div>
      )}
    </section>
  );
}

function Row({ label, value, muted }: { label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className="flex min-h-[54px] items-center justify-between gap-4 px-4 py-3">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`truncate text-right text-[15px] font-medium ${muted ? 'text-text-secondary' : 'text-text-primary'}`}>{value || 'Not set'}</span>
    </div>
  );
}

function LinkRow({
  href,
  icon: Icon,
  label,
  hint,
  external,
}: {
  href: string;
  icon: typeof Mail;
  label: string;
  hint?: string;
  external?: boolean;
}) {
  const inner = (
    <>
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-bg-surface">
        <Icon className="h-4 w-4 text-text-primary" />
      </span>
      <span className="flex-1 text-[15px] font-medium text-text-primary">{label}</span>
      {hint && <span className="text-sm text-text-secondary">{hint}</span>}
      <ChevronRight className="h-4 w-4 text-text-secondary" />
    </>
  );
  const cls = 'flex min-h-[54px] items-center gap-3 px-4 py-2.5 hover:bg-bg-surface-hover';
  return external ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/* ── page ────────────────────────────────────────────────────────────── */

export default function ProfilePage() {
  const router = useRouter();
  const { isPro, isPremium, purchasedModules, allPurchasedModules, modulesExpiry, error: planError } = useUserPlan();
  const { theme, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [profile, setProfile] = useState<ProfileData>({
    first_name: '',
    last_name: '',
    username: '',
    examining_body_id: '',
    college_id: '',
    academic_year: null,
  });
  const [draft, setDraft] = useState<ProfileData>(profile);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [numbers, setNumbers] = useState<StudyNumbers | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const toggleGroup = (g: string) => setOpenGroup((cur) => (cur === g ? null : g));

  useEffect(() => {
    let alive = true;
    void (async () => {
      const supabase = createClient();
      const user = await getSessionUser(supabase);
      if (!user) {
        router.push('/login');
        return;
      }
      setUserEmail(user.email ?? '');

      const [profileRes, stats, tests, cards] = await Promise.allSettled([
        supabase
          .from('profiles')
          .select('first_name, last_name, username, examining_body_id, college_id, academic_year')
          .eq('id', user.id)
          .single(),
        fetchMyStats(),
        supabase.from('test_results').select('id', { count: 'exact', head: true }),
        supabase.from('flashcards').select('id', { count: 'exact', head: true }),
      ]);
      if (!alive) return;

      if (profileRes.status === 'fulfilled' && profileRes.value.data) {
        const d = profileRes.value.data;
        const p: ProfileData = {
          first_name: d.first_name ?? '',
          last_name: d.last_name ?? '',
          username: d.username ?? '',
          examining_body_id: d.examining_body_id ?? '',
          college_id: d.college_id ?? '',
          academic_year: d.academic_year ?? null,
        };
        setProfile(p);
        setDraft(p);
      } else {
        const msg = profileRes.status === 'fulfilled' ? profileRes.value.error?.message : undefined;
        setLoadError(msg ? mapAuthErrorMessage(msg) : 'We could not load your profile.');
      }

      const st = stats.status === 'fulfilled' ? stats.value : null;
      const total = Number(st?.total ?? 0);
      setNumbers({
        answered: Number(st?.unique_attempted ?? 0),
        accuracy: total ? Math.round((Number(st?.correct ?? 0) / total) * 100) : null,
        tests: tests.status === 'fulfilled' ? (tests.value.count ?? 0) : 0,
        cards: cards.status === 'fulfilled' ? (cards.value.count ?? 0) : 0,
      });
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  const startEditing = () => {
    setOpenGroup('personal');
    setDraft({ ...profile });
    setIsEditing(true);
    setSaveSuccess(false);
    setSaveError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      const supabase = createClient();
      const user = await getSessionUser(supabase);
      if (!user) throw new Error('Not logged in');
      const first = normalizeText(draft.first_name);
      const last = normalizeText(draft.last_name);
      const { error } = await supabase
        .from('profiles')
        .update({ first_name: first, last_name: last, academic_year: draft.academic_year })
        .eq('id', user.id);
      if (error) throw error;
      setProfile({ ...draft, first_name: first, last_name: last });
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: unknown) {
      setSaveError(mapAuthErrorMessage(err instanceof Error ? err.message : 'Failed to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await createClient().auth.signOut();
    // The MCQs saved on this phone belong to this account.
    await clearOfflineBank().catch(() => {});
    router.push('/');
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-6 sm:px-6">
        <div className="h-[230px] animate-pulse rounded-[28px] bg-bg-surface" />
        <div className="mt-8 h-44 animate-pulse rounded-[22px] bg-bg-surface" />
      </div>
    );
  }

  const displayName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || profile.username || 'Student';
  const initials =
    profile.first_name && profile.last_name
      ? `${profile.first_name[0]}${profile.last_name[0]}`.toUpperCase()
      : (profile.first_name?.[0] ?? profile.username?.[0] ?? 'S').toUpperCase();
  const planLabel = isPremium ? 'Premium' : isPro ? 'Pro' : 'Free';
  const expired = allPurchasedModules.filter((m) => !purchasedModules.includes(m));

  return (
    <div className="mx-auto max-w-2xl px-4 pt-5 pb-12 sm:px-6">
      <h1 className="sr-only">Profile</h1>

      {loadError && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {loadError}
        </p>
      )}

      {/* ── Identity card ── */}
      <section className="rounded-[28px] border border-border bg-bg-surface p-5">
        <div className="flex items-center gap-4">
          <span className="btn-solid flex h-16 w-16 shrink-0 items-center justify-center rounded-full font-display text-2xl font-bold">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="display truncate text-[28px] text-text-primary">{displayName}</p>
            <p className="truncate text-sm text-text-secondary">
              {profile.username ? `@${profile.username}` : userEmail}
            </p>
          </div>
          <span className={`label-mono rounded-full px-2.5 py-1 ${isPro ? 'btn-solid !text-on-accent' : 'border border-border'}`}>
            {planLabel}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-4 divide-x divide-border border-t border-border pt-4">
          {[
            ['Answered', numbers?.answered ?? 0],
            ['Accuracy', numbers?.accuracy === null || numbers?.accuracy === undefined ? '–' : `${numbers.accuracy}%`],
            ['Tests', numbers?.tests ?? 0],
            ['Cards', numbers?.cards ?? 0],
          ].map(([label, v]) => (
            <div key={label as string} className="px-1 text-center">
              <p className="display tabular text-[24px] text-text-primary">{v}</p>
              <p className="label-mono mt-0.5 !text-[9.5px]">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {saveSuccess && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          <CheckCircle2 className="h-4 w-4" /> Profile saved
        </p>
      )}

      {/* ── Settings (collapsible) ── */}
      <div className="mt-5" />
      <form onSubmit={handleSave}>
        <Group
          title="Personal"
          summary={[displayName, profile.academic_year ? `Year ${profile.academic_year}` : null].filter(Boolean).join(' · ')}
          open={openGroup === 'personal'}
          onToggle={() => toggleGroup('personal')}
          action={
            !isEditing ? (
              <button type="button" onClick={startEditing} className="label-mono rounded-full border border-border px-2.5 py-1 hover:!text-text-primary">
                Edit
              </button>
            ) : null
          }
        >
          {isEditing ? (
            <>
              <label className="flex min-h-[54px] items-center justify-between gap-4 px-4 py-2">
                <span className="text-sm text-text-secondary">First name</span>
                <input
                  value={draft.first_name}
                  onChange={(e) => setDraft({ ...draft, first_name: e.target.value })}
                  className="w-1/2 rounded-lg border border-border bg-bg-primary px-3 py-2 text-right text-[15px] text-text-primary outline-none focus:border-text-primary"
                  autoComplete="given-name"
                />
              </label>
              <label className="flex min-h-[54px] items-center justify-between gap-4 px-4 py-2">
                <span className="text-sm text-text-secondary">Last name</span>
                <input
                  value={draft.last_name}
                  onChange={(e) => setDraft({ ...draft, last_name: e.target.value })}
                  className="w-1/2 rounded-lg border border-border bg-bg-primary px-3 py-2 text-right text-[15px] text-text-primary outline-none focus:border-text-primary"
                  autoComplete="family-name"
                />
              </label>
              <Row label="Username" value={profile.username ? `@${profile.username}` : ''} muted />
              <div className="px-4 py-3">
                <p className="mb-2 text-sm text-text-secondary">Academic year</p>
                <div role="radiogroup" aria-label="Academic year" className="flex rounded-2xl border border-border p-1">
                  {ACADEMIC_YEARS.map((y) => (
                    <button
                      key={y}
                      type="button"
                      role="radio"
                      aria-checked={draft.academic_year === y}
                      onClick={() => setDraft({ ...draft, academic_year: y })}
                      className={`h-10 flex-1 rounded-xl text-sm font-semibold ${draft.academic_year === y ? 'btn-solid' : 'text-text-primary'}`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2 px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...profile });
                    setIsEditing(false);
                    setSaveError(null);
                  }}
                  className="h-11 flex-1 rounded-xl border border-border text-sm font-semibold text-text-primary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-solid flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-50">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
                </button>
              </div>
              {saveError && <p className="px-4 pb-3 text-sm text-error">{saveError}</p>}
            </>
          ) : (
            <>
              <Row label="Name" value={displayName} />
              <Row label="Username" value={profile.username ? `@${profile.username}` : ''} />
              <Row label="Email" value={userEmail} />
              <Row label="Academic year" value={profile.academic_year ? `Year ${profile.academic_year}` : ''} />
            </>
          )}
        </Group>
      </form>

      {/* ── Academic ── */}
      <Group
        title="Academic"
        summary={[profile.examining_body_id, profile.college_id].filter(Boolean).join(' · ') || 'Not set'}
        open={openGroup === 'academic'}
        onToggle={() => toggleGroup('academic')}
      >
        <Row label="Examining body" value={profile.examining_body_id} />
        <Row label="College" value={profile.college_id} />
      </Group>

      {/* ── Plan ── */}
      <Group
        title="Your plan"
        summary={`${planLabel} · ${purchasedModules.length} of ${MODULES.length} modules${expired.length ? ` · ${expired.length} expired` : ''}`}
        open={openGroup === 'plan'}
        onToggle={() => toggleGroup('plan')}
        action={
          !isPremium ? (
            <Link href="/pricing" className="label-mono rounded-full btn-solid px-2.5 py-1 !text-on-accent">
              {isPro ? 'Get more' : 'Upgrade'}
            </Link>
          ) : null
        }
      >
        {planError && <p className="px-4 py-3 text-sm text-error">{planError}</p>}
        {MODULES.map((m) => {
          const owned = purchasedModules.includes(m.id);
          const wasOwned = expired.includes(m.id);
          const exp = modulesExpiry[m.id];
          const days = exp ? getDaysRemaining(exp) : null;
          const pct = days !== null ? Math.max(0, Math.min(100, (days / MODULE_VALIDITY_DAYS) * 100)) : 0;
          return (
            <div key={m.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className={`text-[15px] font-medium ${owned ? 'text-text-primary' : 'text-text-secondary'}`}>{m.label}</span>
                {owned ? (
                  <span className={`text-sm tabular-nums ${days !== null && days <= 30 ? 'text-warning' : 'text-text-secondary'}`}>
                    {days !== null ? `${days} days left` : 'Owned'}
                  </span>
                ) : wasOwned ? (
                  <Link href="/pricing" className="text-sm font-semibold text-error">Expired · renew</Link>
                ) : (
                  <span className="flex items-center gap-1 text-sm text-text-secondary">
                    <Lock className="h-3.5 w-3.5" /> Locked
                  </span>
                )}
              </div>
              {owned && days !== null && (
                <div className="mt-2 h-1 rounded-full bg-border">
                  <div className="h-1 rounded-full bg-text-primary" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </Group>

      {/* ── App ── */}
      <Group
        title="App"
        summary={`${theme === 'dark' ? 'Dark' : 'Light'} mode · install · pricing`}
        open={openGroup === 'app'}
        onToggle={() => toggleGroup('app')}
      >
        <div className="flex min-h-[54px] items-center gap-3 px-4 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-bg-surface">
            {theme === 'dark' ? <Moon className="h-4 w-4 text-text-primary" /> : <Sun className="h-4 w-4 text-text-primary" />}
          </span>
          <span className="flex-1 text-[15px] font-medium text-text-primary">Appearance</span>
          <div role="radiogroup" aria-label="Appearance" className="flex rounded-full border border-border p-0.5">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={theme === t}
                onClick={(e) => theme !== t && toggleTheme({ x: e.clientX, y: e.clientY })}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${theme === t ? 'btn-solid' : 'text-text-secondary'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <LinkRow href="/pwa-guide" icon={Smartphone} label="Install app on your phone" />
        <LinkRow href="/pricing" icon={CreditCard} label="Plans & pricing" />
      </Group>

      {/* ── Support ── */}
      <Group
        title="Support"
        summary="Contact us · terms · privacy · refunds"
        open={openGroup === 'support'}
        onToggle={() => toggleGroup('support')}
      >
        <LinkRow href="mailto:medigifyglobal@gmail.com" icon={Mail} label="Contact support" external />
        <LinkRow href="/terms" icon={FileText} label="Terms & conditions" />
        <LinkRow href="/privacy" icon={FileText} label="Privacy policy" />
        <LinkRow href="/return-refund-policy" icon={FileText} label="Refund policy" />
      </Group>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-[22px] border border-border text-[15px] font-semibold text-error hover:bg-bg-surface-hover"
      >
        <LogOut className="h-4 w-4" /> Log out
      </button>
      <p className="label-mono mt-4 text-center opacity-60">Medigify · {userEmail}</p>
    </div>
  );
}
