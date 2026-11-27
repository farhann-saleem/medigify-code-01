'use client';

import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { runPixelTransition } from '@/lib/themeTransition';

type Theme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  /** origin = where the user tapped (the pixel wave spreads from there) */
  toggleTheme: (origin?: { x: number; y: number }) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Read the saved choice after mount (localStorage isn't available on the server).
    void Promise.resolve().then(() => {
      setMounted(true);
      const stored = localStorage.getItem('medigify-theme') as Theme | null;
      if (stored) {
        setTheme(stored);
      } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
        setTheme('light');
      }
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem('medigify-theme', theme);
    // Match the phone status bar / browser chrome to the app background.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#E9E5D8' : '#172226');
  }, [theme, mounted]);

  const toggleTheme = useCallback(
    (origin?: { x: number; y: number }) => {
      const next: Theme = theme === 'dark' ? 'light' : 'dark';
      runPixelTransition(origin ?? null, next === 'light' ? '#E9E5D8' : '#172226', () => setTheme(next));
    },
    [theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
