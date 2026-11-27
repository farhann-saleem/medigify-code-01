'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * Subject wheel — one petal per subject.
 *  dark outer petal = 100% track, light inner petal = accuracy (radius ∝ %).
 *  Each petal is labelled directly (value + short name); tap/hover selects it
 *  and the detail row below shows exact numbers. A plain list below the chart
 *  (`SubjectMeters`) gives the same data as rows.
 */

export interface SubjectDatum {
  subject: string;
  /** 0..100, null = no answers yet */
  accuracy: number | null;
  answered: number;
  available: number;
}

const SHORT: Record<string, string> = {
  Anatomy: 'Anatomy',
  Biochemistry: 'Biochem',
  'Community medicine': 'Comm. Med',
  Embryology: 'Embryo',
  Histology: 'Histo',
  Pathology: 'Path',
  Pharmacology: 'Pharm',
  Physiology: 'Physio',
};

const SIZE = 320;
const C = SIZE / 2;
const R = 146; // outer radius
const R0 = 24; // hole
const EXPLODE = 3; // gap between petals
const ROUND = 9; // corner rounding (stroke width)

function polar(r: number, a: number) {
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

function wedge(r0: number, r1: number, a0: number, a1: number, shift: number) {
  const mid = (a0 + a1) / 2;
  const dx = Math.cos(mid) * shift;
  const dy = Math.sin(mid) * shift;
  const p = (r: number, a: number) => {
    const [x, y] = polar(r, a);
    return `${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)}`;
  };
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${p(r0, a0)}`,
    `L ${p(r1, a0)}`,
    `A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)}`,
    `L ${p(r0, a1)}`,
    `A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)}`,
    'Z',
  ].join(' ');
}

export default function SubjectWheel({ data }: { data: SubjectDatum[] }) {
  const weakest = useMemo(() => {
    const scored = data.filter((d) => d.accuracy !== null);
    return scored.length ? scored.reduce((a, b) => (a.accuracy! <= b.accuracy! ? a : b)).subject : data[0]?.subject;
  }, [data]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? weakest;

  const n = data.length;
  if (!n) return null;
  const step = (Math.PI * 2) / n;
  const pad = ROUND / 2 / R + 0.02; // angular inset so rounded strokes don't touch
  const sel = data.find((d) => d.subject === selected);

  return (
    <div>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto block w-full max-w-[360px]" role="img" aria-label="Accuracy by subject">
        {data.map((d, i) => {
          const a0 = -Math.PI / 2 + i * step + pad;
          const a1 = -Math.PI / 2 + (i + 1) * step - pad;
          const mid = (a0 + a1) / 2;
          const fillR = d.accuracy === null ? 0 : R0 + ((R - R0) * d.accuracy) / 100;
          const isSel = d.subject === selected;
          const labelR = R * 0.8;
          const [lx, ly] = polar(labelR + EXPLODE, mid);
          const onFill = fillR >= labelR + 16;

          return (
            <g
              key={d.subject}
              role="button"
              tabIndex={0}
              aria-label={`${d.subject}: ${d.accuracy === null ? 'no answers yet' : `${d.accuracy}% accuracy`}, ${d.answered} answered`}
              onClick={() => setPicked(d.subject)}
              onMouseEnter={() => setPicked(d.subject)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPicked(d.subject)}
              className="cursor-pointer outline-none"
              style={{ opacity: isSel ? 1 : 0.82, transition: 'opacity 150ms' }}
            >
              <title>{`${d.subject} · ${d.accuracy === null ? 'no answers yet' : `${d.accuracy}%`} · ${d.answered} answered`}</title>
              {/* track */}
              <path
                d={wedge(R0, R, a0, a1, EXPLODE)}
                fill="var(--text-primary)"
                fillOpacity={isSel ? 0.2 : 0.12}
                stroke="var(--text-primary)"
                strokeOpacity={isSel ? 0.2 : 0.12}
                strokeWidth={ROUND}
                strokeLinejoin="round"
              />
              {/* value */}
              {fillR > R0 + 2 && (
                <path
                  d={wedge(R0, fillR, a0, a1, EXPLODE)}
                  fill="var(--text-primary)"
                  stroke="var(--text-primary)"
                  strokeWidth={ROUND}
                  strokeLinejoin="round"
                  style={{ transition: 'd 400ms ease' }}
                />
              )}
              {/* direct label */}
              <text
                x={lx}
                y={ly - 3}
                textAnchor="middle"
                className="font-display"
                fontSize="23"
                fontWeight="700"
                letterSpacing="0"
                fill={onFill ? 'var(--bg-primary)' : 'var(--text-primary)'}
              >
                {d.accuracy === null ? '–' : d.accuracy}
              </text>
              <text
                x={lx}
                y={ly + 12}
                textAnchor="middle"
                fontSize="9"
                fontWeight="500"
                fontFamily="var(--font-mono)"
                letterSpacing="0.6"
                fill={onFill ? 'var(--bg-primary)' : 'var(--text-secondary)'}
              >
                {(SHORT[d.subject] ?? d.subject.slice(0, 8)).toUpperCase()}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Selected subject detail */}
      {sel && (
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-border p-4">
          <div className="flex-1">
            <p className="label-mono">{sel.subject}</p>
            <p className="mt-1 text-sm text-text-secondary">
              {sel.accuracy === null ? (
                'No answers yet'
              ) : (
                <>
                  <span className="display text-2xl text-text-primary">{sel.accuracy}%</span> accuracy ·{' '}
                  {sel.answered} answered of {sel.available}
                </>
              )}
            </p>
          </div>
          <Link
            href={`/practice/session?${new URLSearchParams({ subjects: sel.subject, difficulty: 'all', module: 'all', count: '10' })}`}
            className="btn-solid inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold"
          >
            Drill <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}

/** Same data as plain rows (exact numbers, readable without the chart). */
export function SubjectMeters({ data }: { data: SubjectDatum[] }) {
  return (
    <ul className="divide-y divide-border">
      {data.map((d) => (
        <li key={d.subject} className="py-2.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-text-primary">{d.subject}</span>
            <span className="tabular text-text-secondary">{d.accuracy === null ? '–' : `${d.accuracy}%`} · {d.answered}</span>
          </div>
          <div className="mt-1.5 h-1 rounded-full bg-border">
            <div className="h-1 rounded-full bg-text-primary" style={{ width: `${d.accuracy ?? 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
