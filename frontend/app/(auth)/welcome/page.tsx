'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import { safeNext } from '@/lib/next-path';

/** Short code shown on the chip → full name stored on the profile. */
const BOARDS: [string, string][] = [
  ['UHS', 'University of Health Sciences (UHS)'],
  ['NUMS', 'National University of Medical Sciences (NUMS)'],
  ['KMU', 'Khyber Medical University (KMU)'],
  ['DUHS', 'Dow University of Health Sciences (DUHS)'],
  ['LUMHS', 'Liaquat University of Medical & Health Sciences (LUMHS)'],
  ['KEMU', 'King Edward Medical University (KEMU)'],
  ['FJMU', 'Fatima Jinnah Medical University (FJMU)'],
  ['RMU', 'Rawalpindi Medical University (RMU)'],
  ['NMU', 'Nishtar Medical University (NMU)'],
  ['FMU', 'Faisalabad Medical University (FMU)'],
];
const OTHER = 'Other';
const YEARS = [1, 2, 3, 4, 5];

/** 03XXXXXXXXX, also accepting +92 / 92 and spaces or dashes. Returns null if invalid. */
function normalizePhone(raw: string): string | null {
  let v = raw.replace(/[^0-9+]/g, '');
  if (/^\+?923\d{9}$/.test(v)) v = `0${v.slice(-10)}`;
  return /^03\d{9}$/.test(v) ? v : null;
}

/**
 * Mark the account as set up, then refresh the session so the new token
 * (which the proxy reads) carries the flag. Full load so every part of the
 * app starts with the fresh session.
 */
async function finish(next: string) {
  const supabase = createClient();
  await supabase.auth.updateUser({ data: { onboarded: true } });
  await supabase.auth.refreshSession();
  window.location.href = next;
}

const field =
  'block w-full rounded-xl border border-border bg-bg-primary px-4 py-3 text-[16px] text-text-primary outline-none transition-colors placeholder:text-text-secondary/60 focus:border-text-primary';

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${
        on ? 'btn-solid border-transparent' : 'border-border text-text-primary hover:bg-bg-surface-hover'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * First-time details, shown once after the first sign-in (the proxy sends
 * every app page here until it's done). Phone is required; the rest can be
 * skipped and filled later in Profile. Saves via the save_my_details RPC
 * (docs/migrations/005_onboarding_details.sql).
 */
export default function WelcomePage() {
  return (
    <Suspense>
      <WelcomeForm />
    </Suspense>
  );
}

function WelcomeForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { user } = useUser();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [board, setBoard] = useState('');
  const [otherBoard, setOtherBoard] = useState('');
  const [college, setCollege] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill from whatever we already know.
  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    void supabase
      .from('profiles')
      .select('first_name, last_name, phone, examining_body_id, college_id, academic_year')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        // Already gave a phone number (e.g. an older account): nothing to ask.
        if (data?.phone && normalizePhone(data.phone)) {
          void finish(next);
          return;
        }
        const meta = user.user_metadata ?? {};
        const fromProfile = [data?.first_name, data?.last_name].filter(Boolean).join(' ');
        setName((n) => n || fromProfile || meta.full_name || meta.name || '');
        if (data?.phone) setPhone((p) => p || data.phone);
        if (data?.college_id) setCollege((c) => c || data.college_id);
        if (data?.academic_year) setYear((y) => y ?? data.academic_year);
        if (data?.examining_body_id) {
          const known = BOARDS.find(([, full]) => full === data.examining_body_id);
          if (known) setBoard((b) => b || known[1]);
          else {
            setBoard((b) => b || OTHER);
            setOtherBoard((o) => o || data.examining_body_id);
          }
        }
      });
  }, [user, next]);

  const phoneOk = normalizePhone(phone);
  const examBody = board === OTHER ? otherBoard.trim() : board;
  const phoneProblem = touched && !phoneOk ? 'Enter a Pakistani mobile number, like 0300 1234567.' : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!phoneOk) {
      document.getElementById('phone')?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    const [first, ...rest] = name.trim().split(/\s+/);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc('save_my_details', {
      p_first_name: first ?? '',
      p_last_name: rest.join(' '),
      p_phone: phoneOk,
      p_exam_body: examBody,
      p_college: college.trim(),
      p_year: year,
    });
    if (rpcError) {
      setError(
        rpcError.message.includes('invalid phone')
          ? 'That phone number doesn\'t look right. Check it and try again.'
          : 'Could not save your details. Please try again.',
      );
      setSaving(false);
      return;
    }
    await finish(next);
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="enter">
        <p className="label-mono">Almost there</p>
        <h1 className="display mt-3 text-[38px] leading-[1.05] text-text-primary">A few quick details</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text-secondary">
          Only your phone number is needed. The rest helps us show the right subjects and past papers, and you can skip it.
        </p>
      </div>

      <div className="enter mt-8 space-y-6" style={{ animationDelay: '100ms' }}>
        <div>
          <label htmlFor="phone" className="label-mono">
            Phone number <span className="text-error">*</span>
          </label>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            aria-required="true"
            aria-invalid={!!phoneProblem}
            aria-describedby="phone-help"
            className={`${field} mt-2 tabular-nums`}
            placeholder="0300 1234567"
          />
          <p id="phone-help" className={`mt-1.5 text-sm ${phoneProblem ? 'text-error' : 'text-text-secondary'}`}>
            {phoneProblem ?? 'So we can help with your account and payments if you ever need it.'}
          </p>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <span className="h-px flex-1 bg-border" />
          <span className="label-mono">Optional</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <div>
          <label htmlFor="name" className="label-mono">Full name</label>
          <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${field} mt-2`} placeholder="Ayesha Khan" />
        </div>

        <div>
          <p id="board-label" className="label-mono">Exam body</p>
          <div role="radiogroup" aria-labelledby="board-label" className="mt-2 flex flex-wrap gap-2">
            {BOARDS.map(([code, full]) => (
              <Chip key={code} on={board === full} onClick={() => setBoard(board === full ? '' : full)}>
                {code}
              </Chip>
            ))}
            <Chip on={board === OTHER} onClick={() => setBoard(board === OTHER ? '' : OTHER)}>
              Other
            </Chip>
          </div>
          {board === OTHER && (
            <input
              aria-label="Your exam body"
              value={otherBoard}
              onChange={(e) => setOtherBoard(e.target.value)}
              className={`${field} mt-2`}
              placeholder="Name of your university or board"
            />
          )}
        </div>

        <div>
          <label htmlFor="college" className="label-mono">College</label>
          <input id="college" autoComplete="organization" value={college} onChange={(e) => setCollege(e.target.value)} className={`${field} mt-2`} placeholder="King Edward Medical University" />
        </div>

        <div>
          <p id="year-label" className="label-mono">Year</p>
          <div role="radiogroup" aria-labelledby="year-label" className="mt-2 grid grid-cols-5 gap-2">
            {YEARS.map((y) => (
              <Chip key={y} on={year === y} onClick={() => setYear(year === y ? null : y)}>
                {y}
              </Chip>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-solid flex h-[52px] w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:opacity-70"
        >
          {saving ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Saving" /> : 'Continue'}
        </button>
        <p className="text-center text-xs text-text-secondary">You can change these any time in Profile.</p>
      </div>
    </form>
  );
}
