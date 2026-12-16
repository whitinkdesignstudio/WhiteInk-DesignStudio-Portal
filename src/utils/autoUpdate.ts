/**
 * Automatic build-update detector & hard-reload helper.
 * Compares the currently loaded Vite entry script hash against the latest
 * server-served index.html so users get new deployments automatically without
 * needing to press Ctrl+Shift+R.
 */

const RELOAD_STORAGE_KEY = 'wi_auto_reload_src';
const PRELOAD_RELOAD_TS_KEY = 'wi_preload_reload_ts';
const CHECK_INTERVAL_MS = 60_000;
const MIN_CHECK_GAP_MS = 15_000;

function extractAssetScriptSrc(htmlOrDoc: string | Document): string | null {
  if (typeof htmlOrDoc !== 'string') {
    const el = htmlOrDoc.querySelector('script[type="module"][src*="/assets/"]');
    return el?.getAttribute('src') ?? null;
  }

  const matchA = htmlOrDoc.match(
    /<script[^>]+type=["']module["'][^>]+src=["']([^"']*\/assets\/[^"']+)["']/i
  );
  if (matchA?.[1]) return matchA[1];

  const matchB = htmlOrDoc.match(
    /<script[^>]+src=["']([^"']*\/assets\/[^"']+)["'][^>]+type=["']module["']/i
  );
  return matchB?.[1] ?? null;
}

export function initAutoUpdate(): void {
  if (typeof window === 'undefined' || !import.meta.env.PROD) return;

  const currentScriptSrc = extractAssetScriptSrc(document);
  let lastCheckedAt = 0;
  let isChecking = false;

  const checkForUpdate = async () => {
    const now = Date.now();
    if (isChecking || now - lastCheckedAt < MIN_CHECK_GAP_MS) return;
    isChecking = true;
    lastCheckedAt = now;

    try {
      const response = await fetch(`/?_v=${now}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!response.ok) return;

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) return;

      const html = await response.text();
      const latestScriptSrc = extractAssetScriptSrc(html);

      if (
        latestScriptSrc &&
        currentScriptSrc &&
        latestScriptSrc !== currentScriptSrc &&
        sessionStorage.getItem(RELOAD_STORAGE_KEY) !== latestScriptSrc
      ) {
        sessionStorage.setItem(RELOAD_STORAGE_KEY, latestScriptSrc);
        window.location.reload();
      }
    } catch {
      // Ignore transient network errors during background version checks
    } finally {
      isChecking = false;
    }
  };

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    const lastTs = Number(sessionStorage.getItem(PRELOAD_RELOAD_TS_KEY) || '0');
    if (Date.now() - lastTs > 10_000) {
      sessionStorage.setItem(PRELOAD_RELOAD_TS_KEY, String(Date.now()));
      window.location.reload();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForUpdate();
    }
  });

  window.addEventListener('focus', () => {
    void checkForUpdate();
  });

  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForUpdate();
    }
  }, CHECK_INTERVAL_MS);
}
