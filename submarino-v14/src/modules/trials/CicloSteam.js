// Ciclo STEAM de las misiones: PREDECIR → OBSERVAR → EXPLICAR. Lógica pura (sin DOM ni Babylon).
// El estudiante estima la presión absoluta a la profundidad objetivo (Matemáticas/Ciencias), la simulación la mide
// y se le explica la diferencia con los mismos datos. No hay puntos: solo retroalimentación y evidencia.
// Las cifras son de la simulación, no mediciones reales.

export const TOLERANCIA_ACIERTO_PCT = 15;
const PA_ATM = 101325;
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Profundidad (m) del primer objetivo de profundidad mínima de una misión, o null si no tiene. */
export function profundidadObjetivo(def) {
  const o = def?.objetivos?.find((x) => x.tipo === 'profundidad-min');
  return o && Number.isFinite(o.m) && o.m > 0 ? o.m : null;
}

/**
 * @param {object} def misión (de crearMisiones)
 * @param {{presionAbsAtm:(h:number)=>number, rhoSuperficie:number, g:number, patmAtm:number}} ctx datos de la física de la simulación
 * @returns {null|{h:number, dimension:'M', enunciado:string, formula:string, simulaAtm:number, simpleAtm:number}}
 */
export function crearPrediccion(def, ctx) {
  const h = profundidadObjetivo(def);
  if (h === null || typeof ctx?.presionAbsAtm !== 'function') return null;
  const simulaAtm = ctx.presionAbsAtm(h);
  if (!(simulaAtm > 0)) return null;
  const simpleAtm = num(ctx.patmAtm, 1) + num(ctx.rhoSuperficie) * num(ctx.g, 9.81) * h / PA_ATM;
  return { h, dimension: 'M', simulaAtm, simpleAtm,
    enunciado: `Antes de descender a ${Math.round(h)} m: ¿qué presión absoluta (en atm) crees que sentirá tu casco?`,
    formula: 'P = P_atm + ρ·g·h  (1 atm = 101 325 Pa; ρ del agua de mar ≈ 1 025 kg/m³)' };
}

/** Convierte lo escrito por el estudiante (admite coma decimal) en un número válido o null. */
export function leerValorAtm(texto) {
  const v = typeof texto === 'number' ? texto : Number(String(texto ?? '').trim().replace(',', '.'));
  return Number.isFinite(v) && v > 0 && v < 10000 ? v : null;
}

/**
 * Compara la predicción con la medida de la simulación a esa profundidad (o, si no se llegó, con el cálculo de la simulación).
 * @param {object} pred resultado de crearPrediccion
 * @param {number} valorAtm estimación del estudiante
 * @param {number|null} medidaAtm presión medida al alcanzar la profundidad objetivo
 */
export function evaluarPrediccion(pred, valorAtm, medidaAtm = null) {
  const v = leerValorAtm(valorAtm); if (!pred || v === null) return null;
  const medida = Number.isFinite(medidaAtm) && medidaAtm > 0;
  const ref = medida ? medidaAtm : pred.simulaAtm;
  const errorPct = Math.abs(v - ref) / ref * 100;
  const exito = errorPct <= TOLERANCIA_ACIERTO_PCT;
  const gaugeAtm = pred.simpleAtm - 1; // el error típico: olvidar sumar la presión atmosférica
  const lineas = [`Tu estimación: ${f1(v)} atm. ${medida ? 'La simulación midió' : 'La simulación calcula'} ${f1(ref)} atm a ${Math.round(pred.h)} m (diferencia ${f1(errorPct)} %).`];
  const cercaDeSimple = Math.abs(v - pred.simpleAtm) / pred.simpleAtm <= 0.04;
  const soloAgua = Math.abs(v - gaugeAtm) / Math.max(gaugeAtm, 1e-9) <= 0.02 && Math.abs(v - pred.simpleAtm) / pred.simpleAtm > 0.02;
  if (soloAgua) lineas.push(`Ojo: tu valor está muy cerca de la presión del agua sola (ρ·g·h). La presión absoluta suma además 1 atm de la atmósfera: ≈ ${f1(pred.simpleAtm)} atm con densidad constante.`);
  else if (errorPct <= 5) lineas.push('Muy buena estimación: aplicaste bien P = P_atm + ρ·g·h.');
  else if (cercaDeSimple) lineas.push(`Coincide con el cálculo de densidad constante (${f1(pred.simpleAtm)} atm). La simulación da otro valor porque el agua se comprime y su densidad aumenta con la profundidad (y cambia con la temperatura): al ser más densa, cada metro añade algo más de presión.`);
  else if (exito) lineas.push(`Buena estimación: quedó dentro del margen de ${TOLERANCIA_ACIERTO_PCT} %. Para afinarla: cada 10 m de agua de mar añaden ≈ 1 atm, más 1 atm de la atmósfera (≈ ${f1(pred.simpleAtm)} atm con densidad constante).`);
  else lineas.push(`Pista: cada 10 m de agua de mar añaden ≈ 1 atm, y a eso se suma 1 atm de la atmósfera. Para ${Math.round(pred.h)} m serían ≈ ${f1(pred.simpleAtm)} atm.`);
  return { valorAtm: v, referenciaAtm: ref, medida, errorPct, exito, lineas };
}

/** Datos para registrar el intento (telemetría y bitácora). */
export function resumenIntento(pred, ev) {
  return { fase: 'M', origen: 'mision', h: Math.round(pred.h), valorAtm: +ev.valorAtm.toFixed(2), referenciaAtm: +ev.referenciaAtm.toFixed(2), errorPct: +ev.errorPct.toFixed(1), medida: ev.medida, valido: true, exito: ev.exito };
}

/**
 * Evidencias de aprendizaje del pilotaje para la Ruta STEAM (solo cuenta lo registrado, sin puntos).
 * @param {{tipo?:string, exito?:boolean}[]} entradas bitácora @param {{misiones:number, descubrimientos:number, totalMisiones:number, totalDescubrimientos:number}} prog
 */
export function evidenciasPilotaje(entradas = [], prog = {}) {
  const pred = (Array.isArray(entradas) ? entradas : []).filter((e) => e?.tipo === 'prediccion');
  return { predicciones: pred.length, prediccionesAcertadas: pred.filter((e) => e.exito).length,
    misiones: num(prog.misiones), totalMisiones: num(prog.totalMisiones, 4), descubrimientos: num(prog.descubrimientos), totalDescubrimientos: num(prog.totalDescubrimientos, 6) };
}
