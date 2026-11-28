import type { Metadata } from 'next';
import OfflinePractice from '@/components/app/OfflinePractice';

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
};

/** Shown by the service worker when a page can't load without internet. */
export default function OfflinePage() {
  return <OfflinePractice />;
}
