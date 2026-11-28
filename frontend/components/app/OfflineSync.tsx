'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { syncOfflineBank } from '@/lib/offlineBank';

/**
 * Keeps the MCQs saved on this phone up to date (cheap check, downloads only
 * when the bank changed) and sends answers made offline once back online.
 * Shows a slim notice while there's no connection.
 */
export default function OfflineSync() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    const onOnline = () => {
      update();
      void syncOfflineBank({ force: true });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncOfflineBank();
    };
    void Promise.resolve().then(update);
    void syncOfflineBank();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', update);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', update);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!offline) return null;
  return (
    <p role="status" className="flex items-center justify-center gap-2 border-b border-border bg-bg-surface px-4 py-2 text-center text-[13px] text-text-secondary">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      You’re offline. Practice uses the MCQs saved on this phone; answers are sent when you’re back online.
    </p>
  );
}
