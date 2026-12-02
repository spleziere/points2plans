/* ============================================================
   points2plans · Upload-Worker (Cloudflare Workers + R2)

   Nimmt große Punktwolken (.ply, .obj) direkt von der Website an und
   legt sie im R2-Speicher ab (Bucket mit EU-Gerichtsstand). Die Datei
   wird in Teilen hochgeladen, damit auch mehrere GB durchgehen.
   Nach dem Upload gibt der Worker einen signierten Download-Link zurück.
   Die Website schickt diesen Link mit der Anfrage per E-Mail an dich.

   Einstellungen im Cloudflare-Dashboard (Worker → Settings):
     Binding   SCANS            R2-Bucket, z. B. "points2plans-scans" (EU)
     Variable  ALLOWED_ORIGINS  "https://points2plans.com,https://www.points2plans.com"
     Secret    LINK_SECRET      langer Zufallstext (signiert die Download-Links)
     Variable  KEEP_DAYS        optional, Standard 180 (wie die Lösch-Regel im Bucket)

   Anleitung: siehe README.md, Abschnitt „Große Dateien: Cloudflare R2“.
   ============================================================ */

const MAX_FILE = 20 * 1024 ** 3;      // 20 GB pro Datei
const PART_SIZE = 50 * 1024 ** 2;     // 50 MB pro Teil (Workers-Grenze: 100 MB je Anfrage)
const EXT = /\.(ply|obj|mtl|jpe?g|png|zip)$/i; // Punktwolke, Mesh mit Textur, oder alles als ZIP

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, PUT, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' }
      : {};
    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors } });

    try {
      // Download-Link aus der E-Mail (für dich, nicht für Besucher)
      if (req.method === 'GET' && url.pathname.startsWith('/f/')) return download(url, env);
      if (req.method === 'GET' && url.pathname === '/') return new Response('points2plans upload: ok');

      // Uploads nur von der eigenen Website
      if (!cors['Access-Control-Allow-Origin']) return new Response('Forbidden', { status: 403 });
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (!env.SCANS || !env.LINK_SECRET) return json({ error: 'not_configured' }, 500);

      if (req.method === 'POST' && url.pathname === '/upload/start') {
        const { name, size } = await req.json();
        if (typeof name !== 'string' || !EXT.test(name)) return json({ error: 'format' }, 400);
        if (!(size > 0) || size > MAX_FILE) return json({ error: 'size' }, 400);
        const clean = name.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-120);
        const day = new Date().toISOString().slice(0, 10);
        const key = `${day}/${crypto.randomUUID()}/${clean}`;
        const up = await env.SCANS.createMultipartUpload(key, {
          httpMetadata: { contentType: 'application/octet-stream', contentDisposition: `attachment; filename="${clean}"` },
          customMetadata: { size: String(size), original: name.slice(0, 200) }
        });
        return json({ key, uploadId: up.uploadId, partSize: PART_SIZE });
      }

      if (req.method === 'PUT' && url.pathname === '/upload/part') {
        const key = url.searchParams.get('key'), uploadId = url.searchParams.get('uploadId');
        const n = parseInt(url.searchParams.get('part'), 10);
        if (!validKey(key) || !uploadId || !(n >= 1 && n <= 10000)) return json({ error: 'bad_request' }, 400);
        const len = parseInt(req.headers.get('Content-Length') || '0', 10);
        if (!(len > 0) || len > PART_SIZE) return json({ error: 'part_size' }, 400);
        const part = await env.SCANS.resumeMultipartUpload(key, uploadId).uploadPart(n, req.body);
        return json({ partNumber: part.partNumber, etag: part.etag });
      }

      if (req.method === 'POST' && url.pathname === '/upload/finish') {
        const { key, uploadId, parts } = await req.json();
        if (!validKey(key) || !uploadId || !Array.isArray(parts) || !parts.length) return json({ error: 'bad_request' }, 400);
        const obj = await env.SCANS.resumeMultipartUpload(key, uploadId).complete(parts);
        const days = parseInt(env.KEEP_DAYS || '180', 10);
        const exp = Math.floor(Date.now() / 1000) + days * 86400;
        const sig = await sign(env.LINK_SECRET, `${key}|${exp}`);
        const link = `${url.origin}/f/${key.split('/').map(encodeURIComponent).join('/')}?exp=${exp}&sig=${sig}`;
        return json({ key, size: obj.size, link });
      }

      if (req.method === 'POST' && url.pathname === '/upload/abort') {
        const { key, uploadId } = await req.json();
        if (validKey(key) && uploadId) await env.SCANS.resumeMultipartUpload(key, uploadId).abort();
        return json({ ok: true });
      }

      return json({ error: 'not_found' }, 404);
    } catch (e) {
      return json({ error: 'server', detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  }
};

// Schlüssel sehen immer so aus: JJJJ-MM-TT/<uuid>/<dateiname>
const validKey = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\/[\w.\-]+$/.test(k);

async function sign(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function download(url, env) {
  const key = decodeURIComponent(url.pathname.slice(3));
  const exp = parseInt(url.searchParams.get('exp') || '0', 10);
  const sig = url.searchParams.get('sig') || '';
  if (!validKey(key) || !env.LINK_SECRET) return new Response('Not found', { status: 404 });
  const good = await sign(env.LINK_SECRET, `${key}|${exp}`);
  if (sig.length !== good.length || !timingSafeEqual(sig, good)) return new Response('Forbidden', { status: 403 });
  if (exp < Date.now() / 1000) return new Response('Link abgelaufen, Datei wurde gelöscht.', { status: 410 });
  const obj = await env.SCANS.get(key);
  if (!obj) return new Response('Datei nicht mehr vorhanden (automatisch gelöscht).', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('Content-Length', String(obj.size));
  h.set('Cache-Control', 'private, no-store');
  return new Response(obj.body, { headers: h });
}

function timingSafeEqual(a, b) {
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
