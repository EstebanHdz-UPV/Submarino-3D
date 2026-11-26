// Misiones de exploración del pilotaje manual. Lógica pura (sin DOM ni Babylon): definiciones, evaluación
// de objetivos con datos de la simulación, guía hacia un punto y persistencia segura de las misiones cumplidas.
// Todo criterio se mide con datos verificables (profundidad, distancia, batería, daños); no hay puntos ni premios.

export const CLAVE_MISIONES = 'nautilus.misiones';
export const MAX_MISIONES_GUARDADAS = 20;

const num = (x, d = 0) => (Number.isFinite(x) ? x : d);
const redondear = (x) => Math.round(x);

/**
 * Misiones disponibles para un submarino y un mundo concretos.
 * @param {{profTitanicM:number, profDisenoM:number}} ctx
 * Cada misión trae `disponible` y, si no lo está, `requisito` (qué debe mejorar el diseño): así una misión
 * imposible no se ofrece como si fuera alcanzable.
 */
export function crearMisiones(ctx = {}) {
  const profT = Math.max(0, num(ctx.profTitanicM)), dis = Math.max(0, num(ctx.profDisenoM));
  const niv = redondear(Math.max(0, profT - 30));
  const resiste = (m) => ({ ok: dis >= m, texto: `Un casco de diseño para al menos ${redondear(m)} m (el tuyo: ${redondear(dis)} m)` });
  const lista = [
    { id: 'titanic', titulo: 'Primer contacto con el Titanic', dimension: 'X',
      resumen: 'Desciende hasta el nivel del pecio y acércate a su proa sin superar los límites de tu diseño.',
      competencia: 'Presión hidrostática y límites de diseño: llegar profundo exige un casco que lo resista.',
      objetivos: [{ id: 'descender', tipo: 'profundidad-min', m: niv, texto: `Descender a ${niv} m o más` },
        { id: 'acercarse', tipo: 'cerca', poi: 'titanic', m: 60, minProfM: niv, texto: 'Acercarte a menos de 60 m del Titanic' }],
      requisitos: [resiste(profT)] },
    { id: 'popa', titulo: 'Inspección de la popa', dimension: 'X',
      resumen: 'Navega hasta la popa del pecio, separada de la proa hundida.',
      competencia: 'Orientación con el sonar y control de rumbo y velocidad.',
      objetivos: [{ id: 'descender', tipo: 'profundidad-min', m: niv, texto: `Descender a ${niv} m o más` },
        { id: 'popa', tipo: 'cerca', poi: 'popa', m: 40, minProfM: niv, texto: 'Acercarte a menos de 40 m de la popa' }],
      requisitos: [resiste(profT)] },
    { id: 'prudente', titulo: 'Inmersión prudente', dimension: 'E',
      resumen: 'Baja al 80 % de la profundidad de diseño, sin superarla, y vuelve a la superficie con batería de reserva.',
      competencia: 'Margen de seguridad, energía y planificación del regreso.',
      objetivos: [{ id: 'bajar', tipo: 'profundidad-min', m: redondear(dis * 0.8), texto: `Descender a ${redondear(dis * 0.8)} m (80 % de tu diseño)` },
        { id: 'regreso', tipo: 'regreso', profMaxM: 3, socMin: 0.3, texto: 'Volver a la superficie con al menos 30 % de batería' }],
      fallos: [{ tipo: 'supera-diseno', texto: 'Superaste la profundidad de diseño' }],
      requisitos: [{ ok: dis >= 20, texto: `Un casco de diseño para al menos 20 m (el tuyo: ${redondear(dis)} m)` }] },
    { id: 'estable', titulo: 'Profundidad estable', dimension: 'T',
      resumen: 'Mantén 50 m de profundidad, con un margen de ±3 m, durante 20 s de simulación.',
      competencia: 'Control de flotabilidad: lastre, equilibrio y respuesta del sistema.',
      objetivos: [{ id: 'sostener', tipo: 'sostener-profundidad', m: 50, tolM: 3, s: 20, texto: 'Mantener 50 ± 3 m durante 20 s' }],
      requisitos: [resiste(60)] }
  ];
  return lista.map((m) => { const falta = m.requisitos.filter((r) => !r.ok); return { ...m, disponible: falta.length === 0, requisito: falta[0]?.texto ?? null }; });
}

/**
 * Estado de una misión en curso. Los objetivos se cumplen EN ORDEN (cada uno solo cuenta cuando el anterior ya está
 * hecho) y un objetivo cumplido no se pierde. Falla si el casco colapsa, se agota la energía o se rompe una regla propia.
 */
export class ProgresoMision {
  constructor(mision, inicioT = 0) {
    this.mision = mision; this.estado = 'activa'; this.motivoFallo = null; this.inicioT = num(inicioT); this.finT = null;
    this.hechos = mision.objetivos.map(() => false); this.valores = mision.objetivos.map(() => null);
    this._sost = 0; this._tPrev = null; this.profMaxM = 0;
  }
  get actual() { return this.hechos.findIndex((h) => !h); }
  get cumplidos() { return this.hechos.filter(Boolean).length; }
  get objetivoActual() { const i = this.actual; return i < 0 ? null : this.mision.objetivos[i]; }
  /** @param {{t,depthM,soc,powered,colapsado,profDisenoM,dist:{titanic?:number,popa?:number}}} e muestra de la simulación */
  actualizar(e) {
    if (this.estado !== 'activa' || !e) return this.estado;
    const t = num(e.t), depth = num(e.depthM), dt = this._tPrev === null ? 0 : Math.min(1, Math.max(0, t - this._tPrev));
    this._tPrev = t; this.profMaxM = Math.max(this.profMaxM, depth);
    const falla = (m) => { this.estado = 'fallida'; this.motivoFallo = m; this.finT = t; return this.estado; };
    if (e.colapsado) return falla('El casco colapsó');
    if (e.powered === false) return falla('Se agotó la energía');
    if (this.mision.fallos?.some((f) => f.tipo === 'supera-diseno') && num(e.profDisenoM) > 0 && depth > e.profDisenoM) return falla('Superaste la profundidad de diseño');
    const i = this.actual; if (i < 0) return this.estado;
    const o = this.mision.objetivos[i];
    let hecho = false;
    switch (o.tipo) {
      case 'profundidad-min': this.valores[i] = depth; hecho = depth >= o.m; break;
      case 'cerca': { const d = e.dist?.[o.poi]; this.valores[i] = Number.isFinite(d) ? d : null; hecho = Number.isFinite(d) && d <= o.m && depth >= num(o.minProfM); break; }
      case 'regreso': this.valores[i] = depth; hecho = depth <= o.profMaxM && num(e.soc) >= o.socMin; break;
      case 'sostener-profundidad':
        if (Math.abs(depth - o.m) <= o.tolM) this._sost += dt; else this._sost = 0;
        this.valores[i] = this._sost; hecho = this._sost >= o.s; break;
      default: break;
    }
    if (hecho) { this.hechos[i] = true; if (this.cumplidos === this.hechos.length) { this.estado = 'completada'; this.finT = t; } }
    return this.estado;
  }
  /** Duración de la misión en segundos de simulación. */
  get duracionS() { return this.finT === null ? null : Math.max(0, this.finT - this.inicioT); }
}

/** Dirección y distancia hasta un punto, relativas al rumbo del submarino (convención del sonar: derecha > 0). */
export function guiaHaciaPunto(pos, objetivo, headingRad) {
  const dx = num(objetivo.x) - num(pos.x), dz = num(objetivo.z) - num(pos.z), distM = Math.hypot(dx, dz);
  let rel = (Math.atan2(dx, dz) - num(headingRad)) * 180 / Math.PI;
  rel = ((rel + 540) % 360) - 180; // (-180, 180]
  const lado = Math.abs(rel) < 15 ? 'al frente' : Math.abs(rel) > 165 ? 'detrás' : rel > 0 ? 'a tu derecha' : 'a tu izquierda';
  return { distM, relDeg: rel, lado };
}

/** Texto compacto del seguimiento (máx. 3 líneas) para mostrar mientras se pilota. */
export function textoSeguimiento(p, guia = null) {
  const m = p.mision, n = m.objetivos.length;
  if (p.estado === 'completada') return [`✔ Misión cumplida: ${m.titulo}`];
  if (p.estado === 'fallida') return [`✖ Misión fallida: ${m.titulo}`, p.motivoFallo ?? ''].filter(Boolean);
  const o = p.objetivoActual, i = p.actual, v = p.valores[i];
  const prog = o.tipo === 'sostener-profundidad' ? ` (${num(v).toFixed(0)}/${o.s} s)`
    : (o.tipo === 'profundidad-min' || o.tipo === 'regreso') && Number.isFinite(v) ? ` (ahora ${Math.max(0, redondear(v))} m)` : '';
  const lineas = [`Misión: ${m.titulo} · ${p.cumplidos}/${n}`, `${o.texto}${prog}`];
  if (guia) lineas.push(`${guia.nombre}: ${redondear(guia.distM)} m, ${guia.lado}`);
  return lineas;
}

// ── Persistencia ─────────────────────────────────────────────────────────────
export function normalizarMisiones(crudo) {
  const salida = { completadas: {} };
  const c = crudo?.completadas;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return salida;
  for (const [id, v] of Object.entries(c).slice(0, MAX_MISIONES_GUARDADAS)) {
    if (!/^[a-z0-9_-]{1,40}$/.test(id) || !v || typeof v !== 'object') continue;
    const veces = Math.min(999, Math.max(1, Math.trunc(num(v.veces, 1))));
    const ultima = typeof v.ultima === 'string' && !Number.isNaN(Date.parse(v.ultima)) ? v.ultima : null;
    salida.completadas[id] = { veces, ultima };
  }
  return salida;
}
export function cargarMisiones(almacen) {
  try { return normalizarMisiones(JSON.parse(almacen?.getItem(CLAVE_MISIONES) ?? 'null')); } catch { return { completadas: {} }; }
}
/** Suma una finalización. No lanza nunca; devuelve el estado resultante. */
export function registrarMisionCompletada(almacen, id, ahoraMs = Date.now()) {
  const est = cargarMisiones(almacen);
  if (!/^[a-z0-9_-]{1,40}$/.test(String(id))) return est;
  const prev = est.completadas[id];
  est.completadas[id] = { veces: Math.min(999, (prev?.veces ?? 0) + 1), ultima: new Date(ahoraMs).toISOString() };
  try { almacen?.setItem(CLAVE_MISIONES, JSON.stringify(est)); } catch { /* sin almacenamiento: no se guarda */ }
  return est;
}
