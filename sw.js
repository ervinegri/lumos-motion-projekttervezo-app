/* Lumos Motion Projekttervező – értesítések (Web Push). SW_VERSION 2026-12-10a (a fájl változása frissíti a telepített service workert). Csak az értesítéseket kezeli, semmit nem gyorsítótáraz:
   az app mindig a hálózatról töltődik, így egy frissítés sosem ragad be. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Lumos Motion', url = d.url || '/', tag = d.tag || ('n' + Date.now());
  e.waitUntil((async () => {
    await self.registration.showNotification(title, { body: d.body || '', icon: '/apple-touch-icon.png', badge: '/apple-touch-icon.png', tag, renotify: true, data: { url } });
    /* tartalék (2026-12-10, Ervin: a „Mai teendők” értesítésre koppintva a projektlista nyílt meg): iOS-en, ha az app nem futott, a koppintás
       eseménye (notificationclick) néha egyáltalán nem fut le. Az utolsó értesítés címét ezért már megérkezéskor eltesszük; ha az app röviddel
       utána nyílik meg, és ez az értesítés már nincs az értesítési központban (rákoppintottak), az app ide ugrik. */
    try { const c = await caches.open('lpm-open'); await c.put('/__last', new Response(JSON.stringify({ url, tag, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); } catch (_) {}
    try { if (self.navigator && navigator.setAppBadge) { const n = (await self.registration.getNotifications()).length; await navigator.setAppBadge(n); } } catch (_) {}
  })());
});
const SW_DIAG = (ev, d) => { try { return fetch('/api/push?op=diag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ src: 'sw', sw: '2026-12-10a', ev, at: new Date().toISOString() }, d || {})) }).catch(() => {}); } catch (_) {} };   // ideiglenes hibakeresés
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    /* a címet ELŐSZÖR tesszük el (a lassú naplózás előtt): ha a rendszer közben leállítaná a service workert, az app akkor is tudja, hová kell ugrani */
    try { const c = await caches.open('lpm-open'); await c.put('/__open', new Response(JSON.stringify({ url, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); await c.delete('/__last'); } catch (_) {}   // az app (induláskor vagy előtérbe kerülve) innen veszi a címet (iOS-en a # elveszhet)
    try { const all0 = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); SW_DIAG('click', { url, data: e.notification.data || null, tag: e.notification.tag || '', clients: all0.map(c => ({ u: c.url, v: c.visibilityState, f: c.focused })) }); } catch (_) {}
    try { if (navigator.clearAppBadge) { const n = (await self.registration.getNotifications()).length; if (!n) await navigator.clearAppBadge(); else await navigator.setAppBadge(n); } } catch (_) {}
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    /* iOS (kezdőképernyős app): a focus() néha elutasít – az üzenetet ezért előbb küldjük el, és csak akkor nyitunk új ablakot, ha nincs futó app */
    const mine = all.filter(c => { try { return new URL(c.url).origin === self.location.origin; } catch (_) { return false; } });
    if (mine.length) { const c = mine.find(x => x.visibilityState === 'visible') || mine[0]; for (const x of mine) { try { x.postMessage({ type: 'push-open', url }); } catch (_) {} } let fe = ''; try { await c.focus(); } catch (er) { fe = String(er && er.message || er); } await SW_DIAG('posted', { url, n: mine.length, focusErr: fe }); return; }
    let oe = ''; try { await self.clients.openWindow(url); } catch (er) { oe = String(er && er.message || er); } await SW_DIAG('openWindow', { url, err: oe });
  })());
});
