/* Beszélgetés-felvétel tömörítése MP3-ba a böngészőben (2026-12-15, sales.js recCompact): 16 kHz mono PCM → 32 kbit/s MP3 (lamejs, LGPL – lásd LICENSE).
   Külön szálon fut, hogy a felület ne akadjon meg; több szál párhuzamosan a felvétel egy-egy részét kódolja. */
importScripts('lame.min.js');
onmessage = e => {
  try {
    const d = e.data, pcm = d.pcm, enc = new lamejs.Mp3Encoder(1, d.sr, d.kbps), out = [], B = 1152 * 20; let t = 0, len = 0;
    for (let i = 0; i < pcm.length; i += B) {
      const b = enc.encodeBuffer(pcm.subarray(i, i + B)); if (b.length) { out.push(new Uint8Array(b)); len += b.length; }
      const now = Date.now(); if (now - t > 300) { t = now; postMessage({ p: i / pcm.length }); }
    }
    const f = enc.flush(); if (f.length) { out.push(new Uint8Array(f)); len += f.length; }
    const mp3 = new Uint8Array(len); let o = 0; out.forEach(x => { mp3.set(x, o); o += x.length; });
    postMessage({ mp3 }, [mp3.buffer]);
  } catch (err) { postMessage({ err: String(err && err.message || err) }); }
};
