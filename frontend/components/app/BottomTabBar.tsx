'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_NAV, hideTabsOn, isActive } from './appNav';

export default function BottomTabBar() {
  const pathname = usePathname();
  if (hideTabsOn(pathname)) return null;

  return (
    <nav
      aria-label="App navigation"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg-primary pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5">
        {APP_NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="relative">
              {active && <span aria-hidden className="absolute inset-x-5 top-0 h-[2px] bg-text-primary" />}
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1.5 transition-colors ${
                  active ? 'text-text-primary' : 'text-text-secondary active:text-text-primary'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.6} />
                <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em]">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
