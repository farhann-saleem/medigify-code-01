import AppTopBar from '@/components/app/AppTopBar';
import BottomTabBar from '@/components/app/BottomTabBar';
import OfflineSync from '@/components/app/OfflineSync';

/**
 * In-app shell (dashboard, practice, flashcards, profile, payment).
 * No marketing header/footer. Phone: bottom tabs. Desktop: tabs in top bar.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <AppTopBar />
      <OfflineSync />
      <main
        id="main-content"
        className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
      >
        {children}
      </main>
      <BottomTabBar />
    </div>
  );
}
