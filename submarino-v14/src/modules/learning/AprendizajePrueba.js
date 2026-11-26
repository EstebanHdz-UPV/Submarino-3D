// Aprendizaje en pruebas y resultados (lógica pura): qué repasar antes de probar y cómo interpretar cada criterio
// del dictamen con las cifras reales de la simulación. Las causas son explicaciones didácticas, no diagnósticos exactos.
import { CONCEPTOS } from './PuenteSteam.js';
import { presionAbsolutaPa, densidadAgua } from '../physics/Pressure.js';

/** Conceptos a repasar antes de cada prueba (ids de data/scenarios.json). */
export const CONCEPTOS_ESCENARIO = Object.freeze({
  flotabilidad: ['flotabilidad', 'equilibrio'], inmersion: ['presion', 'flotabilidad'], profundidad: ['presion', 'resistencia'],
  maniobra: ['energia', 'equilibrio'], autonomia: ['energia', 'datos'], corriente: ['energia'], emergencia: ['flotabilidad', 'resistencia'], libre: ['datos']
});
export const conceptosDeEscenario = (id) => (CONCEPTOS_ESCENARIO[id] ?? []).map((c) => CONCEPTOS[c]);

/** Datos de la física de la simulación para crear una predicción de presión (misma fuente que el simulador). */
export function ctxFisica(world, env) {
  return { presionAbsAtm: (h) => presionAbsolutaPa(world, env, h) / 101325, rhoSuperficie: densidadAgua(world, env, 0), g: world.gravedad, patmAtm: world.presionAtmosfericaPa / 101325 };
}

const f1 = (x) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—');

/** Por cada criterio: concepto que lo explica, explicación según el resultado y, si falló, una idea de mejora. */
const CRITERIOS = {
  flota: { c: 'flotabilidad', ok: (r) => `Terminó a ${f1(r.profundidadFinalM)} m: el empuje (ρ·g·V) igualó o superó al peso, así que flota.`,
    no: (r) => `Terminó a ${f1(r.profundidadFinalM)} m: el peso superó al empuje. Con el lastre vacío la flotabilidad neta debe ser positiva.`, mejora: 'Quita masa o añade flotabilidad (espuma sintáctica, casco con más volumen) y mira la «flotabilidad neta» en el ensamblaje.' },
  nivelado: { c: 'equilibrio', ok: (r) => `Inclinación máxima ${f1(r.inclinacionMaxDeg)}°: el par recuperador (BG > 0) mantuvo el submarino nivelado.`,
    no: (r) => `Inclinación máxima ${f1(r.inclinacionMaxDeg)}°: las masas están descompensadas o el CG está demasiado alto respecto al CB.`, mejora: 'Baja las piezas pesadas, repártelas a ambos lados del centro y revisa BG y el trimado.' },
  alcanza: { c: 'flotabilidad', ok: (r) => `Se acercó a ${f1(r.errorMinProfundidadM)} m de la profundidad pedida.`,
    no: (r) => `Su mejor aproximación fue de ${f1(r.errorMinProfundidadM)} m: el lastre y el empuje no bastaron para llegar a la profundidad pedida en el tiempo disponible.`, mejora: 'Aumenta la capacidad o la bomba del lastre, o alarga la duración de la prueba.' },
  mantiene: { c: 'flotabilidad', ok: (r) => `Terminó a ${f1(r.profundidadFinalM)} m, cerca del objetivo: ajustó la flotabilidad casi a cero.`,
    no: (r) => `Terminó a ${f1(r.profundidadFinalM)} m: mantener profundidad exige flotabilidad casi neutra; un pequeño exceso de peso o empuje lo aleja.`, mejora: 'Ajusta el llenado de lastre al «llenado neutro» que indica el ensamblaje.' },
  sinColapso: { c: 'resistencia', ok: () => 'Ninguna pieza colapsó: la resistencia del casco superó la presión externa.',
    no: (r) => `Colapsó ${r.piezaColapso ?? 'una pieza'}: la presión externa superó su resistencia (en cascos esbeltos suele ser pandeo).`, mejora: 'Elige un material más rígido, más espesor o una forma más resistente (la esfera reparte mejor la presión).' },
  seguridad: { c: 'resistencia', ok: (r) => `Factor de seguridad mínimo ${f1(r.factorSeguridadMin)}: hubo margen respecto al colapso.`,
    no: (r) => `Factor de seguridad ${f1(r.factorSeguridadMin)}: el margen entre la presión alcanzada y la de colapso fue corto.`, mejora: 'Aumenta la profundidad de colapso (material o espesor) o reduce la profundidad de la misión.' },
  gira: { c: 'energia', ok: (r) => `Giró ${f1(r.giroTotalDeg)}°: el timón y las aletas desviaron suficiente flujo de agua.`,
    no: (r) => `Giró solo ${f1(r.giroTotalDeg)}°: el timón desvía el agua y su efecto crece con la velocidad.`, mejora: 'Sube la velocidad objetivo o revisa que tengas timón y aletas montados.' },
  radio: { c: 'energia', ok: (r) => `Radio de giro ${f1(r.radioGiroM)} m: maniobra ágil para su tamaño.`,
    no: (r) => `Radio de giro ${f1(r.radioGiroM)} m: demasiado amplio para su largo.`, mejora: 'Un casco más corto o más superficie de control reducen el radio de giro.' },
  energia: { c: 'energia', ok: (r) => `Quedó ${f1(r.energiaFinalPct)} % de batería: la energía alcanzó (t = E / P).`,
    no: (r) => `Quedó ${f1(r.energiaFinalPct)} % de batería: el consumo superó la energía disponible. La potencia crece con v³.`, mejora: 'Usa una batería mayor o navega más despacio: reducir v a la mitad reduce la potencia unas 8 veces.' },
  velocidad: { c: 'energia', ok: () => 'Alcanzó la velocidad pedida: el empuje igualó al arrastre.',
    no: () => 'No alcanzó la velocidad pedida: el empuje no superó al arrastre (F = ½·ρ·Cd·A·v²).', mejora: 'Aumenta la propulsión o reduce el área frontal y el arrastre.' },
  posicion: { c: 'energia', ok: (r) => `Deriva de ${f1(r.derivaFinalM)} m: la propulsión compensó la corriente.`,
    no: (r) => `Deriva de ${f1(r.derivaFinalM)} m: la corriente empujó más de lo que pudo compensar la propulsión.`, mejora: 'Más empuje o mejor control lateral para mantener la posición.' },
  emerge: { c: 'flotabilidad', ok: (r) => `Terminó a ${f1(r.profundidadFinalM)} m: la flotabilidad positiva lo llevó a superficie.`,
    no: (r) => `Terminó a ${f1(r.profundidadFinalM)} m: sin energía, solo la flotabilidad neta positiva puede subirlo; aquí no bastó.`, mejora: 'Asegura flotabilidad neta positiva con el lastre vacío (espuma o menos masa).' }
};

/**
 * @param {{resumen:object, dictamen:{checks:{id:string,ok:boolean,detalle?:string}[]}}} r resultado de ejecutarPrueba
 * @returns {{criterio:string, concepto:object, ok:boolean, texto:string, mejora:string|null}[]}
 */
export function interpretarResultado(r) {
  const res = r?.resumen, checks = r?.dictamen?.checks;
  if (!res || !Array.isArray(checks)) return [];
  return checks.filter((c) => CRITERIOS[c.id]).map((c) => {
    const d = CRITERIOS[c.id];
    return { criterio: c.id, concepto: CONCEPTOS[d.c], ok: !!c.ok, texto: c.ok ? d.ok(res) : d.no(res), mejora: c.ok ? null : d.mejora };
  });
}

/** Compara la predicción cualitativa («¿aprobará?») con el dictamen. */
export function evaluarPrediccionAprobado(aprueba, aprobado) {
  if (aprueba !== 'si' && aprueba !== 'no') return null;
  const acierto = (aprueba === 'si') === !!aprobado;
  return { acierto, texto: acierto ? `Acertaste: predijiste que ${aprobado ? 'aprobaría' : 'no aprobaría'} y así fue.` : `Esta vez no coincidió: pensabas que ${aprueba === 'si' ? 'aprobaría' : 'no aprobaría'}, pero ${aprobado ? 'aprobó' : 'no aprobó'}. Revisa abajo qué criterio lo explica.` };
}
