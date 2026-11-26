// Guía de ensamblaje: progreso con lista de verificación y ficha contextual de componentes.
// Solo lee el ensamblaje y el catálogo (datos existentes); no valida ni modifica reglas.

/** Progreso: obligatorias instaladas / totales, lista de verificación y siguiente paso sugerido. */
export function progresoEnsamblaje(assembly) {
  const lista = assembly.slots.map((s) => ({ id: s.id, nombre: s.nombre, tipo: s.tipo, obligatorio: !!s.obligatorio, instalado: !!assembly.piezas[s.id] }));
  const oblig = lista.filter((x) => x.obligatorio), opc = lista.filter((x) => !x.obligatorio);
  const listas = oblig.filter((x) => x.instalado).length;
  return {
    lista, obligatoriasTotal: oblig.length, obligatoriasListas: listas,
    opcionalesTotal: opc.length, opcionalesInstaladas: opc.filter((x) => x.instalado).length,
    porcentaje: oblig.length ? Math.round((listas / oblig.length) * 100) : 100,
    completo: listas === oblig.length,
    siguiente: oblig.find((x) => !x.instalado) ?? null
  };
}

const FUNCION = {
  casco: 'Contiene la cabina y soporta la presión del agua. Define el volumen y gran parte de la masa del submarino.',
  propulsion: 'Genera el empuje que mueve el submarino hacia delante o atrás.',
  lastre: 'Admite o expulsa agua para cambiar la masa y controlar la profundidad.',
  cabina: 'Espacio del piloto, con visibilidad hacia el exterior.',
  aletas: 'Superficies que, con el avance, permiten girar y estabilizar el rumbo.',
  torre: 'Estructura superior para acceso y equipos.',
  bateria: 'Almacena la energía que usan motores, bombas y equipos.',
  lastreFijo: 'Peso fijo que ayuda a equilibrar; algunos pueden soltarse en una emergencia.',
  flotabilidad: 'Material liviano que aporta empuje hacia arriba sin consumir energía.',
  focos: 'Iluminan el fondo donde no llega la luz del sol.',
  sonar: 'Detecta el fondo y objetos cercanos mediante ecos de sonido.',
  controles: 'Mandos y navegación del piloto.',
  periscopio: 'Observación desde la superficie o cerca de ella.',
  portillas: 'Ventanas de observación del casco.',
  escotilla: 'Acceso de entrada y salida.',
  robot: 'Herramienta o vehículo auxiliar de exploración.'
};
const EFECTO = {
  casco: 'Su volumen desplazado produce el empuje hacia arriba (flotabilidad); su masa y material influyen en el peso y en la profundidad que resiste.',
  lastre: 'Llenarlo aumenta el peso y hace descender; vaciarlo hace ascender. Es la forma de lograr flotabilidad neutra.',
  flotabilidad: 'Suma volumen con poca masa: sube la flotabilidad y puede compensar equipos pesados.',
  lastreFijo: 'Suma peso: reduce la flotabilidad y puede bajar el centro de masa, lo que mejora la estabilidad.',
  bateria: 'Es masa importante y determina cuánto tiempo se puede operar.',
  propulsion: 'Más empuje permite más velocidad, pero consume más energía y añade arrastre.',
  aletas: 'Su área determina la eficacia del giro; requieren avance para actuar.'
};

const num = (v) => (Number.isFinite(v) ? v : null);
const CAMPOS = [
  ['masaKg', 'Masa', 'kg'], ['volumenM3', 'Volumen', 'm³'], ['empujeMaxN', 'Empuje máximo', 'N'], ['potenciaNominalW', 'Potencia nominal', 'W'],
  ['bombaM3s', 'Caudal de la bomba', 'm³/s'], ['capacidadWh', 'Capacidad', 'Wh'], ['consumoW', 'Consumo', 'W'], ['consumoBombaW', 'Consumo de la bomba', 'W'],
  ['areaAletasM2', 'Área de aletas', 'm²'], ['alcanceM', 'Alcance', 'm'], ['alcanceLuzM', 'Alcance de la luz', 'm'], ['profundidadDisenoM', 'Profundidad de diseño', 'm']
];

/**
 * Ficha de un componente con los datos que realmente existen en el catálogo.
 * No inventa valores: los campos ausentes se omiten.
 */
export function fichaComponente(part, material = null) {
  if (!part) return null;
  const datos = [];
  const fisica = part.propiedadesFisicas ?? {};
  const masa = num(part.masaKg) ?? num(fisica.masaSecaKg);
  for (const [k, etiqueta, unidad] of CAMPOS) {
    let v = num(part[k]);
    if (k === 'masaKg') v = masa;
    if (k === 'volumenM3' && v == null) v = num(fisica.volumenDesplazadoM3);
    if (v != null) datos.push({ clave: k, etiqueta: k === 'volumenM3' && part.tipo === 'casco' ? 'Volumen desplazado' : etiqueta, valor: v, unidad });
  }
  if (part.tipo === 'casco' && num(part.radioM) != null && num(part.largoM) != null) datos.push({ clave: 'dimensiones', etiqueta: 'Dimensiones', valor: `radio ${part.radioM} m × largo ${part.largoM} m`, unidad: '' });
  const nota = part.tipo === 'casco' && masa != null ? 'La masa del casco es una estimación con el material por defecto; cambia al elegir otro material.' : null;
  return {
    id: part.id, nombre: part.nombre, tipo: part.tipo,
    funcion: FUNCION[part.tipo] ?? null, efecto: EFECTO[part.tipo] ?? null,
    material: material?.nombre ?? material?.id ?? null, datos, nota
  };
}

/** Cómo corregir un rechazo de `Assembly.place` (el mensaje original no cambia; esto lo complementa). */
export function sugerenciaError(error) {
  const e = String(error ?? '');
  if (/Límite alcanzado/.test(e)) return 'Quita o sustituye una pieza de esa categoría para poder colocar otra.';
  if (/no es de tipo/.test(e)) return 'Elige un punto de montaje de la categoría correcta para esa pieza.';
  if (/Material no permitido/.test(e)) return 'Elige uno de los materiales permitidos que aparecen en la lista de la pieza.';
  if (/Punto de montaje desconocido/.test(e)) return 'Suelta la pieza sobre un punto de montaje de la lista.';
  if (/Pieza desconocida/.test(e)) return 'Elige la pieza desde el catálogo.';
  return '';
}
