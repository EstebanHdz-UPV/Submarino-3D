// Descubrimientos del pecio. Lógica pura: definiciones, detección por proximidad real y persistencia segura.
// Un elemento se "descubre" al acercarse a él con el submarino (distancia medida en la simulación); no hay fotos
// ni puntos. Las fichas son texto educativo breve.

export const CLAVE_DESCUBRIMIENTOS = 'nautilus.descubrimientos';

export const DESCUBRIMIENTOS = Object.freeze([
  { id: 'proa', nombre: 'Casco de la proa', radioM: 30, pista: 'Acércate al casco hundido.',
    ficha: 'El casco de acero se oxida lentamente a gran profundidad. Además de la corrosión, ciertas bacterias que se alimentan de hierro forman "carámbanos de óxido" que lo van debilitando.' },
  { id: 'mastil', nombre: 'Mástil caído', radioM: 20, pista: 'Busca sobre la cubierta, hacia un extremo del casco.',
    ficha: 'Los objetos grandes que cayeron al fondo quedan donde terminan; el sedimento y la oscuridad los conservan mejor que la superficie.' },
  { id: 'helice', nombre: 'Hélice', radioM: 20, pista: 'Está en la popa, separada de la proa.',
    ficha: 'Una hélice convierte el giro de un eje en empuje empujando agua hacia atrás. El bronce resiste mejor la corrosión que el acero, por eso suele verse mejor conservado.' },
  { id: 'timon', nombre: 'Timón', radioM: 20, pista: 'También en la popa.',
    ficha: 'El timón desvía el flujo de agua que deja la hélice y así gira el barco. Tu submarino hace lo mismo con sus aletas.' },
  { id: 'calderas', nombre: 'Calderas', radioM: 25, pista: 'Restos cilíndricos en el fondo, entre la proa y la popa.',
    ficha: 'Las calderas producían el vapor que movía las máquinas. Eran de acero grueso y, al ser huecas y pesadas, cayeron al fondo casi intactas.' },
  { id: 'restos', nombre: 'Campo de restos', radioM: 45, pista: 'Zona de objetos dispersos detrás de la proa.',
    ficha: 'Cuando un barco se rompe al hundirse, los objetos más pesados caen antes y más cerca, y los ligeros se dispersan más: el campo de restos cuenta cómo ocurrió.' }
]);

const num = (x, d = 0) => (Number.isFinite(x) ? x : d);

/**
 * @param {Record<string,{distM:number, dyM?:number}>} medidas distancia al objeto por id (horizontal) y diferencia de altura
 * @param {Set<string>|string[]} vistos ids ya descubiertos
 * @returns {string[]} ids nuevos descubiertos ahora
 */
export function detectarNuevos(medidas, vistos = []) {
  const ya = new Set(vistos);
  return DESCUBRIMIENTOS.filter((d) => {
    if (ya.has(d.id)) return false;
    const m = medidas?.[d.id]; if (!m || !Number.isFinite(m.distM)) return false;
    return Math.hypot(m.distM, num(m.dyM)) <= d.radioM;
  }).map((d) => d.id);
}

export function normalizarDescubrimientos(crudo) {
  const out = { vistos: {} };
  const v = crudo && typeof crudo === 'object' ? crudo.vistos : null;
  if (v && typeof v === 'object') for (const d of DESCUBRIMIENTOS) { const x = v[d.id]; if (x && typeof x === 'object') out.vistos[d.id] = { fecha: typeof x.fecha === 'string' ? x.fecha.slice(0, 40) : '' }; }
  return out;
}
export function cargarDescubrimientos(almacen) {
  try { return normalizarDescubrimientos(JSON.parse(almacen?.getItem(CLAVE_DESCUBRIMIENTOS) ?? 'null')); } catch { return { vistos: {} }; }
}
export function registrarDescubrimiento(almacen, id, ahoraMs = Date.now()) {
  const est = cargarDescubrimientos(almacen);
  if (!DESCUBRIMIENTOS.some((d) => d.id === id) || est.vistos[id]) return est;
  est.vistos[id] = { fecha: new Date(ahoraMs).toISOString() };
  try { almacen?.setItem(CLAVE_DESCUBRIMIENTOS, JSON.stringify(est)); } catch { /* sin almacenamiento */ }
  return est;
}
