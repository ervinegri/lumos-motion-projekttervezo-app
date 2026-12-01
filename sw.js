/* Lumos Motion Projekttervező – értesítések (Web Push). SW_VERSION 2026-12-01c (a fájl változása frissíti a telepített service workert). Csak az értesítéseket kezeli, semmit nem gyorsítótáraz:
   az app mindig a hálózatról töltődik, így egy frissítés sosem ragad be. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Lumos Motion', url = d.url || '/';
  e.waitUntil((async () => {
    await self.registration.showNotification(title, { body: d.body || '', icon: '/apple-touch-icon.png', badge: '/apple-touch-icon.png', tag: d.tag || undefined, renotify: !!d.tag, data: { url } });
    try { if (self.navigator && navigator.setAppBadge) { const n = (await self.registration.getNotifications()).length; await navigator.setAppBadge(n); } } catch (_) {}
  })());
});
const SW_DIAG = (ev, d) => { try { return fetch('/api/push?op=diag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ src: 'sw', sw: '2026-12-01c', ev, at: new Date().toISOString() }, d || {})) }).catch(() => {}); } catch (_) {} };   // ideiglenes hibakeresés
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    try { const all0 = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); await SW_DIAG('click', { url, data: e.notification.data || null, tag: e.notification.tag || '', clients: all0.map(c => ({ u: c.url, v: c.visibilityState, f: c.focused })) }); } catch (_) {}
    try { if (navigator.clearAppBadge) { const n = (await self.registration.getNotifications()).length; if (!n) await navigator.clearAppBadge(); else await navigator.setAppBadge(n); } } catch (_) {}
    try { const c = await caches.open('lpm-open'); await c.put('/__open', new Response(JSON.stringify({ url, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); } catch (_) {}   // az app (induláskor vagy előtérbe kerülve) innen veszi a címet (iOS-en a # elveszhet)
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    /* iOS (kezdőképernyős app): a focus() néha elutasít – az üzenetet ezért előbb küldjük el, és csak akkor nyitunk új ablakot, ha nincs futó app */
    const mine = all.filter(c => { try { return new URL(c.url).origin === self.location.origin; } catch (_) { return false; } });
    if (mine.length) { const c = mine.find(x => x.visibilityState === 'visible') || mine[0]; for (const x of mine) { try { x.postMessage({ type: 'push-open', url }); } catch (_) {} } let fe = ''; try { await c.focus(); } catch (er) { fe = String(er && er.message || er); } await SW_DIAG('posted', { url, n: mine.length, focusErr: fe }); return; }
    let oe = ''; try { await self.clients.openWindow(url); } catch (er) { oe = String(er && er.message || er); } await SW_DIAG('openWindow', { url, err: oe });
  })());
});
