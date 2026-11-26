// Perfiles de calidad gráfica. Se eligen en Configuración (o se detectan solos) y se aplican al cargar:
// resolución de texturas, resolución de render, sombras, antialiasing, reflejos, efectos y cantidad de modelos.
// No cambian nada de la física ni de la lógica del simulador.
const CLAVE = 'submarino.calidad';

export const PERFILES = {
  baja: { nombre: 'Baja', ayuda: 'Para laptops básicas o con gráficos integrados antiguos', tex: '512', escala: 1.35, sombras: 0, msaa: 1, reflejos: 0, glow: false, rayos: false, bloom: false, distorsion: false, rayosAgua: false, modelos: 0, mar: 96, cielo: 256, nubesOct: 3, lluviaMax: 1500, salpiconMax: 400, aniso: 1, maxLuces: 4, detalle: 0, precargarCapas: false },
  media: { nombre: 'Media', ayuda: 'Para la mayoría de laptops (Intel Iris, AMD Radeon integrada)', tex: '1k', escala: 1.12, sombras: 1024, csm: false, msaa: 1, reflejos: 0, glow: true, rayos: false, bloom: true, distorsion: true, rayosAgua: true, modelos: 0.5, mar: 180, cielo: 512, nubesOct: 4, lluviaMax: 4000, salpiconMax: 1200, aniso: 4, maxLuces: 6, detalle: 1, precargarCapas: true },
  alta: { nombre: 'Alta', ayuda: 'Tarjeta gráfica dedicada (NVIDIA GTX/RTX, Radeon RX, Apple M)', tex: 'mixta', escala: 0, sombras: 2048, csm: false, msaa: 2, reflejos: 0.6, glow: true, rayos: true, bloom: true, distorsion: true, rayosAgua: true, modelos: 1, mar: 300, cielo: 512, nubesOct: 6, lluviaMax: 9000, salpiconMax: 3000, aniso: 8, maxLuces: 8, detalle: 1, precargarCapas: true },
  ultra: { nombre: 'Ultra', ayuda: 'Equipos de juego potentes: resolución nativa completa y sombras 4K', tex: 'mixta', escala: -1, sombras: 4096, csm: true, msaa: 4, reflejos: 1, glow: true, rayos: true, bloom: true, distorsion: true, rayosAgua: true, modelos: 1, mar: 360, cielo: 512, nubesOct: 6, lluviaMax: 9000, salpiconMax: 3000, aniso: 8, maxLuces: 8, detalle: 1, precargarCapas: true }
};
export const ORDEN = ['baja', 'media', 'alta', 'ultra'];

/** Detecta un perfil razonable a partir de la GPU, la memoria y los núcleos del equipo. */
export function detectar() {
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return 'baja';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { return 'media'; }
  const mem = navigator.deviceMemory ?? 8, nucleos = navigator.hardwareConcurrency ?? 4;
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'baja';
  if (/rtx|gtx 1[06-9]|radeon rx|radeon pro|apple m[1-9]|arc a/.test(gpu)) return mem >= 8 ? 'alta' : 'media';
  if (/nvidia|geforce|quadro/.test(gpu)) return 'alta';
  if (/iris|xe graphics|radeon|vega|apple/.test(gpu)) return mem >= 8 && nucleos >= 8 ? 'media' : mem <= 4 ? 'baja' : 'media';
  if (/intel|uhd|hd graphics|mali|adreno|powervr/.test(gpu)) return mem <= 4 ? 'baja' : 'media';
  return mem <= 4 ? 'baja' : 'media';
}

/** Lo que eligió el jugador: 'auto' o un perfil. */
export function eleccion() { try { const v = localStorage.getItem(CLAVE); return v && (v === 'auto' || PERFILES[v]) ? v : 'auto'; } catch { return 'auto'; } }
export function guardarEleccion(v) { try { localStorage.setItem(CLAVE, v); } catch { /* sin almacenamiento */ } }

let _id = null;
/** Perfil efectivo (id), resuelto una sola vez por carga. */
export function perfilId() { if (!_id) { const e = eleccion(); _id = e === 'auto' ? (globalThis.document ? detectar() : 'alta') : e; } return _id; }
export function perfil() { return PERFILES[perfilId()]; }
/** Un escalón por debajo (para recuperarse si la GPU se queda sin memoria). */
export function inferior(id) { const i = ORDEN.indexOf(id); return i > 0 ? ORDEN[i - 1] : null; }
