'use strict';
/* pCloud könnyített videóváltozatok (Ervin, 2026-12-12: az ügyfél telefonon lassan töltötte be a videót).
   A pCloud a nyilvános link változatait (getpubvideolinks) a böngészőből hívva „Invalid link referer” (7010) hibával elutasítja, így a jóváhagyó oldal
   az eredeti, akár több száz MB-os fájlt játszotta le. Itt a szerveren, a pCloud saját nyilvános oldalának hivatkozásával kérjük le a változatokat.
   Csak a pCloud nyilvános (bárki által elérhető) adatait adja vissza; nincs benne kulcs vagy belépés. */
const HOSTS = ['eapi', 'api'];
const REFS = ['https://e.pcloud.link/', 'https://u.pcloud.link/', 'https://www.pcloud.com/'];
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {}, code = String(q.code || '').trim(), fid = String(q.fileid || '').trim();
  if (!/^[\w-]{10,80}$/.test(code) || (fid && !/^\d{1,20}$/.test(fid))) { res.status(400).json({ result: 2000, error: 'bad request' }); return; }
  const tried = [];
  /* diagnosztika / könnyített lejátszás (2026-12-15): a pCloud saját nyilvános oldala HLS-változatot is ad – ezt a szerveren olvassuk ki */
  if (q.op === 'page' || q.op === 'vlink') {
    try {
      if (q.op === 'page') {
        const r = await fetch('https://e.pcloud.link/publink/show?code=' + encodeURIComponent(code), { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' } });
        const h = await r.text(), m = /publinkData\s*=\s*(\{[\s\S]*?\});\s*(?:<\/script>|var |window\.)/.exec(h);
        let d = null; try { d = m ? JSON.parse(m[1]) : null; } catch (e) { d = null; }
        res.status(200).json({ result: d ? 0 : 1, len: h.length, variants: d && d.variants || [], found: !!m }); return;
      }
      const qs = ['vbitrate', 'abitrate', 'resolution', 'fixedbitrate'].filter(k => q[k]).map(k => '&' + k + '=' + encodeURIComponent(String(q[k]))).join('');
      const out = [];
      for (const meth of ['getpubvideolink', 'getpubvideolinks']) { for (const ref of REFS) { const r = await fetch('https://eapi.pcloud.com/' + meth + '?code=' + encodeURIComponent(code) + (fid ? '&fileid=' + fid : '') + qs, { headers: { Referer: ref, Origin: ref.replace(/\/$/, ''), 'User-Agent': 'Mozilla/5.0 (LumosMotion)' } }); let j = null; try { j = await r.json(); } catch (e) { j = { result: 'nojson ' + r.status }; } out.push({ meth, ref, j }); if (j && j.result === 0) break; } }
      res.status(200).json({ result: 0, out }); return;
    } catch (e) { res.status(200).json({ result: 1, error: String(e && e.message || e) }); return; }
  }
  for (const h of HOSTS) {
    for (const ref of REFS) {
      try {
        const r = await fetch(`https://${h}.pcloud.com/getpubvideolinks?code=${encodeURIComponent(code)}${fid ? '&fileid=' + fid : ''}`, { headers: { Referer: ref, Origin: ref.replace(/\/$/, ''), 'User-Agent': 'Mozilla/5.0 (LumosMotion)' } });
        const j = await r.json();
        tried.push(h + ' ' + ref + ' ' + j.result);
        if (j && j.result === 0) { res.status(200).json({ result: 0, host: h, variants: (j.variants || []).map(v => ({ isoriginal: !!v.isoriginal, width: v.width, height: v.height, videobitrate: v.videobitrate, audiobitrate: v.audiobitrate, hosts: v.hosts, path: v.path })) }); return; }
        if (j && j.result === 7001) break;   // ezen a szerveren ismeretlen a link – a másikon próbáljuk
      } catch (e) { tried.push(h + ' ' + ref + ' ERR ' + String(e && e.message || e).slice(0, 60)); }
    }
  }
  res.status(200).json({ result: 7010, error: 'nincs változat', tried });
};
