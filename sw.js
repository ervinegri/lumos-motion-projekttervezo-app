/* Lumos Motion Projekttervező – értesítések (Web Push). Csak az értesítéseket kezeli, semmit nem gyorsítótáraz:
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
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    try { if (navigator.clearAppBadge) { const n = (await self.registration.getNotifications()).length; if (!n) await navigator.clearAppBadge(); else await navigator.setAppBadge(n); } } catch (_) {}
    try { const c = await caches.open('lpm-open'); await c.put('/__open', new Response(JSON.stringify({ url, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); } catch (_) {}   // az app (induláskor vagy előtérbe kerülve) innen veszi a címet (iOS-en a # elveszhet)
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (new URL(c.url).origin === self.location.origin) { try { await c.focus(); c.postMessage({ type: 'push-open', url }); return; } catch (_) {} } }
    await self.clients.openWindow(url);
  })());
});
