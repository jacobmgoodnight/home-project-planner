/**
 * "New version ready". A Home Screen app can stay open for days, running whatever code it
 * started with. When it comes back to the foreground, compare the live page's script with
 * the one running; a different (content-hashed) file name means a new release is out.
 */
import { useEffect, useState } from 'react';

const EVENT = 'home-project-planner:update-ready';
const CHECK_EVERY_MS = 30 * 60 * 1000;
let ready = false;
let lastCheck = 0;

function announce() {
  if (ready) return;
  ready = true;
  window.dispatchEvent(new Event(EVENT));
}

/** The module script a page loads, e.g. ".../assets/index-AbC123.js". */
export function mainScript(html: string, base: string): string | null {
  const match = /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(html) ?? /<script[^>]+src="([^"]+)"[^>]+type="module"/.exec(html);
  return match ? new URL(match[1], base).href : null;
}

export async function checkForNewVersion(): Promise<void> {
  if (ready || Date.now() - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = Date.now();
  const running = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  if (!running) return;
  try {
    const base = new URL(import.meta.env.BASE_URL, window.location.href).href;
    const response = await fetch(base, { cache: 'no-store' });
    if (!response.ok) return;
    const latest = mainScript(await response.text(), base);
    if (latest && latest !== running) announce();
  } catch {
    // Offline: try again next time.
  }
}

export function startUpdateChecks(registration?: ServiceWorkerRegistration): void {
  const hadController = !!navigator.serviceWorker?.controller;
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (hadController) announce();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    registration?.update().catch(() => {});
    void checkForNewVersion();
  });
}

export function useUpdateReady(): boolean {
  const [isReady, setReady] = useState(ready);
  useEffect(() => {
    const on = () => setReady(true);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return isReady;
}
