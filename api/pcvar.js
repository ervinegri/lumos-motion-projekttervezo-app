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
