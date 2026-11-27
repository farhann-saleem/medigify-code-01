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
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5">
        {APP_NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors ${
                  active ? 'text-accent' : 'text-text-secondary active:text-text-primary'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
