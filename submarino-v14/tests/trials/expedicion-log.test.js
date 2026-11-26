import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ResumenExpedicion, CLAVE_EXPEDICIONES, MAX_EXPEDICIONES, cargarExpediciones, guardarExpedicion, borrarExpediciones, estadisticasExpediciones, describirEventos, normalizarRegistro } from '../../src/modules/trials/ExpedicionLog.js';

const almacen = (ini = {}) => { const m = { ...ini }; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };
const exp = (inicio, extra = {}) => { const r = new ResumenExpedicion(inicio); r.registrar({ t: 60, depthM: 42.34, speedMs: 1.5, energyWh: 9000 }, 200); r.registrar({ t: 120, depthM: 30, speedMs: 0.5, energyWh: 8500 }, 410.4); Object.assign(r, extra); return r; };

test('el resumen acumula máximos, duración, distancia y energía usada', () => {
  const f = exp(1000).finalizar();
  assert.equal(f.id, 'exp-1000'); assert.equal(f.profundidadMaxM, 42.3); assert.equal(f.duracionS, 120); assert.equal(f.distanciaM, 410);
  assert.equal(f.energiaUsadaWh, 500); assert.equal(f.velocidadMaxNudos, 2.9); assert.equal(f.interrumpida, false);
});

test('valores no finitos se ignoran y no hay datos personales en el registro', () => {
  const r = new ResumenExpedicion(5); r.registrar({ t: NaN, depthM: undefined, speedMs: Infinity, energyWh: NaN }, NaN); r.registrar(null);
  const f = r.finalizar(); assert.equal(f.profundidadMaxM, 0); assert.equal(f.energiaUsadaWh, 0);
  assert.deepEqual(Object.keys(f).sort(), ['distanciaM', 'duracionS', 'energiaUsadaWh', 'eventos', 'id', 'inicio', 'interrumpida', 'profundidadMaxM', 'usoAsistente', 'velocidadMaxNudos']);
});

test('guardar no duplica por id y ahora reemplaza el cierre interrumpido', () => {
  const a = almacen();
  guardarExpedicion(a, exp(1).finalizar({ interrumpida: true }));
  const lista = guardarExpedicion(a, exp(1).finalizar());
  assert.equal(lista.length, 1); assert.equal(lista[0].interrumpida, false);
  assert.equal(cargarExpediciones(a).length, 1);
});

test('las salidas de menos de 10 s no se guardan', () => {
  const r = new ResumenExpedicion(9); r.registrar({ t: 4, depthM: 1 }); assert.equal(guardarExpedicion(almacen(), r.finalizar()), null);
});

test('el historial queda limitado a las últimas expediciones', () => {
  const a = almacen(); for (let i = 0; i < MAX_EXPEDICIONES + 5; i++) guardarExpedicion(a, exp(i + 1).finalizar());
  const l = cargarExpediciones(a); assert.equal(l.length, MAX_EXPEDICIONES); assert.equal(l.at(-1).id, `exp-${MAX_EXPEDICIONES + 5}`);
});

test('datos corruptos devuelven lista vacía y los registros inválidos se descartan', () => {
  assert.deepEqual(cargarExpediciones(almacen({ [CLAVE_EXPEDICIONES]: '{xx' })), []);
  assert.deepEqual(cargarExpediciones(almacen({ [CLAVE_EXPEDICIONES]: '{"a":1}' })), []);
  assert.deepEqual(cargarExpediciones(almacen({ [CLAVE_EXPEDICIONES]: JSON.stringify([null, 5, { id: 'ok', duracionS: -4 }]) })).map((e) => [e.id, e.duracionS]), [['ok', 0]]);
  assert.equal(normalizarRegistro({}), null); assert.deepEqual(cargarExpediciones(null), []);
  assert.equal(guardarExpedicion({ getItem: () => null, setItem() { throw new Error('lleno'); } }, exp(1).finalizar()), null);
});

test('estadísticas, descripción de incidentes y borrado sin tocar otras preferencias', () => {
  const a = almacen({ 'nautilus.piloto': '{}', 'nautilus.hud': '{}' });
  const r1 = exp(1); r1.evento('colapso'); r1.evento('impacto'); r1.evento('impacto'); r1.evento('no-existe');
  guardarExpedicion(a, r1.finalizar()); guardarExpedicion(a, exp(2).finalizar());
  const st = estadisticasExpediciones(cargarExpediciones(a));
  assert.equal(st.total, 2); assert.equal(st.profundidadMaxM, 42.3); assert.equal(st.conIncidentes, 1); assert.equal(st.distanciaTotalM, 820);
  assert.equal(describirEventos(cargarExpediciones(a)[0].eventos), 'colapso, impacto(s) ×2'); assert.equal(describirEventos({}), 'sin incidentes');
  assert.ok(borrarExpediciones(a)); assert.equal(cargarExpediciones(a).length, 0); assert.equal(a.m['nautilus.piloto'], '{}'); assert.equal(a.m['nautilus.hud'], '{}');
});

test('la inundación se cuenta una vez por episodio', () => {
  const r = new ResumenExpedicion(7); for (const f of [0, 5, 6, 0, 8]) r.registrar({ t: 1, floodKg: f });
  assert.equal(r.eventos.inundacion, 2);
});

test('main.js y Resultados integran el historial de forma segura', async () => {
  const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');
  const res = await readFile(new URL('../../src/modules/ui/screens/ResultsScreen.js', import.meta.url), 'utf8');
  assert.match(main, /resumen: new ResumenExpedicion\(\)/); assert.match(main, /m\.resumen\?\.registrar\(snap/);
  assert.match(main, /detenerManual\(\) \{ if \(!app\.manual\) return; app\.guardarExpedicionActual\(\)/);
  assert.match(main, /addEventListener\('pagehide'/); assert.match(main, /app\.soloLectura\) return;/);
  assert.match(main, /golpeT = m\.phys\.t; m\.resumen\?\.evento\('impacto'\)/);
  assert.match(res, /id: 'historial-expediciones'/); assert.match(res, /id: 'borrar-expediciones'/); assert.match(res, /Pulsa de nuevo para confirmar/);
  assert.equal((res.match(/tarjetaExpediciones\(app\)/g) || []).length, 3, 'definición + uso con y sin resultado de prueba');
});
