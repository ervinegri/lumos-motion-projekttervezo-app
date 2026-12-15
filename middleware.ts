/* Ügyfélportál saját címen (2026-12-15): az ugyfelportal.lumosmotion.hu főoldala az ugyfel.html.
   A vercel.json „rewrites” erre nem jó: a meglévő index.html (a fő app) elsőbbséget kap, ezért kell a middleware. */
export const config = { matcher: ['/', '/index.html'] };
export default function middleware(request: Request) {
  const u = new URL(request.url);
  if (u.hostname !== 'ugyfelportal.lumosmotion.hu') return;
  return new Response(null, { headers: { 'x-middleware-rewrite': new URL('/ugyfel.html' + u.search, u).toString() } });
}
