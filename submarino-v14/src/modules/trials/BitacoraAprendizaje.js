// Bitácora de aprendizaje: registro compacto de actividades, experimentos y resultados relevantes.
// Convierte los eventos que la aplicación ya emite en entradas legibles. Sin datos personales:
// solo cifras de las actividades y, opcionalmente, notas escritas por el propio estudiante. Lógica pura.

export const CLAVE_BITACORA = 'nautilus.bitacora';
export const MAX_ENTRADAS = 200;
export const MAX_NOTA = 280;
export const VENTANA_DUPLICADO_MS = 3000;

export const FASES = Object.freeze({ M: 'Matemáticas', S: 'Ciencias', T: 'Tecnología', E: 'Ingeniería', A: 'Arte', X: 'Exploración' });

const n = (v, d = 2) => (Number.isFinite(+v) && v !== '' && v !== null ? Number((+v).toFixed(d)) : null);
const fmt = (v, u, d = 2) => (n(v, d) === null ? null : `${n(v, d).toLocaleString('es-MX')} ${u}`.trim());
const et = (p, v, u, d) => { const x = fmt(v, u, d); return x ? `${p}${x}` : null; };
const unir = (...p) => p.filter(Boolean).join(' · ');

/**
 * Traduce un evento de la aplicación en una entrada de bitácora, o null si no es un hito relevante
 * (por ejemplo, cada cálculo intermedio de una calculadora no se registra: solo al completar la actividad).
 */
export function entradaDesdeEvento(evento, d = {}, ahoraMs = Date.now()) {
  if (!d || typeof d !== 'object') return null;
  const base = { t: new Date(ahoraMs).toISOString() };
  const cuestionario = d.moduloId !== undefined && Number.isFinite(d.total);
  if (cuestionario && (evento === 'matematicas_intento' || evento === 'ciencia_intento')) {
    return { ...base, tipo: 'cuestionario', fase: evento === 'matematicas_intento' ? 'M' : 'S', titulo: `Cuestionario: ${String(d.titulo ?? d.moduloId).slice(0, 80)}`,
      resultado: `${n(d.puntos, 0)} de ${n(d.total, 0)} (${n(d.porcentaje, 0)} %)`, exito: !!d.exito };
  }
  switch (evento) {
    case 'matematicas_intento':
      if (!d.completado) return null;
      return { ...base, tipo: 'actividad', fase: 'M', titulo: 'Presión hidrostática (P = ρ·g·h)',
        resultado: unir(fmt(d.presionPa, 'Pa', 0), et('ρ = ', d.rho, 'kg/m³', 0), et('g = ', d.g, 'm/s²'), et('h = ', d.h, 'm', 1)), exito: true };
    case 'ciencia_intento':
      if (!d.completado) return null;
      return { ...base, tipo: 'experimento', fase: 'S', titulo: 'Flotabilidad neutra (Arquímedes)',
        resultado: unir(et('masa ', d.masaKg, 'kg', 1), et('volumen ', d.volumenM3, 'm³', 3), et('empuje − peso = ', d.diferenciaN, 'N', 1)), exito: true };
    case 'programa_ejecutado':
      if (!d.completado) return null;
      return { ...base, tipo: 'actividad', fase: 'T', titulo: 'Programa de control de profundidad por bloques',
        resultado: unir(et('objetivo ', d.objetivoM, 'm', 1), et('profundidad inicial ', d.profundidadInicialM, 'm', 1)), exito: true };
    case 'biomimetica_completada':
      if (!d.completado) return null;
      return { ...base, tipo: 'actividad', fase: 'A', titulo: 'Diseño biomimético', resultado: unir(d.biomimetica ? `inspiración: ${String(d.biomimetica).slice(0, 60)}` : null, d.iluminacion ? `iluminación: ${String(d.iluminacion).slice(0, 40)}` : null), exito: true };
    case 'prueba-finalizada':
      return { ...base, tipo: 'prueba', fase: 'E', titulo: `Prueba de simulación${d.escenario ? `: ${String(d.escenario).slice(0, 60)}` : ''}`,
        resultado: unir(d.aprobado ? 'aprobada' : 'no aprobada', fmt(d.profundidadMaxM, 'm de profundidad máxima', 1)), exito: !!d.aprobado };
    case 'mision-completada':
      if (!d.titulo) return null;
      return { ...base, tipo: 'mision', fase: 'X', titulo: `Misión: ${String(d.titulo).slice(0, 80)}`,
        resultado: unir('cumplida', fmt(d.duracionS, 's de simulación', 0), fmt(d.profundidadMaxM, 'm de profundidad máxima', 1)), exito: true };
    case 'prediccion-mision':
      if (!Number.isFinite(d.h) || !Number.isFinite(d.valorAtm)) return null;
      return { ...base, tipo: 'prediccion', fase: 'M', titulo: `Predicción de presión a ${Math.round(d.h)} m`,
        resultado: unir(`tu estimación ${fmt(d.valorAtm, 'atm', 1)}`, `${d.medida ? 'medida' : 'cálculo'} de la simulación ${fmt(d.referenciaAtm, 'atm', 1)}`, fmt(d.errorPct, '% de diferencia', 1)), exito: !!d.exito };
    case 'descubrimiento':
      if (!d.nombre) return null;
      return { ...base, tipo: 'descubrimiento', fase: 'X', titulo: `Descubrimiento: ${String(d.nombre).slice(0, 60)}`,
        resultado: unir('elemento del pecio observado', fmt(d.profundidadM, 'm de profundidad', 1)), exito: true };
    case 'mision-fallida':
      if (!d.titulo) return null;
      return { ...base, tipo: 'mision', fase: 'X', titulo: `Misión: ${String(d.titulo).slice(0, 80)}`,
        resultado: unir('no lograda', d.motivo ? String(d.motivo).slice(0, 80) : null, fmt(d.profundidadMaxM, 'm de profundidad máxima', 1)), exito: false };
    case 'expedicion': {
      const inc = Object.values(d.eventos ?? {}).some((v) => v > 0);
      return { ...base, tipo: 'expedicion', fase: 'X', titulo: 'Expedición de pilotaje manual',
        resultado: unir(fmt(d.profundidadMaxM, 'm de profundidad máxima', 1), fmt((d.duracionS ?? 0) / 60, 'min', 1), fmt(d.distanciaM, 'm recorridos', 0), inc ? 'con incidentes' : 'sin incidentes'), exito: null };
    }
    default: return null;
  }
}

/** Nota escrita por el estudiante (texto plano, recortado). Devuelve null si está vacía. */
export function entradaNota(texto, ahoraMs = Date.now()) {
  const limpio = String(texto ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTA);
  return limpio ? { t: new Date(ahoraMs).toISOString(), tipo: 'nota', fase: 'X', titulo: 'Nota del estudiante', resultado: limpio, exito: null } : null;
}

export function normalizarEntrada(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !(x.fase in FASES)) return null;
  const f = new Date(x.t); if (Number.isNaN(f.getTime())) return null;
  return { id: x.id, t: f.toISOString(), tipo: String(x.tipo ?? 'actividad').slice(0, 20), fase: x.fase, titulo: String(x.titulo ?? '').slice(0, 120),
    resultado: String(x.resultado ?? '').slice(0, MAX_NOTA + 120), exito: x.exito === true ? true : x.exito === false ? false : null };
}

export function cargarBitacora(almacen, clave = CLAVE_BITACORA) {
  try { const l = JSON.parse(almacen?.getItem(clave) ?? '[]'); return Array.isArray(l) ? l.map(normalizarEntrada).filter(Boolean).slice(-MAX_ENTRADAS) : []; } catch { return []; }
}

let secuencia = 0;
/**
 * Añade una entrada. Evita duplicados idénticos seguidos (doble disparo) y limita el tamaño.
 * Devuelve la lista resultante, o null si no se guardó.
 */
export function agregarEntrada(almacen, entrada, clave = CLAVE_BITACORA) {
  if (!entrada) return null;
  const lista = cargarBitacora(almacen, clave);
  const ms = new Date(entrada.t).getTime();
  const dup = lista.some((e) => e.tipo === entrada.tipo && e.titulo === entrada.titulo && e.resultado === entrada.resultado && Math.abs(ms - new Date(e.t).getTime()) < VENTANA_DUPLICADO_MS);
  if (dup) return null;
  const nueva = normalizarEntrada({ ...entrada, id: `b-${ms}-${++secuencia}` });
  if (!nueva) return null;
  lista.push(nueva);
  const r = lista.slice(-MAX_ENTRADAS);
  try { almacen?.setItem(clave, JSON.stringify(r)); return r; } catch { return null; }
}

export function borrarBitacora(almacen, clave = CLAVE_BITACORA) { try { almacen?.removeItem(clave); return true; } catch { return false; } }

const diaLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export { diaLocal };

/** Filtra por fase y por rango de fechas locales 'YYYY-MM-DD' (ambos extremos incluidos). Más recientes primero. */
export function filtrarEntradas(lista, { fase = '', desde = '', hasta = '' } = {}) {
  return (lista ?? []).filter((e) => (!fase || e.fase === fase) && (!desde || diaLocal(e.t) >= desde) && (!hasta || diaLocal(e.t) <= hasta)).sort((a, b) => (a.t < b.t ? 1 : -1));
}

/** Agrupa (ya ordenadas) por día local. */
export function agruparPorDia(lista) {
  const grupos = new Map();
  for (const e of lista) { const d = diaLocal(e.t); if (!grupos.has(d)) grupos.set(d, []); grupos.get(d).push(e); }
  return [...grupos].map(([dia, entradas]) => ({ dia, entradas }));
}

export const estadoTexto = (exito) => (exito === true ? '✔ Logrado' : exito === false ? '✖ Por mejorar' : '• Registro');
