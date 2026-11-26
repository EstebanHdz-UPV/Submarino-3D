/** Bucle con paso de tiempo fijo, tope de dt y pausa al perder el foco (RNF-26, RNF-49). */
export class Loop {
  constructor({ step, update, fixedStep = 1 / 60, maxDt = 0.1 }) {
    this.step = step; this.update = update; this.fixedStep = fixedStep; this.maxDt = maxDt;
    this.acc = 0; this.paused = false; this.pausaUsuario = false; this.alCambiarPausa = null;
    this.alError = null; this.errores = new Map(); // un fallo repetido no debe detener todo el bucle de render
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; this.acc = 0; });
  }
  /** Llamar una vez por fotograma con el dt real en segundos. */
  /** Pausa pedida por el usuario: congela física, controles y telemetría; la escena se sigue dibujando. */
  setPausa(valor) {
    const v = !!valor;
    if (v === this.pausaUsuario) return v;
    this.pausaUsuario = v; this.acc = 0; // al reanudar no se acumula tiempo para "recuperar"
    this.alCambiarPausa?.(v);
    return v;
  }
  alternarPausa() { return this.setPausa(!this.pausaUsuario); }
  /** Ejecuta una función del bucle; si lanza, lo registra una vez por mensaje y devuelve false (el bucle sigue vivo). */
  _seguro(fn, arg, etapa) {
    try { fn(arg); return true; } catch (e) {
      const clave = `${etapa}:${e?.message ?? e}`, n = (this.errores.get(clave) ?? 0) + 1; this.errores.set(clave, n);
      if (n === 1) { if (this.alError) this.alError(e, etapa); else console.error(`[Loop] error en ${etapa}:`, e); }
      return false;
    }
  }
  tick(dtReal) {
    if (this.paused) return;
    if (this.pausaUsuario) { this._seguro(this.update, dtReal, 'update'); return; }
    this.acc += Math.min(dtReal, this.maxDt);
    let n = 0;
    while (this.acc >= this.fixedStep && n < 32) {
      if (!this._seguro(this.step, this.fixedStep, 'step')) { this.acc = 0; break; } // si la física falla, no se repite 32 veces
      this.acc -= this.fixedStep; n++;
    }
    this._seguro(this.update, dtReal, 'update');
  }
}
