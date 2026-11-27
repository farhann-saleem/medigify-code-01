'use client';

import { useEffect, useState } from 'react';
import { FlaskConical, Loader2 } from 'lucide-react';

interface Persona {
  id: string;
  label: string;
  description: string;
}

/**
 * STAGING ONLY. Renders nothing unless the server reports demo login enabled
 * (preview deployment + staging database). See lib/demo.ts.
 */
export default function DemoLoginPanel() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/demo-login')
      .then((r) => r.json())
      .then((d: { enabled: boolean; personas: Persona[] }) => setPersonas(d.enabled ? d.personas : []))
      .catch(() => setPersonas([]));
  }, []);

  if (!personas.length) return null;

  const signIn = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch('/api/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: id, reset }),
      });
      if (!res.ok) throw new Error();
      // Full reload so every part of the app picks up the new session.
      window.location.href = '/dashboard';
    } catch {
      setError('Could not sign in. Try again.');
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 rounded-2xl border border-warning/40 bg-warning/10 p-4">
      <p className="mb-1 flex items-center gap-2 text-sm font-bold text-warning">
        <FlaskConical className="h-4 w-4" /> Staging: one-tap test login
      </p>
      <p className="mb-3 text-xs text-text-secondary">
        Test accounts on the staging database. Not shown on medigify.com.
      </p>
      <div className="space-y-2">
        {personas.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={busy !== null}
            onClick={() => signIn(p.id)}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-bg-surface px-4 py-3 text-left transition-colors hover:border-accent/40 disabled:opacity-60"
          >
            <span>
              <span className="block text-sm font-semibold text-text-primary">{p.label}</span>
              <span className="block text-xs text-text-secondary">{p.description}</span>
            </span>
            {busy === p.id && <Loader2 className="h-4 w-4 animate-spin text-accent" />}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs text-text-secondary">
        <input type="checkbox" checked={reset} onChange={(e) => setReset(e.target.checked)} className="h-4 w-4" />
        Start fresh (clear this account&apos;s answers and flashcards)
      </label>
      {error && <p className="mt-2 text-xs text-error">{error}</p>}
    </div>
  );
}
