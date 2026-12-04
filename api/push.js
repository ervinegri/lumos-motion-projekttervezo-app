// Valódi (rendszerszintű) push-értesítés a feliratkozott eszközökre – Web Push (RFC 8291 aes128gcm + VAPID, RFC 8292).
// A VAPID-kulcspárt ez a függvény maga hozza létre az első használatkor, és a Neon adatbázisban tárolja (push_vapid tábla) –
// a titkos kulcs így sosem hagyja el a szervert, nincs a kódban és környezeti változóban sem. A feliratkozások is itt vannak (push_subs).
// GET  ?op=key                         → { key } (nyilvános kulcs a böngésző feliratkozásához – nem titok)
// POST ?op=sub   { email, sub }        → feliratkozás mentése      ┐
// POST ?op=unsub { endpoint }          → feliratkozás törlése      ├ csak az Apps Script hívhatja (saját Google-tokennel, _auth.js);
// POST ?op=send  { emails, payload }   → küldés az e-mailekhez     ┘ az Apps Script ellenőrzi, ki kinek küldhet
// POST ?op=count { email }             → hány eszköz van feliratkozva
const crypto = require('crypto');
const allowed = require('./_auth.js');
const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s || ''), 'base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

async function sql(query, params) {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '', m = /^postgres(?:ql)?:\/\/[^@]+@([^/:?]+)/.exec(url);
  if (!m) throw new Error('Nincs beállítva a DATABASE_URL.');
  const r = await fetch('https://' + m[1] + '/sql', { method: 'POST', body: JSON.stringify({ query, params: params || [] }), headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': url } });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || ('adatbázis ' + r.status)); return j.rows || [];
}
let VK = null, READY = false;
async function ready() {
  if (READY) return;
  await sql('CREATE TABLE IF NOT EXISTS push_vapid (id int PRIMARY KEY, pub text NOT NULL, priv text NOT NULL, created timestamptz DEFAULT now())');
  await sql('CREATE TABLE IF NOT EXISTS push_subs (endpoint text PRIMARY KEY, email text NOT NULL, sub jsonb NOT NULL, ua text, created timestamptz DEFAULT now(), last_ok timestamptz)');
  await sql('CREATE INDEX IF NOT EXISTS push_subs_email ON push_subs (email)');
  await sql('ALTER TABLE push_subs ADD COLUMN IF NOT EXISTS dev text');   // eszközazonosító: egy eszköz = egy feliratkozás (különben a régi címek is kapnák)
  READY = true;
}
async function vapidKey() {
  if (VK) return VK; await ready();
  let row = (await sql('SELECT pub, priv FROM push_vapid WHERE id = 1'))[0];
  if (!row) {   // első használat: kulcspár létrehozása itt, a szerveren
    const k = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), j = k.privateKey.export({ format: 'jwk' });
    const pub = b64u(Buffer.concat([Buffer.from([4]), unb64u(j.x), unb64u(j.y)]));
    await sql('INSERT INTO push_vapid (id, pub, priv) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING', [pub, j.d]);
    row = (await sql('SELECT pub, priv FROM push_vapid WHERE id = 1'))[0];
  }
  const pub = unb64u(row.pub);
  VK = { pub, pubStr: row.pub, key: crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: row.priv, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) } }) };
  return VK;
}
function vapidAuth(endpoint, vk) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), body = b64u(JSON.stringify({ aud, exp: now + 12 * 3600, sub: 'mailto:info@lumosmotion.com' }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key: vk.key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + b64u(vk.pub);
}
/** RFC 8291: a tartalom titkosítása az eszköz kulcsaival (csak az eszköz tudja visszafejteni) */
function encrypt(sub, text) {
  const uaPub = unb64u(sub.keys && sub.keys.p256dh), auth = unb64u(sub.keys && sub.keys.auth);
  if (uaPub.length !== 65 || auth.length < 16) throw new Error('hibás feliratkozás');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); const asPub = ecdh.getPublicKey(), shared = ecdh.computeSecret(uaPub);
  const ikm = hmac(hmac(auth, shared), Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]));
  const salt = crypto.randomBytes(16), prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(text, 'utf8'), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPub, ct]);
}
async function sendOne(it, vk) {
  const sub = it.sub || {}, ep = String(sub.endpoint || '');
  if (!/^https:\/\//.test(ep)) return { ep, gone: true };
  const p = it.payload || {}, text = JSON.stringify({ title: String(p.title || 'Lumos Motion').slice(0, 120), body: String(p.body || '').slice(0, 400), url: String(p.url || '/').slice(0, 600), tag: String(p.tag || '').slice(0, 80) });
  const r = await fetch(ep, { method: 'POST', headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high', Authorization: vapidAuth(ep, vk) }, body: encrypt(sub, text), signal: AbortSignal.timeout(15000) });
  return { ep, ok: r.status >= 200 && r.status < 300, gone: r.status === 404 || r.status === 410, status: r.status };
}
module.exports = async function (req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const op = String((req.query && req.query.op) || '');
  try {
    if (req.method === 'GET' && op === 'key') { const vk = await vapidKey(); res.end(JSON.stringify({ key: vk.pubStr })); return; }
    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
    if (op === 'diag') {   // ideiglenes hibakeresés (2026-12-01, iPhone-értesítésre koppintás): csak a Vercel-naplóba ír, semmit nem tárol
      let raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}); raw = String(raw || '').slice(0, 3000);
      console.log('[push-diag] ' + raw.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')); res.end('{"ok":true}'); return; }
    if (!(await allowed(req, res))) return;
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    await ready();
    if (op === 'sub') {
      const email = String(b.email || '').trim().toLowerCase(), sub = b.sub || {}, ep = String(sub.endpoint || '');
      if (!/@/.test(email) || !/^https:\/\//.test(ep) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) { res.statusCode = 400; res.end(JSON.stringify({ message: 'Hibás feliratkozás.' })); return; }
      const ua = String(b.ua || '').slice(0, 200), dev = String(b.dev || '').slice(0, 64);
      await sql('INSERT INTO push_subs (endpoint, email, sub, ua, dev) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (endpoint) DO UPDATE SET email = $2, sub = $3, ua = $4, dev = $5', [ep, email, JSON.stringify({ endpoint: ep, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }), ua, dev]);
      if (dev) await sql('DELETE FROM push_subs WHERE endpoint <> $1 AND (dev = $2 OR (dev IS NULL AND email = $3 AND ua = $4))', [ep, dev, email, ua]);   // ugyanerről az eszközről korábban mentett (régi) feliratkozások törlése
      const n = (await sql('SELECT count(*)::int AS n FROM push_subs WHERE email = $1', [email]))[0]; res.end(JSON.stringify({ ok: true, devices: n ? n.n : 1 })); return;
    }
    if (op === 'unsub') { await sql('DELETE FROM push_subs WHERE endpoint = $1', [String(b.endpoint || '')]); res.end('{"ok":true}'); return; }
    if (op === 'count') { const n = (await sql('SELECT count(*)::int AS n FROM push_subs WHERE email = $1', [String(b.email || '').trim().toLowerCase()]))[0]; res.end(JSON.stringify({ devices: n ? n.n : 0 })); return; }
    if (op === 'send') {
      const emails = (Array.isArray(b.emails) ? b.emails : []).map(e => String(e || '').trim().toLowerCase()).filter(e => /@/.test(e)).slice(0, 100);
      if (!emails.length) { res.end('{"sent":0}'); return; }
      const rows = await sql("SELECT endpoint, sub FROM push_subs WHERE email = ANY(string_to_array($1, E'\\n'))", [emails.join('\n')]);
      if (!rows.length) { res.end('{"sent":0,"devices":0}'); return; }
      const vk = await vapidKey(), payload = b.payload || {};
      console.log('[push-send] ' + JSON.stringify({ n: rows.length, title: String(payload.title || '').slice(0, 80), url: String(payload.url || '').slice(0, 300) }));   // hibakeresés: milyen címmel ment ki
      const out = await Promise.all(rows.map(r => sendOne({ sub: typeof r.sub === 'string' ? JSON.parse(r.sub) : r.sub, payload }, vk).catch(e => ({ ep: r.endpoint, err: String(e.message || e) }))));
      const gone = out.filter(x => x.gone).map(x => x.ep), ok = out.filter(x => x.ok).map(x => x.ep);
      if (gone.length) await sql("DELETE FROM push_subs WHERE endpoint = ANY(string_to_array($1, E'\\n'))", [gone.join('\n')]);
      if (ok.length) await sql("UPDATE push_subs SET last_ok = now() WHERE endpoint = ANY(string_to_array($1, E'\\n'))", [ok.join('\n')]);
      const errs = out.filter(x => x.err || (!x.ok && !x.gone)).map(x => ({ host: String(x.ep || '').replace(/^https:\/\/([^/]+).*/, '$1'), status: x.status, err: x.err }));
      console.log('[push-result] ' + JSON.stringify({ sent: ok.length, devices: rows.length, gone: gone.length, errors: errs }));   // hibakeresés: hány eszközre ment ki ténylegesen
      res.end(JSON.stringify({ sent: ok.length, devices: rows.length, gone: gone.length, errors: errs })); return;
    }
    res.statusCode = 400; res.end(JSON.stringify({ message: 'Ismeretlen művelet.' }));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ message: String(e.message || e) })); }
};
