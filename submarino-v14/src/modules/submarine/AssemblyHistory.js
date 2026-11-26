// Historial de deshacer/rehacer del ensamblaje. Guarda copias de `assembly.piezas`; no valida ni
// modifica reglas: el ensamblaje sigue siendo la fuente de verdad. Solo vive en memoria.

const copia = (piezas) => JSON.parse(JSON.stringify(piezas ?? {}));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class AssemblyHistory {
  constructor(limite = 50) { this.limite = limite; this.pasado = []; this.futuro = []; }
  get puedeDeshacer() { return this.pasado.length > 0; }
  get puedeRehacer() { return this.futuro.length > 0; }
  /** Registra un cambio ya hecho. Ignora los que no modifican nada. Devuelve true si se registró. */
  registrar(antes, despues) {
    if (igual(antes, despues)) return false;
    this.pasado.push(copia(antes));
    if (this.pasado.length > this.limite) this.pasado.shift();
    this.futuro.length = 0; // un cambio nuevo invalida lo que se podía rehacer
    return true;
  }
  /** Devuelve el estado anterior (o null) y guarda `actual` para rehacer. */
  deshacer(actual) {
    if (!this.pasado.length) return null;
    this.futuro.push(copia(actual));
    return this.pasado.pop();
  }
  rehacer(actual) {
    if (!this.futuro.length) return null;
    this.pasado.push(copia(actual));
    return this.futuro.pop();
  }
  limpiar() { this.pasado.length = 0; this.futuro.length = 0; }
  static instantanea(piezas) { return copia(piezas); }
}
