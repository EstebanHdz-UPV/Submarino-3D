import test from 'node:test';
import assert from 'node:assert/strict';
import { FASES, CLAVE_BITACORA, MAX_ENTRADAS, MAX_NOTA, entradaDesdeEvento, entradaNota, normalizarEntrada, cargarBitacora, agregarEntrada, borrarBitacora, filtrarEntradas, agruparPorDia, estadoTexto } from '../../src/modules/trials/BitacoraAprendizaje.js';

const almacen = (ini = {}) => { const m = { ...ini }; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };
const T = Date.UTC(2026, 10, 20, 18, 0, 0);

test('solo los hitos se registran: los cálculos intermedios no', () => {
  assert.equal(entradaDesdeEvento('matematicas_intento', { fase: 'M', presionPa: 1000, valido: true, exito: true }, T), null);
  assert.equal(entradaDesdeEvento('ciencia_intento', { fase: 'S', exito: false }, T), null);
  assert.equal(entradaDesdeEvento('programa_ejecutado', { fase: 'T', exito: true }, T), null);
  assert.equal(entradaDesdeEvento('evento-desconocido', { completado: true }, T), null);
  assert.equal(entradaDesdeEvento('matematicas_intento', null, T), null);
});

test('actividades completadas llevan resultado con unidades', () => {
  const m = entradaDesdeEvento('matematicas_intento', { completado: true, rho: 1025, g: 9.81, h: 50, presionPa: 502762.5 }, T);
  assert.equal(m.fase, 'M'); assert.match(m.resultado, /Pa/); assert.match(m.resultado, /kg\/m³/); assert.match(m.resultado, /m\/s²/); assert.equal(m.exito, true);
  const c = entradaDesdeEvento('ciencia_intento', { completado: true, masaKg: 500, volumenM3: 0.5, diferenciaN: 12.3 }, T);
  assert.equal(c.tipo, 'experimento'); assert.match(c.resultado, /N/);
  const p = entradaDesdeEvento('programa_ejecutado', { completado: true, objetivoM: 20, profundidadInicialM: 5 }, T); assert.equal(p.fase, 'T');
  assert.equal(entradaDesdeEvento('biomimetica_completada', { completado: true, biomimetica: 'Calamar' }, T).fase, 'A');
});

test('cuestionarios, pruebas y expediciones', () => {
  const q = entradaDesdeEvento('ciencia_intento', { moduloId: 'S1', area: 'S', titulo: 'Densidad', puntos: 3, total: 5, porcentaje: 60, exito: false }, T);
  assert.equal(q.tipo, 'cuestionario'); assert.equal(q.fase, 'S'); assert.equal(q.resultado, '3 de 5 (60 %)'); assert.equal(q.exito, false);
  const pr = entradaDesdeEvento('prueba-finalizada', { escenario: 'inmersion', aprobado: true, profundidadMaxM: 80 }, T); assert.equal(pr.fase, 'E'); assert.match(pr.resultado, /aprobada/); assert.equal(pr.exito, true);
  assert.equal(entradaDesdeEvento('prueba-finalizada', { aprobado: false }, T).exito, false);
  const ex = entradaDesdeEvento('expedicion', { profundidadMaxM: 40, duracionS: 300, distanciaM: 800, eventos: { colapso: 0, impacto: 2 } }, T);
  assert.equal(ex.fase, 'X'); assert.match(ex.resultado, /con incidentes/); assert.equal(ex.exito, null);
});

test('las notas se limpian, se recortan y las vacías se ignoran', () => {
  assert.equal(entradaNota('   \n\t '), null); assert.equal(entradaNota(undefined), null);
  const nota = entradaNota('Hola\u0000   mundo\n\n' + 'x'.repeat(500), T); assert.equal(nota.resultado.length, MAX_NOTA); assert.ok(nota.resultado.startsWith('Hola mundo'));
});

test('guardar evita duplicados seguidos, recarga sin duplicar y limita el tamaño', () => {
  const a = almacen(); const e = entradaDesdeEvento('prueba-finalizada', { aprobado: true, profundidadMaxM: 10 }, T);
  assert.equal(agregarEntrada(a, e).length, 1); assert.equal(agregarEntrada(a, { ...e, t: new Date(T + 1000).toISOString() }), null);
  assert.equal(agregarEntrada(a, { ...e, t: new Date(T + 10000).toISOString() }).length, 2);
  assert.equal(cargarBitacora(a).length, 2); // «recargar» = volver a leer: no se agrega nada
  const b = almacen(); for (let i = 0; i < MAX_ENTRADAS + 7; i++) agregarEntrada(b, entradaNota(`nota ${i}`, T + i * 10000));
  const l = cargarBitacora(b); assert.equal(l.length, MAX_ENTRADAS); assert.equal(l.at(-1).resultado, `nota ${MAX_ENTRADAS + 6}`);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
});

test('datos corruptos o sin almacenamiento no rompen', () => {
  assert.deepEqual(cargarBitacora(almacen({ [CLAVE_BITACORA]: '{x' })), []); assert.deepEqual(cargarBitacora(almacen({ [CLAVE_BITACORA]: '{}' })), []); assert.deepEqual(cargarBitacora(null), []);
  assert.deepEqual(cargarBitacora(almacen({ [CLAVE_BITACORA]: JSON.stringify([null, { id: 'a', t: 'no-fecha', fase: 'M' }, { id: 'b', t: new Date(T).toISOString(), fase: 'Z' }, { id: 'c', t: new Date(T).toISOString(), fase: 'M', exito: 'si' }]) })).map((x) => [x.id, x.exito]), [['c', null]]);
  assert.equal(agregarEntrada({ getItem: () => null, setItem() { throw new Error('lleno'); } }, entradaNota('hola', T)), null);
  assert.equal(normalizarEntrada({}), null);
});

test('filtros por fase y fecha, agrupación por día y texto de estado', () => {
  const a = almacen(); const dia = (d, h = 12) => new Date(2026, 10, d, h).getTime();
  agregarEntrada(a, entradaDesdeEvento('prueba-finalizada', { aprobado: true }, dia(18)));
  agregarEntrada(a, entradaDesdeEvento('ciencia_intento', { completado: true, masaKg: 1, volumenM3: 1, diferenciaN: 0 }, dia(20, 9)));
  agregarEntrada(a, entradaNota('mi nota', dia(20, 15)));
  const todo = cargarBitacora(a);
  assert.equal(filtrarEntradas(todo, { fase: 'S' }).length, 1); assert.equal(filtrarEntradas(todo, { desde: '2026-11-19' }).length, 2); assert.equal(filtrarEntradas(todo, { hasta: '2026-11-18' }).length, 1);
  assert.equal(filtrarEntradas(todo, { desde: '2026-11-20', hasta: '2026-11-20', fase: 'X' })[0].resultado, 'mi nota');
  const g = agruparPorDia(filtrarEntradas(todo)); assert.deepEqual(g.map((x) => x.dia), ['2026-11-20', '2026-11-18']); assert.equal(g[0].entradas[0].resultado, 'mi nota');
  assert.deepEqual([true, false, null].map(estadoTexto), ['✔ Logrado', '✖ Por mejorar', '• Registro']);
  assert.ok(borrarBitacora(a)); assert.equal(cargarBitacora(a).length, 0); assert.ok(Object.keys(FASES).includes('X'));
});

test('si faltan datos no aparece «null» ni «undefined» en el resultado', () => {
  for (const [ev, d] of [['matematicas_intento', { completado: true }], ['ciencia_intento', { completado: true }], ['programa_ejecutado', { completado: true }], ['prueba-finalizada', {}], ['expedicion', {}]]) {
    const e = entradaDesdeEvento(ev, d, T); assert.ok(e, ev); assert.doesNotMatch(e.resultado + e.titulo, /null|undefined|NaN/, ev);
  }
});

test('integración: eventos de aprendizaje, navegación, pantalla y modo espejo', async () => {
  const { readFile } = await import('node:fs/promises');
  const rd = (p) => readFile(new URL(p, import.meta.url), 'utf8');
  const [main, pant, trials, res, i18n, iconos] = await Promise.all(['../../src/main.js', '../../src/modules/ui/screens/BitacoraScreen.js', '../../src/modules/ui/screens/TrialsScreen.js', '../../src/modules/ui/screens/ResultsScreen.js', '../../data/i18n/es.json', '../../src/modules/ui/NavIcons.js'].map(rd));
  assert.match(main, /app\.registrarBitacora\(evento, detail\)/); assert.match(main, /\['bitacora', 'Bitácora'\]/); assert.match(main, /bitacora: BitacoraScreen\(app\)/);
  assert.match(main, /registrarBitacora\(evento, detalle\) \{\s*if \(app\.soloLectura\) return null;/); assert.match(main, /app\.registrarBitacora\('expedicion'/);
  assert.match(trials, /registrarBitacora\?\.\('prueba-finalizada'/); assert.match(JSON.parse(i18n)['nav.bitacora'], /Bitácora/); assert.match(iconos, /bitacora:/);
  assert.match(pant, /Pulsa de nuevo para confirmar/); assert.match(pant, /no son mediciones reales/);
  // append nativo no aplana arreglos ni ignora null: las tarjetas nuevas deben filtrar antes
  for (const src of [pant, res]) assert.match(src, /\.flat\(Infinity\)\.filter\(Boolean\)\)/);
});
