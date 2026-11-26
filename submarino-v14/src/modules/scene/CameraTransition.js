// Transición breve entre cámaras. Lógica pura (sin Babylon) para poder probarla.
// Solo es visual: no toca la física ni retrasa el control del submarino.

export const DURACION_TRANSICION_S = 0.35;
export const ETIQUETAS_CAMARA = { seguimiento: 'Seguimiento', orbita: 'Órbita libre', proa: 'Proa (cabina)' };

/** Suavizado en S (0..1); acota la entrada. */
export const suavizado = (t) => { const x = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0)); return x * x * (3 - 2 * x); };

/** Duración efectiva: 0 (cambio inmediato) si el usuario pide reducir el movimiento. */
export const duracionTransicion = (reducirMovimiento) => (reducirMovimiento ? 0 : DURACION_TRANSICION_S);

const lerp = (a, b, e) => a + (b - a) * e;
export const mezclarVector = (a, b, e) => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: lerp(a.z, b.z, e) });
export const normalizar = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

/** Vector unitario de a hacia b (si coinciden, devuelve `defecto`). */
export function direccion(a, b, defecto = { x: 0, y: 0, z: 1 }) {
  const v = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  return Math.hypot(v.x, v.y, v.z) < 1e-9 ? defecto : normalizar(v);
}

/** Mezcla dos direcciones unitarias. Si son casi opuestas (la mezcla se anularía) usa la de destino. */
export function mezclarDireccion(a, b, e) {
  const m = mezclarVector(a, b, e);
  return Math.hypot(m.x, m.y, m.z) < 1e-3 ? { ...b } : normalizar(m);
}

/** Diferencia angular más corta entre a y b, en (-π, π]. */
export const difAngulo = (a, b) => { const d = b - a; return Math.atan2(Math.sin(d), Math.cos(d)); };

/** Parámetros esféricos (convención ArcRotateCamera) de una pose posición/objetivo. */
export function esfericos(pos, target) {
  const dx = pos.x - target.x, dy = pos.y - target.y, dz = pos.z - target.z;
  const radius = Math.hypot(dx, dy, dz) || 1e-6;
  return { alpha: Math.atan2(dz, dx), beta: Math.acos(Math.min(1, Math.max(-1, dy / radius))), radius };
}

/** Mezcla esféricos tomando el camino angular más corto (nunca da la vuelta larga). */
export function mezclarEsfericos(a, b, e) {
  return { alpha: a.alpha + difAngulo(a.alpha, b.alpha) * e, beta: lerp(a.beta, b.beta, e), radius: lerp(a.radius, b.radius, e) };
}

/** Estado de una transición en curso. */
export class Transicion {
  constructor() { this.cancelar(); }
  iniciar(duracionS) { if (!(duracionS > 0)) { this.cancelar(); return false; } this.dur = duracionS; this.t = 0; this.activa = true; return true; }
  cancelar() { this.activa = false; this.t = 0; this.dur = 0; }
  /** Avanza dt y devuelve el progreso suavizado (0..1), o null si no hay transición. Al llegar a 1 se desactiva. */
  avanzar(dt) {
    if (!this.activa) return null;
    this.t += Math.max(0, dt || 0);
    const e = suavizado(this.t / this.dur);
    if (this.t >= this.dur) this.activa = false;
    return e;
  }
}
