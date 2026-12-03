import { useEffect, useState } from 'react';
import { todayString } from './lib/dates.ts';

/** Today's local date, kept current if the app stays open past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayString());
  useEffect(() => {
    const check = () => setToday(todayString());
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return today;
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

/** Chrome/Edge/Android offer an install prompt; returns a function to show it, if available. */
export function useInstallPrompt(): (() => void) | null {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
    };
    const installed = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  if (!event) return null;
  return () => {
    void event.prompt().catch(() => {});
    setEvent(null);
  };
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone/iPad Safari, where installing to the Home Screen protects saved data from cleanup. */
export function isIosBrowser(): boolean {
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return iOS && !isStandalone();
}
