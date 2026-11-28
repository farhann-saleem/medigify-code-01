'use client';

import { useEffect, useMemo, useState } from 'react';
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
  'Gross Anatomy': 'Anatomy',
  'Pathology & Microbiology': 'Patho',
  'Community Medicine': 'Comm. Med',
  'Behavioral Sciences': 'Behav.',
};

const SIZE = 320;
const C = SIZE / 2;
const R = 150; // outer radius (10px margin inside the viewBox)
const R0 = 50; // centre hole (holds the overall %)
const GAP = 5; // constant gap between petals, px
const RC = 7; // petal corner radius, px

function polar(r: number, a: number) {
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

/**
 * Annular sector shrunk by RC on every side, so a round-joined stroke of
 * width 2·RC grows it back to exactly [r0, r1] × [a0, a1] with rounded corners.
 * The angular inset is computed per radius, so the gap stays GAP px wide all
 * the way to the centre (no overlap near the hole).
 */
function petal(r0: number, r1: number, a0: number, a1: number) {
  const ri = r0 + RC;
  const ro = Math.max(ri + 0.5, r1 - RC);
  const ins = (r: number) => (GAP / 2 + RC) / r;
  const p = (r: number, a: number) => {
    const [x, y] = polar(r, a);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const oa0 = a0 + ins(ro);
  const oa1 = a1 - ins(ro);
  const ia0 = a0 + ins(ri);
  const ia1 = a1 - ins(ri);
  return [
    `M ${p(ri, ia0)}`,
    `L ${p(ro, oa0)}`,
    `A ${ro} ${ro} 0 0 1 ${p(ro, oa1)}`,
    `L ${p(ri, ia1)}`,
    `A ${ri} ${ri} 0 0 0 ${p(ri, ia0)}`,
    'Z',
  ].join(' ');
}

/**
 * Grow-in animation: petals grow from the centre one after another and the
 * numbers count up, every time the wheel scrolls into view (if animateIn).
 */
function useGrowIn(enabled: boolean, count: number) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [t, setT] = useState(enabled ? 0 : 1);
  useEffect(() => {
    if (!enabled || !el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void Promise.resolve().then(() => setT(1));
      return;
    }
    let raf = 0;
    const DURATION = 900 + count * 90;
    const play = () => {
      cancelAnimationFrame(raf);
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / DURATION);
        setT(p);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) play();
        else {
          cancelAnimationFrame(raf);
          setT(0);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [enabled, count, el]);
  /** eased progress for petal i (staggered) */
  const at = (i: number) => {
    const stagger = 0.08;
    const local = Math.max(0, Math.min(1, (t * (1 + stagger * count) - i * stagger)));
    return 1 - Math.pow(1 - local, 3);
  };
  return { setEl, at };
}

export default function SubjectWheel({
  data,
  overall = null,
  animateIn = false,
}: {
  data: SubjectDatum[];
  overall?: number | null;
  animateIn?: boolean;
}) {
  const { setEl: setGrowEl, at: growAt } = useGrowIn(animateIn, data.length);
  const weakest = useMemo(() => {
    const scored = data.filter((d) => d.accuracy !== null);
    return scored.length ? scored.reduce((a, b) => (a.accuracy! <= b.accuracy! ? a : b)).subject : data[0]?.subject;
  }, [data]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? weakest;

  const n = data.length;
  if (!n) return null;
  const step = (Math.PI * 2) / n;
  const sel = data.find((d) => d.subject === selected);

  return (
    <div ref={setGrowEl}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto block w-full max-w-[340px]" role="img" aria-label="Accuracy by subject">
        {data.map((d, i) => {
          const a0 = -Math.PI / 2 + i * step;
          const a1 = a0 + step;
          const mid = (a0 + a1) / 2;
          const tried = d.accuracy !== null;
          const shown = tried ? d.accuracy! * growAt(i) : 0;
          const fillR = tried && shown > 0.5 ? Math.max(R0 + 2 * RC + 4, R0 + ((R - R0) * shown) / 100) : 0;
          const isSel = d.subject === selected;
          // Label sits inside the light petal when it's big, otherwise in the
          // dark track above it — never on the edge between them.
          const onFill = fillR > R0 + (R - R0) * 0.62;
          const labelR = onFill ? (R0 + fillR) / 2 + 8 : (Math.max(fillR, R0) + R) / 2 + 2;
          const [lx, ly] = polar(labelR, mid);

          return (
            <g
              key={d.subject}
              role="button"
              tabIndex={0}
              aria-label={`${d.subject}: ${tried ? `${d.accuracy}% accuracy` : 'not tried yet'}, ${d.answered} answered`}
              onClick={() => setPicked(d.subject)}
              onMouseEnter={() => setPicked(d.subject)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPicked(d.subject)}
              className="cursor-pointer outline-none"
            >
              <title>{`${d.subject} · ${tried ? `${d.accuracy}%` : 'not tried'} · ${d.answered} answered`}</title>
              {/* track (100%) */}
              <path
                d={petal(R0, R, a0, a1)}
                fill="var(--text-primary)"
                stroke="var(--text-primary)"
                opacity={isSel ? 0.22 : tried ? 0.13 : 0.07}
                strokeWidth={2 * RC}
                strokeLinejoin="round"
                style={{ transition: 'opacity 150ms' }}
              />
              {/* accuracy */}
              {fillR > 0 && (
                <path
                  d={petal(R0, fillR, a0, a1)}
                  fill="var(--text-primary)"
                  stroke="var(--text-primary)"
                  opacity={isSel ? 1 : 0.85}
                  strokeWidth={2 * RC}
                  strokeLinejoin="round"
                />
              )}
              {/* direct label */}
              <text
                x={lx}
                y={ly - 2}
                textAnchor="middle"
                className="font-display"
                fontSize="21"
                fontWeight="700"
                fill={onFill ? 'var(--bg-primary)' : 'var(--text-primary)'}
                fillOpacity={tried ? 1 : 0.45}
              >
                {tried ? Math.round(shown) : '–'}
              </text>
              <text
                x={lx}
                y={ly + 12}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                letterSpacing="0.3"
                fill={onFill ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                fillOpacity={tried ? 1 : 0.6}
              >
                {SHORT[d.subject] ?? d.subject.slice(0, 8)}
              </text>
            </g>
          );
        })}

        {/* overall accuracy in the hole */}
        <text x={C} y={C + 4} textAnchor="middle" className="font-display" fontSize="26" fontWeight="700" fill="var(--text-primary)">
          {overall === null ? '–' : `${Math.round(overall * growAt(data.length - 1))}%`}
        </text>
        <text x={C} y={C + 19} textAnchor="middle" fontSize="8.5" fontWeight="600" letterSpacing="1" fill="var(--text-secondary)">
          OVERALL
        </text>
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
