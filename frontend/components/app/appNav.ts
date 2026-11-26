import { Home, BookOpen, Layers, User, type LucideIcon } from 'lucide-react';

export interface AppNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const APP_NAV: AppNavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/practice', label: 'Practice', icon: BookOpen },
  { href: '/flashcards', label: 'Cards', icon: Layers },
  { href: '/profile', label: 'Profile', icon: User },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Routes where the bottom tab bar is hidden (focused full-screen flows). */
export function hideTabsOn(pathname: string) {
  return pathname.startsWith('/practice/session');
}
