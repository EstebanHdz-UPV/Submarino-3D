// Servidor local de DEMOSTRACIÓN (SUB-04.08). ÚNICO uso de Node en el proyecto: servir archivos y la API de server/api.js.
// En STEAM no se ejecuta: el cliente usa PuertoSteam con la implementación de la plataforma.
// Solo módulos nativos. Escucha únicamente en 127.0.0.1.
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ejecutarMigraciones, sincronizarProyecto } from './server/migraciones.js';
import { crearApi } from './server/api.js';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';
const MAX_BODY = 1024 * 1024; // 1 MB

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.wasm': 'application/wasm'
};

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'";

async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new Error('Cuerpo demasiado grande');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const PROYECTO_ID_DEFECTO = 'submarino-exploracion-3d';
// Servidor de DEMOSTRACIÓN: sin cookie de sesión, el servidor asigna esta cuenta (NAUTILUS_USUARIO_DEMO="" exige iniciar sesión en sesion.html).
const api = crearApi({ raiz: ROOT, usuarioDemo: process.env.NAUTILUS_USUARIO_DEMO ?? 'alumno-demo' });
const safeName = (s) => String(s ?? 'sin-nombre').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'sin-nombre';
const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
};


// Registro en el Core/catálogo (E1): aplica migraciones pendientes y mantiene la tarjeta al día con el manifest.
const catalogo = (async () => {
  const { db } = await ejecutarMigraciones({ raiz: ROOT, log: (m) => console.log(m) });
  await sincronizarProyecto(db, { raiz: ROOT });
  return db;
})();
catalogo.catch((e) => console.error('No se pudo preparar el catálogo de proyectos:', e.message));
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), { 'Content-Type': MIME['.json'] });

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}`);

    // --- Catálogo de proyectos (E1/E2): solo lectura ---
    if (url.pathname === '/api/proyectos' && req.method === 'GET') {
      const db = await catalogo;
      const soloActivos = url.searchParams.get('activos') !== '0';
      return json(res, 200, { proyectos: await db.seleccionar('proyectos', (p) => !soloActivos || p.activo) });
    }
    if (url.pathname.startsWith('/api/proyectos/') && req.method === 'GET') {
      const db = await catalogo;
      const slug = safeName(decodeURIComponent(url.pathname.slice('/api/proyectos/'.length)));
      const [p] = await db.seleccionar('proyectos', (x) => x.slug === slug || x.id === slug);
      if (!p) return json(res, 404, { ok: false, error: 'Proyecto no registrado' });
      const rutas = (await db.seleccionar('rutas_aprendizaje', (r) => r.proyecto_id === p.id)).sort((a, b) => a.orden - b.orden);
      return json(res, 200, { ...p, rutas });
    }
    if (url.pathname === '/api/rutas-aprendizaje' && req.method === 'GET') {
      const db = await catalogo;
      const proyecto_id = safeName(url.searchParams.get('proyecto_id') || PROYECTO_ID_DEFECTO);
      const rutas = (await db.seleccionar('rutas_aprendizaje', (r) => r.proyecto_id === proyecto_id)).sort((a, b) => a.orden - b.orden);
      return json(res, 200, { proyecto_id, rutas });
    }

    // --- API con identidad de sesión (server/api.js): guardado, avance, telemetría, diseños y entregas ---
    if (await api.atender(req, res, url, () => readBody(req), (code, obj, headers = {}) => send(res, code, JSON.stringify(obj), { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...headers }))) return;

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método no permitido');

    // --- Archivos estáticos con protección contra path traversal ---
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const full = resolve(join(ROOT, rel));
    if (full !== ROOT && !full.startsWith(ROOT + sep)) return send(res, 403, 'Prohibido');
    if (rel.split('/').some((p) => p.startsWith('.'))) return send(res, 403, 'Prohibido');
    // Los registros de telemetría son datos de ejecución, no recursos públicos de la interfaz.
    if (rel.replaceAll('\\', '/').startsWith('/data/telemetry/')) return send(res, 403, 'Prohibido');
    // El código del servidor y las tablas del catálogo se consultan por la API, no como archivos.
    if (/^\/(server|data\/db)\//.test(rel.replaceAll('\\', '/'))) return send(res, 403, 'Prohibido');
    const info = await stat(full);
    if (!info.isFile()) return send(res, 404, 'No encontrado');
    const normRel = rel.replaceAll('\\', '/');
    const esRecursoPesado = normRel.startsWith('/assets/') || normRel.startsWith('/vendor/');
    res.writeHead(200, {
      'Content-Security-Policy': CSP,
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': MIME[extname(full).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': esRecursoPesado ? 'public, max-age=3600' : 'no-cache'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(full);
    stream.on('error', () => { if (!res.headersSent) send(res, 500, 'Error al leer archivo'); else res.end(); });
    stream.pipe(res);
  } catch (e) {
    const notFound = e && e.code === 'ENOENT';
    send(res, notFound ? 404 : 400, notFound ? 'No encontrado' : 'Solicitud inválida');
  }
}).listen(PORT, HOST, () => console.log(`Submarino de exploración en http://localhost:${PORT} (solo local)`));
