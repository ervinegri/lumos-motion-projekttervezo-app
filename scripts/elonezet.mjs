// Könnyített ügyfél-előnézet készítése (2026-12-15) – a .github/workflows/elonezet.yml futtatja 5 percenként.
// Teendők: Apps Script pvJobs (GitHub OIDC-tokennel) → a videó letöltése a nyilvános pCloud-linkről → ffprobe: ha már elég könnyű, „skip” →
// különben ffmpeg: legfeljebb 1920 px, H.264 ~6 Mbit/s, AAC, faststart → feltöltés a feltöltő alkalmazás átmeneti mappájába → pvDone.
// A repó nyilvános, ezért a naplóba linket, kódot, tokent nem írunk (::add-mask::), csak általános állapotot.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const API = (fs.readFileSync('config.js', 'utf8').match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/) || [])[0];
const mask = s => { if (s) console.log('::add-mask::' + s); };
const MAX_KBPS = 8500, MAX_PX = 1920;

async function oidc() {
  const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, t = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!u || !t) throw new Error('Nincs OIDC (permissions: id-token: write)');
  const j = await (await fetch(u + '&audience=lumos-elonezet', { headers: { Authorization: 'Bearer ' + t } })).json();
  mask(j.value); return j.value;
}
/* rövid adatbázis-kiesésnél (Neon) várunk és újrapróbáljuk; ha tartós, a futás csendben véget ér (a következő úgyis felveszi) – ne menjen hibalevél (Ervin, 2026-12-16) */
const DBDOWN = /adatbázis most nem érhető el|Adatbázis-hiba/i;
async function gas(fn, args) {
  for (let n = 0; ; n++) {
    let j; try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args }), redirect: 'follow' }); j = await r.json(); }
    catch (e) { j = { ok: false, error: 'hálózat: ' + e.message }; }
    if (j.ok) return j.data;
    const msg = String(j.error || 'hiba');
    if ((DBDOWN.test(msg) || /^hálózat/.test(msg)) && n < 4) { console.log(fn + ': az adatbázis most nem érhető el – újrapróbálás ' + (n + 1) + '/4'); await new Promise(r => setTimeout(r, 20000 * (n + 1))); continue; }
    if (DBDOWN.test(msg) && fn === 'pvJobs') { console.log('Az adatbázis tartósan nem érhető el – ez a futás kimarad, a következő pótolja.'); process.exit(0); }
    throw new Error(fn + ': ' + msg.slice(0, 120));
  }
}
/** a nyilvános linkből a videó közvetlen letöltési címe (fájl-link: maga a fájl; mappa-link: a legújabb videó) */
async function srcOf(link) {
  const code = (/code=([\w-]+)/.exec(link) || [])[1]; if (!code) throw new Error('nem pCloud-link'); mask(code);
  for (const h of ['eapi', 'api']) {
    const sj = await (await fetch(`https://${h}.pcloud.com/showpublink?code=${code}`)).json(); if (sj.result !== 0) continue;
    let fid = '', m = sj.metadata;
    if (m.isfolder) { const L = []; (function w(c) { (c || []).forEach(y => { if (y.isfolder) { if (!/^elonezet$/i.test(y.name)) w(y.contents); } else if (/^video\//.test(y.contenttype || '') || /\.(mp4|mov|m4v|mxf)$/i.test(y.name || '')) L.push(y); }); })(m.contents);
      L.sort((a, b) => new Date(b.modified) - new Date(a.modified)); if (!L.length) throw new Error('nincs videó a mappában'); fid = '&fileid=' + L[0].fileid; m = L[0]; }
    const d = await (await fetch(`https://${h}.pcloud.com/getpublinkdownload?code=${code}${fid}`)).json();
    if (d.result === 0 && d.hosts && d.hosts.length) { const url = 'https://' + d.hosts[0] + d.path; mask(url); return { url, size: Number(m.size) || 0 }; }
  }
  throw new Error('a pCloud-link nem érhető el');
}
async function download(url, path) {
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error('letöltés: HTTP ' + r.status);
  const out = fs.createWriteStream(path); for await (const ch of r.body) { if (!out.write(ch)) await new Promise(ok => out.once('drain', ok)); }
  await new Promise((ok, bad) => out.end(e => e ? bad(e) : ok()));
}
function probe(path) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path]).toString());
  const v = (j.streams || []).find(s => s.codec_type === 'video') || {}, dur = Number(j.format.duration) || 0, size = Number(j.format.size) || fs.statSync(path).size;
  return { w: Number(v.width) || 0, h: Number(v.height) || 0, dur, kbps: dur ? Math.round(size * 8 / dur / 1000) : 0, audio: (j.streams || []).some(s => s.codec_type === 'audio') };
}
async function upload(up, path) {
  const fd = new FormData(); fd.append('file', await fs.openAsBlob(path, { type: 'video/mp4' }), up.filename);
  const url = up.url + '?access_token=' + encodeURIComponent(up.token) + '&folderid=' + encodeURIComponent(up.folderid) + '&nopartial=1&renameifexists=0';
  const j = await (await fetch(url, { method: 'POST', body: fd })).json();
  if (j.result !== 0) throw new Error('feltöltés: ' + j.result + ' ' + String(j.error || '').slice(0, 80));
  return Number(((j.metadata || [])[0] || {}).fileid) || 0;
}

const tok = await oidc();
const { jobs = [], off } = await gas('pvJobs', [tok]);
if (off) { console.log('A pCloud-kapcsolat nincs beállítva – nincs teendő.'); process.exit(0); }
console.log('Teendő:', jobs.length);
/* a legfelső szintű MP4-dobozok sorrendje: a moov az mdat előtt van-e (gyors indulás) */
function fastStart(f) { const fd = fs.openSync(f, 'r'), st = fs.fstatSync(fd), b = Buffer.alloc(16); let pos = 0, moov = -1, mdat = -1;
  try { while (pos + 8 <= st.size) { fs.readSync(fd, b, 0, 16, pos); let sz = b.readUInt32BE(0); const ty = b.toString('latin1', 4, 8); if (sz === 1) sz = Number(b.readBigUInt64BE(8)); else if (sz === 0) sz = st.size - pos;
      if (ty === 'moov' && moov < 0) moov = pos; if (ty === 'mdat' && mdat < 0) mdat = pos; if (sz < 8) break; pos += sz; } } finally { fs.closeSync(fd); }
  return moov >= 0 && (mdat < 0 || moov < mdat); }
for (const [i, job] of jobs.entries()) {
  mask(job.link); mask(job.up && job.up.token);
  const tag = `#${i + 1}`;
  try {
    const src = await srcOf(job.link);
    console.log(tag, 'letöltés', Math.round(src.size / 1048576), 'MB');
    await download(src.url, 'in.mp4');
    const p = probe('in.mp4'), info = `${p.w}x${p.h}, ${Math.round(p.dur)} mp, ${p.kbps} kbit/s`;
    console.log(tag, info);
    if (p.kbps && p.kbps <= MAX_KBPS && Math.max(p.w, p.h) <= MAX_PX) {
      /* elég könnyű – de ha a fájl végén van a tartalomjegyzék (moov), a böngésző csak a teljes letöltés után indítja: ilyenkor újrakódolás nélkül átrendezzük */
      if (fastStart('in.mp4')) { await gas('pvDone', [tok, { key: job.key, skip: 1, info }]); console.log(tag, 'elég könnyű és gyorsan indul – nem kell előnézet'); continue; }
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', 'in.mp4', '-map', '0', '-c', 'copy', '-movflags', '+faststart', 'out.mp4'], { stdio: 'inherit' });
      const info3 = info + ' → gyorsan induló (faststart), újrakódolás nélkül';console.log(tag, info3);
      const fid3 = await upload(job.up, 'out.mp4'); await gas('pvDone', [tok, { key: job.key, fileid: fid3, info: info3 }]); console.log(tag, 'kész'); continue; }
    const vf = `scale='if(gte(iw,ih),min(${MAX_PX},iw),-2)':'if(gte(iw,ih),-2,min(${MAX_PX},ih))'`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', 'in.mp4', '-map', '0:v:0', ...(p.audio ? ['-map', '0:a:0'] : []), '-vf', vf,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p',
      ...(p.audio ? ['-c:a', 'aac', '-b:a', '160k', '-ac', '2'] : []), '-movflags', '+faststart', 'out.mp4'], { stdio: 'inherit' });
    const q = probe('out.mp4'), info2 = `${info} → ${q.w}x${q.h}, ${q.kbps} kbit/s, ${Math.round(fs.statSync('out.mp4').size / 1048576)} MB`;
    console.log(tag, info2);
    const fileid = await upload(job.up, 'out.mp4');
    await gas('pvDone', [tok, { key: job.key, fileid, info: info2 }]);
    console.log(tag, 'kész');
  } catch (e) {
    console.log(tag, 'hiba:', String(e && e.message || e).slice(0, 160));
    try { await gas('pvDone', [tok, { key: job.key, err: String(e && e.message || e).slice(0, 280) }]); } catch (_) { }
  } finally { for (const f of ['in.mp4', 'out.mp4']) try { fs.unlinkSync(f); } catch (_) { } }
}
