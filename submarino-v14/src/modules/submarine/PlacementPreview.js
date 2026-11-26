// Vista previa de colocación: traduce el resultado de las reglas de ubicación (Ubicacion.js / Placement.js)
// en un estado visual y un texto. Lógica pura: NO contiene reglas propias, solo las resume.

export const ESTADOS_COLOCACION = {
  ok: { id: 'ok', etiqueta: 'Válida', color: { r: 0.2, g: 0.85, b: 0.45 } },
  aviso: { id: 'aviso', etiqueta: 'Con aviso', color: { r: 1, g: 0.72, b: 0.12 } },
  error: { id: 'error', etiqueta: 'No funcionará', color: { r: 1, g: 0.35, b: 0.3 } },
  neutro: { id: 'neutro', etiqueta: '', color: { r: 0.6, g: 0.75, b: 0.9 } }
};

/**
 * @param {object} p
 * @param {object} p.part pieza del catálogo
 * @param {null|{sinHueco:true}|{posRel:object,posM:object}} p.calc resultado de posRelDesdePuntero / resolución de posición
 * @param {null|{mensaje:string,factor:number}} p.ubicacion resultado de revisarUbicacion
 * @param {boolean} [p.hayCasco=true]
 * @returns {{estado:string, texto:string, mostrar:boolean}} `mostrar`: si hay una posición válida donde dibujar la silueta
 */
export function evaluarColocacion({ part, calc, ubicacion, hayCasco = true }) {
  if (!part) return { estado: 'neutro', texto: '', mostrar: false };
  if (part.tipo === 'casco') return { estado: 'neutro', texto: 'El casco no se coloca sobre otras piezas: elige su material en el panel.', mostrar: false };
  if (!hayCasco) return { estado: 'neutro', texto: 'Coloca primero un casco para ver dónde quedaría la pieza.', mostrar: false };
  if (!calc) return { estado: 'neutro', texto: 'Mueve la pieza sobre el submarino para ver dónde quedaría.', mostrar: false };
  if (calc.sinHueco) return { estado: 'error', texto: 'No hay espacio libre ahí: las piezas no pueden atravesarse. Prueba otra zona.', mostrar: false };
  if (!ubicacion) return { estado: 'ok', texto: `✔ ${part.nombre}: ubicación válida. Suelta para instalarla.`, mostrar: true };
  if (ubicacion.factor === 0) return { estado: 'error', texto: `✖ ${ubicacion.mensaje} Se puede colocar, pero no funcionará ahí.`, mostrar: true };
  const pct = ubicacion.factor < 1 ? ` Funcionaría al ${Math.round(ubicacion.factor * 100)} %.` : '';
  return { estado: 'aviso', texto: `⚠ ${ubicacion.mensaje}${pct}`, mostrar: true };
}
