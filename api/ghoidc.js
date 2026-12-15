'use strict';
/* GitHub Actions OIDC-token ellenőrzése a könnyített előnézet készítőjéhez (78_elonezet.gs, .github/workflows/elonezet.yml) – 2026-12-15.
   Az Apps Script nem tud RSA-aláírást ellenőrizni, ezért ide küldi a tokent. Itt nincs titok: a GitHub nyilvános kulcsaival (JWKS) nézzük az aláírást,
   és csak a saját repónk saját munkafolyamatának (main ág) friss tokenjét fogadjuk el. */
const crypto = require('crypto');
const ISS = 'https://token.actions.githubusercontent.com', AUD = 'lumos-elonezet', REPO = 'ervinegri/lumos-motion-projekttervezo-app';
const WF = REPO + '/.github/workflows/elonezet.yml@refs/heads/main';
let JWKS = null, JWKS_T = 0;
async function keys() {
  if (JWKS && Date.now() - JWKS_T < 3600e3) return JWKS;
  const j = await (await fetch(ISS + '/.well-known/jwks')).json(); JWKS = j.keys || []; JWKS_T = Date.now(); return JWKS;
}
const b64 = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}), jwt = String(body.jwt || '');
    const parts = jwt.split('.'); if (parts.length !== 3) throw new Error('formátum');
    const head = JSON.parse(b64(parts[0]).toString('utf8')), pay = JSON.parse(b64(parts[1]).toString('utf8'));
    if (head.alg !== 'RS256') throw new Error('alg');
    let k = (await keys()).find(x => x.kid === head.kid);
    if (!k) { JWKS = null; k = (await keys()).find(x => x.kid === head.kid); }
    if (!k) throw new Error('kulcs');
    const pub = crypto.createPublicKey({ key: k, format: 'jwk' });
    const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), pub, b64(parts[2]));
    if (!ok) throw new Error('aláírás');
    const now = Math.floor(Date.now() / 1000), aud = Array.isArray(pay.aud) ? pay.aud : [pay.aud];
    if (pay.iss !== ISS || aud.indexOf(AUD) < 0 || pay.repository !== REPO || pay.job_workflow_ref !== WF || !(pay.exp > now) || (pay.nbf && pay.nbf > now + 60)) throw new Error('jogosultság');
    res.status(200).json({ ok: true, run: String(pay.run_id || ''), event: String(pay.event_name || '') });
  } catch (e) { res.status(403).json({ ok: false, error: String(e && e.message || e).slice(0, 60) }); }
};
