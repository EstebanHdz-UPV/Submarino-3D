// Configuración del HUD: qué instrumentos se muestran y cómo se clasifica cada lectura.
// Lógica pura (sin DOM ni canvas) para poder probarla y reutilizarla.

export const CLAVE_HUD = 'nautilus.hud';

/** Instrumentos que el estudiante puede mostrar u ocultar. */
export const INSTRUMENTOS = [
  { id: 'bateria', etiqueta: 'Batería' },
  { id: 'velocidad', etiqueta: 'Velocidad' },
  { id: 'profundidad', etiqueta: 'Profundidad' },
  { id: 'presion', etiqueta: 'Presión' },
  { id: 'motor', etiqueta: 'Motor' },
  { id: 'lastre', etiqueta: 'Lastre' },
  { id: 'horizonte', etiqueta: 'Horizonte artificial' },
  { id: 'brujula', etiqueta: 'Brújula' },
  { id: 'escalaProfundidad', etiqueta: 'Escala de profundidad' },
  { id: 'sonar', etiqueta: 'Sonar' }
];

export const IDS_INSTRUMENTOS = INSTRUMENTOS.map((i) => i.id);

/** Por defecto se ven todos (comportamiento previo de v14). */
export const instrumentosPorDefecto = () => Object.fromEntries(IDS_INSTRUMENTOS.map((id) => [id, true]));

/** Normaliza datos externos: ignora claves desconocidas y valores no booleanos. */
export function normalizarInstrumentos(crudo) {
  const base = instrumentosPorDefecto();
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return base;
  for (const id of IDS_INSTRUMENTOS) if (typeof crudo[id] === 'boolean') base[id] = crudo[id];
  return base;
}

export function cargarInstrumentos(almacen) {
  try {
    const crudo = JSON.parse(almacen?.getItem(CLAVE_HUD) ?? 'null');
    return normalizarInstrumentos(crudo?.instrumentos);
  } catch { return instrumentosPorDefecto(); }
}

export function guardarInstrumentos(almacen, instrumentos) {
  try { almacen?.setItem(CLAVE_HUD, JSON.stringify({ instrumentos: normalizarInstrumentos(instrumentos) })); return true; } catch { return false; }
}

export const NIVELES = {
  normal: { id: 'normal', texto: '' },
  aviso: { id: 'aviso', texto: 'AVISO' },
  critico: { id: 'critico', texto: 'CRÍTICO' }
};

/**
 * Clasifica cada lectura con nivel y texto (no solo color).
 * Usa los mismos umbrales que Hud.alertas para no duplicar criterios.
 */
export function nivelesInstrumentos(s, stats) {
  const nivel = (id) => NIVELES[id];
  const dis = stats?.profundidadDisenoM ?? 0, col = stats?.profundidadColapsoM ?? 0, frac = stats?.alertaProfundidadFrac ?? 0.85;
  let prof = nivel('normal');
  if (s.colapsado || (dis > 0 && s.depthM > dis)) prof = nivel('critico');
  else if (dis > 0 && s.depthM > frac * dis) prof = nivel('aviso');
  let bat = nivel('normal');
  if (!s.powered) bat = nivel('critico'); else if (s.soc < 0.2) bat = nivel('aviso');
  // la presión sigue a la profundidad respecto del diseño
  const pres = prof;
  const lastre = s.floodKg > 1 ? nivel('critico') : nivel('normal');
  void col;
  return { bateria: bat, profundidad: prof, presion: pres, lastre, velocidad: nivel('normal'), motor: nivel('normal') };
}

/** Instrumentos de tipo "chip" visibles, en el orden en que se apilan. */
export const ORDEN_CHIPS = ['bateria', 'velocidad', 'profundidad', 'presion', 'motor', 'lastre'];
export const chipsVisibles = (instrumentos) => ORDEN_CHIPS.filter((id) => instrumentos[id]);
