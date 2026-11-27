import Link from 'next/link';
import { ArrowUpRight, MapPin, Phone } from 'lucide-react';
import Wordmark from '@/components/brand/Wordmark';

const ADDRESS = 'Boys Hostel, House # 1, Street 20, Shalimar Link Road, Lahore';
const PHONE_DISPLAY = '+92 300 4084760';
const PHONE_TEL = '+923004084760';

const EXPLORE = [
  { href: '/?landing#how-it-works', label: 'How it works' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/faq', label: 'FAQ' },
  { href: '/pwa-guide', label: 'Install the app' },
];

const POLICIES = [
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/return-refund-policy', label: 'Refund Policy' },
  { href: '/shipping-policy', label: 'Shipping Policy' },
  { href: '/cancellation-policy', label: 'Cancellation Policy' },
];

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3v-11zm6.5 0h3.83v1.5h.06c.53-1 1.84-2.06 3.79-2.06 4.05 0 4.8 2.67 4.8 6.13v5.43h-4v-4.81c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.89h-4v-11z" />
    </svg>
  );
}

const SOCIALS = [
  { href: 'https://instagram.com/Medigify', label: 'Medigify on Instagram', Icon: InstagramIcon },
  { href: 'https://www.linkedin.com/company/medigify', label: 'Medigify on LinkedIn', Icon: LinkedInIcon },
];

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="label-mono">{children}</h2>;
}

export default function Footer() {
  return (
    <footer className="border-t border-border bg-bg-surface">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-14 sm:px-6 md:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_0.9fr_1fr_1.3fr] md:gap-x-10">
          {/* Brand + socials */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/?landing" aria-label="Medigify home" data-replay-intro className="inline-block">
              <Wordmark className="text-[40px]" />
            </Link>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-text-secondary">
              Clarity in every concept. MCQs, flashcards and timed tests for Pakistani medical students.
            </p>
            <div className="mt-5 flex gap-2.5">
              {SOCIALS.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-text-primary transition-colors hover:bg-bg-surface-hover"
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>

          {/* Explore */}
          <nav aria-label="Explore">
            <Heading>Explore</Heading>
            <ul className="mt-4 space-y-3 text-[15px]">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-text-primary underline-offset-4 hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <Heading>Contact us</Heading>
            <a
              href={`tel:${PHONE_TEL}`}
              className="mt-4 flex items-start gap-2.5 text-[15px] text-text-primary underline-offset-4 hover:underline"
            >
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" aria-hidden />
              <span className="tabular-nums">{PHONE_DISPLAY}</span>
            </a>
            <p className="mt-2 pl-[26px] text-sm text-text-secondary">Questions, payments or feedback.</p>
          </div>

          {/* Location */}
          <div className="col-span-2 md:col-span-1">
            <Heading>Location</Heading>
            <p className="mt-4 flex items-start gap-2.5 text-[15px] leading-relaxed text-text-primary">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-text-secondary" aria-hidden />
              <span>{ADDRESS}</span>
            </p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 pl-[26px] text-sm font-semibold text-text-primary underline-offset-4 hover:underline"
            >
              Open in Google Maps <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
        </div>

        {/* Policies + copyright */}
        <div className="mt-12 border-t border-border pt-6">
          <nav aria-label="Policies">
            <ul className="flex flex-wrap gap-x-5 gap-y-2.5 text-sm">
              {POLICIES.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-text-secondary transition-colors hover:text-text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-6 flex flex-col gap-1.5 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; {new Date().getFullYear()} Medigify. All rights reserved.</p>
            <p>Made in Lahore, for medical students across Pakistan.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
