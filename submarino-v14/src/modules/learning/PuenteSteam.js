// Puente STEAM: relaciona lo que el estudiante hace (ensamblar, probar, mirar resultados) con el concepto que
// lo explica y con el capítulo del libro donde profundizar. Lógica pura: sin DOM; las cifras vienen de las
// estadísticas reales del diseño, nunca de números escritos aquí.

export const CLAVE_CONCEPTOS = 'nautilus.conceptos';

const n = (x) => (Number.isFinite(x) ? x : null);
const f = (x, d = 0) => (n(x) === null ? '—' : x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }));

/** Cada concepto enlaza con capítulos de los libros (los títulos se comprueban en un test contra los JSON). */
export const CONCEPTOS = Object.freeze({
  presion: { id: 'presion', dim: 'M·S', titulo: 'Presión y profundidad', formula: 'P = P_atm + ρ·g·h',
    pregunta: '¿Cuántas atmósferas habrá a la profundidad de tu misión?', libro: { id: 'ciencia', pagina: 'Presión y profundidad' } },
  flotabilidad: { id: 'flotabilidad', dim: 'S·M', titulo: 'Flotabilidad y Arquímedes', formula: 'E = ρ·g·V',
    pregunta: 'Si añades 100 kg sin añadir volumen, ¿qué pasa con la flotabilidad neta?', libro: { id: 'ciencia', pagina: 'Flotabilidad y principio de Arquímedes' } },
  equilibrio: { id: 'equilibrio', dim: 'S·E', titulo: 'Equilibrio y estabilidad', formula: 'BG = CB − CG > 0',
    pregunta: '¿Qué le pasa al CG si subes una pieza pesada?', libro: { id: 'ciencia', pagina: 'Equilibrio y estabilidad' } },
  resistencia: { id: 'resistencia', dim: 'E·M', titulo: 'Resistencia y margen de seguridad', formula: 'FS = colapso / diseño',
    pregunta: '¿Qué factor de seguridad tiene tu diseño para la profundidad de la misión?', libro: { id: 'ciencia', pagina: 'Resistencia del casco y margen de seguridad' } },
  energia: { id: 'energia', dim: 'S·T·M', titulo: 'Movimiento, arrastre y energía', formula: 'F = ½·ρ·Cd·A·v²   ·   t = E / P',
    pregunta: 'Si reduces la velocidad a la mitad, ¿cuánta potencia necesitas?', libro: { id: 'ciencia', pagina: 'Movimiento, arrastre y energía' } },
  sonido: { id: 'sonido', dim: 'S·T', titulo: 'Sonido, luz y sensores', formula: 'd = v·t / 2',
    pregunta: 'Un eco tarda 0,2 s en volver: ¿a qué distancia está el objeto?', libro: { id: 'ciencia', pagina: 'Sonido, luz y sensores' } },
  datos: { id: 'datos', dim: 'M·T', titulo: 'Datos, gráficas y error', formula: 'error % = |medido − esperado| / esperado × 100',
    pregunta: '¿La forma de la gráfica coincide con lo que predijiste?', libro: { id: 'ciencia', pagina: 'Datos, gráficas y error' } },
  iteracion: { id: 'iteracion', dim: 'E·T', titulo: 'Ingeniería y diseño iterativo', formula: 'requisito → diseño → prueba → mejora',
    pregunta: '¿Qué UNA cosa cambiarías para mejorar el diseño?', libro: { id: 'ciencia', pagina: 'Ingeniería y diseño iterativo' } },
  arte: { id: 'arte', dim: 'A', titulo: 'Arte y comunicación científica', formula: 'claridad = contraste + etiquetas + unidades',
    pregunta: '¿Se entiende tu diseño y tu informe sin explicarlos?', libro: { id: 'ciencia', pagina: 'Arte y comunicación científica' } }
});

/** Conceptos que explican cada tipo de pieza (con enlace opcional a su capítulo del Libro 1). */
export const POR_TIPO = Object.freeze({
  casco: { conceptos: ['presion', 'resistencia'], libro1: 'Casco principal' },
  lastre: { conceptos: ['flotabilidad'], libro1: 'Tanque de lastre' },
  lastreFijo: { conceptos: ['equilibrio', 'flotabilidad'], libro1: 'Pesos de compensación' },
  flotabilidad: { conceptos: ['flotabilidad'], libro1: 'Flotabilidad fija (espuma sintáctica)' },
  bateria: { conceptos: ['energia', 'equilibrio'], libro1: 'Batería' },
  propulsion: { conceptos: ['energia'], libro1: 'Módulo de propulsión' },
  aletas: { conceptos: ['energia'], libro1: 'Aletas' },
  controles: { conceptos: ['energia'], libro1: 'Timón y navegación interior' },
  sonar: { conceptos: ['sonido'], libro1: 'Sonar' },
  focos: { conceptos: ['sonido'], libro1: 'Focos' },
  portillas: { conceptos: ['resistencia'], libro1: 'Portillas y ventanas de observación' },
  escotilla: { conceptos: ['presion', 'resistencia'], libro1: 'Escotilla hermética y accesos' },
  cabina: { conceptos: ['resistencia'], libro1: 'Cabina de control (domo)' },
  torre: { conceptos: ['equilibrio'], libro1: 'Torre de acceso' },
  periscopio: { conceptos: ['sonido'], libro1: 'Periscopio y mástiles optrónicos' },
  robot: { conceptos: ['iteracion'], libro1: 'Robótica submarina y dron ROV' }
});

export function conceptosDeTipo(tipo) { const e = POR_TIPO[tipo]; return e ? e.conceptos.map((id) => CONCEPTOS[id]) : []; }
export function enlaceLibro1(tipo) { const e = POR_TIPO[tipo]; return e?.libro1 ? { id: 'piezas', pagina: e.libro1 } : null; }

/**
 * Lectura del diseño con las estadísticas REALES del ensamblaje: qué significa cada número y si conviene revisarlo.
 * @returns {{concepto:string, estado:'ok'|'revisar'|'info', texto:string}[]}
 */
export function lecturaDelDiseno(st) {
  if (!st?.casco) return [];
  const out = [];
  const neto = n(st.flotabilidadNetaKg), vol = n(st.volumenEnvolventeM3), masa = n(st.masaSecaKg);
  if (neto !== null) {
    out.push({ concepto: 'flotabilidad', estado: neto >= 0 ? 'ok' : 'revisar',
      texto: `Tu diseño desplaza ${f(vol, 2)} m³ y pesa ${f(masa)} kg en seco: con el lastre vacío le sobran ${f(neto)} kg de flotabilidad. ${neto >= 0 ? 'Flotará en superficie y el lastre lo hundirá.' : 'Así se hundiría sin lastre: revisa pesos o añade flotabilidad.'}` });
  }
  const bg = n(st.bgM);
  if (bg !== null) out.push({ concepto: 'equilibrio', estado: bg > 0 ? 'ok' : 'revisar',
    texto: `BG = ${f(bg, 2)} m. ${bg > 0 ? 'El centro de flotación queda sobre el de gravedad: al inclinarse, el par recuperador lo endereza.' : 'El CG no está bajo el CB: tiende a volcar. Baja las piezas pesadas.'}` });
  const dis = n(st.profundidadDisenoM), col = n(st.profundidadColapsoM);
  if (dis > 0 && col > 0) {
    const fs = col / dis;
    out.push({ concepto: 'resistencia', estado: fs >= 1.25 ? 'ok' : 'revisar',
      texto: `Diseño ${f(dis)} m, colapso ${f(col)} m → factor de seguridad ${f(fs, 2)}${st.limitante ? ` (pieza limitante: ${st.limitante})` : ''}. ${fs >= 1.25 ? 'Hay margen.' : 'El margen es corto: elige un material o espesor mayor.'}` });
  }
  const aut = n(st.autonomiaCrucero?.horas);
  if (aut !== null) out.push({ concepto: 'energia', estado: 'info', texto: `Autonomía a velocidad de crucero ≈ ${f(aut, 1)} h (t = E / P). Ir más despacio alarga mucho más de lo que parece, porque la potencia crece con v³.` });
  return out;
}

export function normalizarConceptos(crudo) {
  const vistos = {}; const v = crudo && typeof crudo === 'object' ? crudo.vistos : null;
  if (v && typeof v === 'object') for (const id of Object.keys(CONCEPTOS)) if (v[id]) vistos[id] = { n: Math.min(999, Math.max(1, Math.trunc(Number(v[id].n)) || 1)) };
  return { vistos };
}
export function cargarConceptos(almacen) { try { return normalizarConceptos(JSON.parse(almacen?.getItem(CLAVE_CONCEPTOS) ?? 'null')); } catch { return { vistos: {} }; } }
/** Marca un concepto como explorado (una vez por apertura de capítulo o lectura consciente). */
export function registrarConcepto(almacen, id) {
  const e = cargarConceptos(almacen); if (!CONCEPTOS[id]) return e;
  e.vistos[id] = { n: (e.vistos[id]?.n ?? 0) + 1 };
  try { almacen?.setItem(CLAVE_CONCEPTOS, JSON.stringify(e)); } catch { /* sin almacenamiento */ }
  return e;
}
