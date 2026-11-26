'use client';

import Link from 'next/link';
import { ChevronRight, CreditCard, Moon, Smartphone, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

const rowClass =
  'flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-medium text-text-primary transition-colors hover:bg-bg-surface-hover';

export default function AppSettingsCard() {
  const { theme, toggleTheme } = useTheme();

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-bg-surface divide-y divide-border">
      <button type="button" onClick={toggleTheme} className={rowClass}>
        {theme === 'dark' ? <Moon className="h-4 w-4 text-text-secondary" /> : <Sun className="h-4 w-4 text-text-secondary" />}
        <span className="flex-1">Appearance</span>
        <span className="text-text-secondary">{theme === 'dark' ? 'Dark' : 'Light'}</span>
      </button>
      <Link href="/pricing" className={rowClass}>
        <CreditCard className="h-4 w-4 text-text-secondary" />
        <span className="flex-1">Plans &amp; pricing</span>
        <ChevronRight className="h-4 w-4 text-text-secondary" />
      </Link>
      <Link href="/pwa-guide" className={rowClass}>
        <Smartphone className="h-4 w-4 text-text-secondary" />
        <span className="flex-1">Install app on your phone</span>
        <ChevronRight className="h-4 w-4 text-text-secondary" />
      </Link>
    </section>
  );
}
