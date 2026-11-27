'use client';

import { useTheme } from '@/hooks/useTheme';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className={`flex items-center justify-center rounded-full transition-colors duration-150 hover:bg-bg-surface-hover ${
        compact ? 'h-9 w-9 border border-border' : 'min-h-[48px] min-w-[48px]'
      }`}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {theme === 'dark' ? (
        <Sun className="w-[18px] h-[18px] text-text-primary" />
      ) : (
        <Moon className="w-[18px] h-[18px] text-text-primary" />
      )}
    </button>
  );
}
