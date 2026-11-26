// Comprobación de WebGL y mensajes útiles cuando el arranque falla. Lógica pura (recibe fábricas, no toca el DOM global).

/**
 * Intenta crear un contexto WebGL con la fábrica de canvas indicada.
 * @param {() => {getContext: Function}} crearCanvas
 * @returns {{ok: boolean, version: 0|1|2, motivo?: string}}
 */
export function comprobarWebGL(crearCanvas) {
  let c;
  try { c = crearCanvas(); } catch (e) { return { ok: false, version: 0, motivo: 'no-canvas' }; }
  try {
    const gl2 = c.getContext('webgl2'); if (gl2) { gl2.getExtension?.('WEBGL_lose_context')?.loseContext?.(); return { ok: true, version: 2 }; }
  } catch { /* se prueba WebGL 1 */ }
  try {
    const gl1 = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (gl1) { gl1.getExtension?.('WEBGL_lose_context')?.loseContext?.(); return { ok: true, version: 1 }; }
  } catch { /* sin WebGL */ }
  return { ok: false, version: 0, motivo: 'sin-contexto' };
}

export const MENSAJE_SIN_WEBGL = Object.freeze({
  titulo: 'Tu navegador no puede mostrar gráficos 3D (WebGL)',
  detalle: 'NAUTILUS necesita WebGL para dibujar el submarino y el océano.',
  pasos: [
    'Activa la aceleración por hardware del navegador (Configuración → Sistema) y reinicia el navegador.',
    'Actualiza el navegador y los controladores de la tarjeta gráfica.',
    'Prueba con otro navegador moderno (Chrome, Edge o Firefox actualizados).',
    'Si usas un equipo escolar restringido, pide a quien lo administra que habilite WebGL.'
  ]
});

/** Convierte un error de arranque en un mensaje para el estudiante (el detalle técnico queda aparte). */
export function mensajeFalloArranque(error) {
  const tecnico = String(error?.message ?? error ?? 'error desconocido').slice(0, 300);
  if (/webgl|contexto|context/i.test(tecnico) || error?.codigo === 'SIN_WEBGL') return { ...MENSAJE_SIN_WEBGL, tecnico, reintentar: true };
  if (/fetch|network|404|failed to load|cargar|json/i.test(tecnico)) {
    return { titulo: 'No se pudieron cargar los datos del proyecto', detalle: 'Faltan archivos o la conexión con el servidor falló.',
      pasos: ['Comprueba que el servidor local esté en marcha y recarga la página.', 'Si el problema continúa, revisa que la carpeta del proyecto esté completa.'], tecnico, reintentar: true };
  }
  return { titulo: 'No se pudo iniciar NAUTILUS', detalle: 'Ocurrió un error inesperado al arrancar.', pasos: ['Recarga la página.', 'Si el problema continúa, avisa a tu docente con el detalle técnico.'], tecnico, reintentar: true };
}

export class ErrorWebGL extends Error { constructor(m = 'WebGL no disponible') { super(m); this.name = 'ErrorWebGL'; this.codigo = 'SIN_WEBGL'; } }
