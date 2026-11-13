// The service worker (public/sw.js) that keeps the app shell and the
// reporter's reads available offline. Only in a production build: in
// development it would hold on to index.html and fight the dev server.

export function registerTerreniServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Without the worker the app simply needs a connection, as before.
    });
  });
}

/** On logout: the cached reads of the person who left are dropped. */
export function clearServiceWorkerData() {
  navigator.serviceWorker?.controller?.postMessage({
    type: 'terreni-clear-data',
  });
}

const TERRENI_MANIFEST = '/terreni.webmanifest';
const APP_TITLE = 'ACE Terreni';

/**
 * While the reporter's screens are open, "Add to Home Screen" installs
 * "ACE Terreni" opening on /raportuesi (its own manifest, navy theme),
 * instead of the office app. Returns the undo.
 */
export function applyTerreniManifest() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const title = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-title"]',
  );
  const before = { href: link?.href ?? '', title: title?.content ?? '' };
  if (link) link.href = TERRENI_MANIFEST;
  if (title) title.content = APP_TITLE;
  return () => {
    if (link) link.href = before.href;
    if (title) title.content = before.title;
  };
}
