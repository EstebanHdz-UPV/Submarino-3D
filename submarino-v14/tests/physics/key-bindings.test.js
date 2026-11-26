import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACCIONES, RESERVADAS, CLAVE_TECLAS, porDefecto, validarAsignacion, normalizarTeclas, cargarTeclas, guardarTeclas, traducir, nombreTecla } from '../../src/modules/controls/KeyBindings.js';
import { ControlsModule } from '../../src/modules/controls/ControlsModule.js';

const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');
const almacen = (ini = {}) => { const m = { ...ini }; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, m }; };
const ev = (code, extra = {}) => ({ code, target: { tagName: 'DIV' }, repeat: false, preventDefault() {}, ...extra });

test('por defecto conserva W A S D Z C E Q', () => {
  assert.deepEqual(Object.values(porDefecto()), ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyZ', 'KeyC', 'KeyE', 'KeyQ']);
});

test('validación: solo letras/números, sin reservadas ni duplicadas', () => {
  const m = porDefecto();
  assert.ok(validarAsignacion(m, 'acelerar', 'KeyJ').ok);
  assert.ok(validarAsignacion(m, 'acelerar', 'Digit4').ok);
  assert.equal(validarAsignacion(m, 'acelerar', 'Enter').ok, false);
  for (const r of RESERVADAS) assert.equal(validarAsignacion(m, 'acelerar', r).ok, false, r);
  const dup = validarAsignacion(m, 'acelerar', 'KeyS');
  assert.equal(dup.ok, false); assert.match(dup.motivo, /Frenar/);
  assert.ok(validarAsignacion(m, 'acelerar', 'KeyW').ok, 'conservar la propia tecla es válido');
  assert.equal(validarAsignacion(m, 'inexistente', 'KeyJ').ok, false);
});

test('traducir: tecla nueva actúa como la original y la original queda libre', () => {
  const m = { ...porDefecto(), acelerar: 'KeyJ' };
  assert.equal(traducir(m, 'KeyJ'), 'KeyW');
  assert.equal(traducir(m, 'KeyW'), null);
  assert.equal(traducir(m, 'ArrowUp'), 'ArrowUp');
  assert.equal(traducir(m, 'KeyV'), 'KeyV');
  assert.equal(traducir(porDefecto(), 'KeyW'), 'KeyW');
});

test('intercambiar dos teclas es coherente', () => {
  const m = { ...porDefecto(), acelerar: 'KeyJ', frenar: 'KeyW' };
  assert.equal(traducir(m, 'KeyW'), 'KeyS'); assert.equal(traducir(m, 'KeyJ'), 'KeyW');
});

test('normalizar descarta valores inválidos o repetidos', () => {
  const n = normalizarTeclas({ acelerar: 'KeyJ', frenar: 'KeyJ', timonIzq: 'KeyV', timonDer: 7, otra: 'KeyP' });
  assert.equal(n.acelerar, 'KeyJ'); assert.equal(n.frenar, 'KeyS'); assert.equal(n.timonIzq, 'KeyA'); assert.equal(n.timonDer, 'KeyD');
  assert.ok(!('otra' in n));
  assert.deepEqual(normalizarTeclas(null), porDefecto());
});

test('persistencia en nautilus.teclas sin tocar otras preferencias', () => {
  const a = almacen({ 'nautilus.piloto': '{"sensibilidad":1.2}', 'nautilus.hud': '{}' });
  assert.ok(guardarTeclas(a, { ...porDefecto(), acelerar: 'KeyJ' }));
  assert.equal(cargarTeclas(a).acelerar, 'KeyJ');
  assert.equal(a.m['nautilus.piloto'], '{"sensibilidad":1.2}'); assert.equal(a.m['nautilus.hud'], '{}');
  assert.ok(CLAVE_TECLAS in a.m);
  assert.deepEqual(cargarTeclas(almacen({ [CLAVE_TECLAS]: 'xx' })), porDefecto());
  assert.equal(guardarTeclas({ setItem() { throw new Error('x'); } }, {}), false);
  assert.equal(nombreTecla('KeyJ'), 'J'); assert.equal(nombreTecla('Digit4'), '4');
});

test('ControlsModule: la tecla personalizada pilota y la original queda inactiva', () => {
  const c = new ControlsModule({ emit() {} });
  c.setTeclas({ ...porDefecto(), acelerar: 'KeyJ' });
  c._down(ev('KeyW')); assert.ok(!c.keys.has('KeyW'));
  c._down(ev('KeyJ')); assert.ok(c.read(1 / 60).throttle > 0);
  assert.deepEqual(c.estado().teclas, ['W']);
  c._up(ev('KeyJ')); assert.ok(!c.keys.has('KeyW'));
});

test('ControlsModule: flechas y teclas de sistema no cambian', () => {
  const emitidos = [];
  const c = new ControlsModule({ emit: (n) => emitidos.push(n) });
  c.setTeclas({ ...porDefecto(), timonIzq: 'KeyJ' });
  c._down(ev('ArrowLeft')); assert.equal(c.read(1 / 60).rudder, -1);
  c._down(ev('KeyV')); assert.deepEqual(emitidos, ['camara-siguiente']);
});

test('main.js ofrece el editor de teclas con restablecer y aviso de conflicto', () => {
  assert.match(main, /ajustes-teclas/); assert.match(main, /teclas-restablecer/);
  assert.match(main, /validarAsignacion\(teclas/); assert.match(main, /controls\.setTeclas\(/);
  assert.equal(ACCIONES.length, 8);
});
