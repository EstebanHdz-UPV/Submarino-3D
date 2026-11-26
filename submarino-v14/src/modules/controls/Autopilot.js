// Pilotaje asistido para principiantes: mantener profundidad (con lastre) y mantener rumbo (con timón).
// Solo produce órdenes del mismo tipo que el teclado; la física no cambia. Cualquier orden manual
// del mismo eje (lastre o timón) lo desactiva, de modo que el control manual siempre prevalece.

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
/** Diferencia angular más corta en grados, en (-180, 180]. */
export const difAngulo = (a, b) => { let d = ((a - b) % 360 + 540) % 360 - 180; return d === -180 ? 180 : d; };

export const LIMITES = { profMinM: 1, rumboVelMinMs: 0.15 };

export class Autopilot {
  constructor(opts = {}) {
    // Lazo en cascada: error de profundidad → velocidad vertical deseada → llenado de lastre (la bomba es lenta).
    this.kpProf = opts.kpProf ?? 0.08; this.vzMax = opts.vzMax ?? 0.8; this.kvProf = opts.kvProf ?? 0.08; this.kiProf = opts.kiProf ?? 0.002;
    this.kpRumbo = opts.kpRumbo ?? 0.04; this.kdRumbo = opts.kdRumbo ?? 0.08;
    this.profundidad = { activo: false, objetivoM: 0 };
    this.rumbo = { activo: false, objetivoDeg: 0 };
    this._integ = 0; this._profPrev = null;
  }
  get activo() { return this.profundidad.activo || this.rumbo.activo; }

  /** Activa el mantenimiento de profundidad con el valor actual (o el indicado). */
  fijarProfundidad(snap, objetivoM = snap.depthM, llenadoNeutro = null) {
    this.profundidad = { activo: true, objetivoM: Math.max(LIMITES.profMinM, objetivoM) };
    // punto de partida: llenado de flotabilidad neutra si se conoce; si no, el llenado actual
    this._integ = clamp(Number.isFinite(llenadoNeutro) ? llenadoNeutro : (snap.ballastFill ?? 0.5), 0, 1); this._profPrev = snap.depthM;
  }
  fijarRumbo(snap, objetivoDeg = snap.headingDeg) { this.rumbo = { activo: true, objetivoDeg: ((objetivoDeg % 360) + 360) % 360 }; }
  soltarProfundidad() { this.profundidad.activo = false; this._profPrev = null; }
  soltarRumbo() { this.rumbo.activo = false; }
  soltarTodo() { this.soltarProfundidad(); this.soltarRumbo(); }
  /** Ajusta el objetivo de profundidad en pasos (m), sin salir de límites. */
  mover(deltaM, profMaxM = Infinity) { if (this.profundidad.activo) this.profundidad.objetivoM = clamp(this.profundidad.objetivoM + deltaM, LIMITES.profMinM, profMaxM); }
  girar(deltaDeg) { if (this.rumbo.activo) this.rumbo.objetivoDeg = (((this.rumbo.objetivoDeg + deltaDeg) % 360) + 360) % 360; }

  /**
   * Devuelve las órdenes asistidas y las aplica sobre `manual` (la lectura del teclado).
   * Si el piloto usa el timón o el lastre mientras el asistente controla ese eje, el asistente se suelta.
   * @returns {{ input: object, soltados: string[] }}
   */
  aplicar(dt, snap, manual) {
    const input = { ...manual }, soltados = [];
    if (!snap || !(dt > 0) || snap.colapsado || !snap.powered) { return { input, soltados }; }
    if (this.profundidad.activo) {
      if (manual.ballastCmd || manual.blow) { this.soltarProfundidad(); soltados.push('profundidad'); }
      else {
        const e = this.profundidad.objetivoM - snap.depthM; // + = hay que bajar
        const vz = this._profPrev == null ? 0 : (snap.depthM - this._profPrev) / dt; // + = bajando
        this._profPrev = snap.depthM;
        const vzDes = clamp(this.kpProf * e, -this.vzMax, this.vzMax);
        // el término integral corrige poco a poco el error del llenado neutro (con anti-windup por saturación)
        this._integ = clamp(this._integ + this.kiProf * (vzDes - vz) * dt, 0, 1);
        input.ballastTarget = clamp(this._integ + this.kvProf * (vzDes - vz), 0, 1);
        input.ballastCmd = 0;
      }
    }
    if (this.rumbo.activo) {
      if (manual.rudder) { this.soltarRumbo(); soltados.push('rumbo'); }
      else if (Math.abs(snap.forwardMs ?? 0) >= LIMITES.rumboVelMinMs) {
        const e = difAngulo(this.rumbo.objetivoDeg, snap.headingDeg);
        // en el simulador el rumbo crece hacia la izquierda: timón a la derecha (+) lo reduce
        input.rudder = clamp(-(this.kpRumbo * e - this.kdRumbo * (snap.yawRateDegS ?? 0)), -1, 1);
      } else input.rudder = 0; // sin velocidad el timón no actúa: se espera sin soltar el rumbo
    }
    return { input, soltados };
  }
}
