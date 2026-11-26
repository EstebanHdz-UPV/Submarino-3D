// Historial de expediciones del pilotaje manual: resumen por salida y almacenamiento local acotado.
// Solo guarda cifras de la simulación (sin nombre ni identificadores personales). Lógica pura.

export const CLAVE_EXPEDICIONES = 'nautilus.expediciones';
export const MAX_EXPEDICIONES = 30;
export const DURACION_MIN_S = 10; // salidas más cortas no se registran
const KN = 0.514444;

const EVENTOS_CONTADOS = ['colapso', 'energia-agotada', 'alerta-profundidad', 'impacto', 'inundacion'];

export class ResumenExpedicion {
  constructor(inicioMs = Date.now()) {
    this.inicioMs = inicioMs; this.duracionS = 0; this.profundidadMaxM = 0; this.velocidadMaxMs = 0; this.distanciaM = 0;
    this.energiaInicialWh = null; this.energiaWh = null; this.usoAsistente = false;
    this.eventos = Object.fromEntries(EVENTOS_CONTADOS.map((k) => [k, 0]));
  }
  /** Una muestra de la simulación (snapshot) más la distancia acumulada de la física. */
  registrar(snap, distanciaM = null) {
    if (!snap) return;
    if (Number.isFinite(snap.t)) this.duracionS = Math.max(this.duracionS, snap.t);
    if (Number.isFinite(snap.depthM)) this.profundidadMaxM = Math.max(this.profundidadMaxM, snap.depthM);
    if (Number.isFinite(snap.speedMs)) this.velocidadMaxMs = Math.max(this.velocidadMaxMs, snap.speedMs);
    if (Number.isFinite(distanciaM)) this.distanciaM = Math.max(this.distanciaM, distanciaM);
    if (snap.floodKg > 1 && !this._inundado) { this._inundado = true; this.evento('inundacion'); } // se cuenta una vez por inundación
    else if (!(snap.floodKg > 1)) this._inundado = false;
    if (Number.isFinite(snap.energyWh)) { this.energiaInicialWh ??= snap.energyWh; this.energiaWh = snap.energyWh; }
  }
  evento(tipo) { if (tipo in this.eventos) this.eventos[tipo]++; }
  /** Registro persistible. `interrumpida` marca cierres por salir de la página. */
  finalizar({ interrumpida = false } = {}) {
    const usada = this.energiaInicialWh != null && this.energiaWh != null ? Math.max(0, this.energiaInicialWh - this.energiaWh) : 0;
    const r = (x, d) => Number(x.toFixed(d));
    return {
      id: `exp-${this.inicioMs}`, inicio: new Date(this.inicioMs).toISOString(), duracionS: r(this.duracionS, 1),
      profundidadMaxM: r(this.profundidadMaxM, 1), velocidadMaxNudos: r(this.velocidadMaxMs / KN, 1), distanciaM: Math.round(this.distanciaM),
      energiaUsadaWh: Math.round(usada), eventos: { ...this.eventos }, usoAsistente: this.usoAsistente, interrumpida: !!interrumpida
    };
  }
}

/** Valida y limpia un registro leído del almacenamiento. */
export function normalizarRegistro(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string') return null;
  const n = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
  const ev = Object.fromEntries(EVENTOS_CONTADOS.map((k) => [k, n(x.eventos?.[k])]));
  return { id: x.id, inicio: typeof x.inicio === 'string' ? x.inicio : '', duracionS: n(x.duracionS), profundidadMaxM: n(x.profundidadMaxM),
    velocidadMaxNudos: n(x.velocidadMaxNudos), distanciaM: n(x.distanciaM), energiaUsadaWh: n(x.energiaUsadaWh), eventos: ev, usoAsistente: !!x.usoAsistente, interrumpida: !!x.interrumpida };
}

export function cargarExpediciones(almacen, clave = CLAVE_EXPEDICIONES) {
  try {
    const lista = JSON.parse(almacen?.getItem(clave) ?? '[]');
    return Array.isArray(lista) ? lista.map(normalizarRegistro).filter(Boolean).slice(-MAX_EXPEDICIONES) : [];
  } catch { return []; }
}

/**
 * Añade un registro sin duplicar: si ya existe el mismo id (p. ej. cierre de página y luego finalización) lo reemplaza.
 * Ignora salidas muy cortas. Devuelve la lista resultante o null si no se guardó.
 */
export function guardarExpedicion(almacen, registro, clave = CLAVE_EXPEDICIONES) {
  const reg = normalizarRegistro(registro);
  if (!reg || reg.duracionS < DURACION_MIN_S) return null;
  const lista = cargarExpediciones(almacen, clave).filter((e) => e.id !== reg.id); lista.push(reg);
  const recortada = lista.slice(-MAX_EXPEDICIONES);
  try { almacen?.setItem(clave, JSON.stringify(recortada)); return recortada; } catch { return null; }
}

export function borrarExpediciones(almacen, clave = CLAVE_EXPEDICIONES) { try { almacen?.removeItem(clave); return true; } catch { return false; } }

export function estadisticasExpediciones(lista) {
  const l = lista ?? [];
  return {
    total: l.length, profundidadMaxM: Math.max(0, ...l.map((e) => e.profundidadMaxM)), distanciaTotalM: l.reduce((a, e) => a + e.distanciaM, 0),
    tiempoTotalS: l.reduce((a, e) => a + e.duracionS, 0), conIncidentes: l.filter((e) => Object.values(e.eventos).some((v) => v > 0)).length
  };
}

/** Texto de incidentes (no depende solo del color). */
export function describirEventos(ev) {
  const nombres = { colapso: 'colapso', 'energia-agotada': 'energía agotada', 'alerta-profundidad': 'alerta de profundidad', impacto: 'impacto(s)', inundacion: 'inundación' };
  const partes = Object.entries(ev ?? {}).filter(([, v]) => v > 0).map(([k, v]) => `${nombres[k] ?? k}${v > 1 ? ` ×${v}` : ''}`);
  return partes.length ? partes.join(', ') : 'sin incidentes';
}
