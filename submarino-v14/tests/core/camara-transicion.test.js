import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suavizado, duracionTransicion, DURACION_TRANSICION_S, mezclarVector, mezclarDireccion, direccion, normalizar, difAngulo, esfericos, mezclarEsfericos, Transicion } from '../../src/modules/scene/CameraTransition.js';

const cerca = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('suavizado: extremos exactos, monótono y acotado', () => {
  cerca(suavizado(0), 0); cerca(suavizado(1), 1); cerca(suavizado(0.5), 0.5);
  assert.equal(suavizado(-3), 0); assert.equal(suavizado(9), 1); assert.equal(suavizado(NaN), 0);
  let prev = -1; for (let i = 0; i <= 20; i++) { const v = suavizado(i / 20); assert.ok(v >= prev); prev = v; }
});

test('la duración es breve y con «reducir movimiento» el cambio es inmediato', () => {
  assert.ok(DURACION_TRANSICION_S > 0 && DURACION_TRANSICION_S <= 0.5);
  assert.equal(duracionTransicion(true), 0);
  assert.equal(duracionTransicion(false), DURACION_TRANSICION_S);
});

test('transición: arranca, avanza hasta 1 y se desactiva; dur 0 no arranca', () => {
  const t = new Transicion();
  assert.equal(t.avanzar(0.1), null);
  assert.equal(t.iniciar(0), false); assert.equal(t.activa, false);
  assert.equal(t.iniciar(0.4), true);
  const e1 = t.avanzar(0.1); assert.ok(e1 > 0 && e1 < 1 && t.activa);
  const e2 = t.avanzar(0.1); assert.ok(e2 > e1);
  const e3 = t.avanzar(5); assert.equal(e3, 1); assert.equal(t.activa, false);
  assert.equal(t.avanzar(0.1), null);
});

test('un dt enorme (equipo lento) completa la transición en un solo fotograma sin pasarse de 1', () => {
  const t = new Transicion(); t.iniciar(0.35);
  assert.equal(t.avanzar(3), 1); assert.equal(t.activa, false);
});

test('cancelar detiene la transición y dt negativo no la retrocede', () => {
  const t = new Transicion(); t.iniciar(0.4); t.avanzar(0.1); const antes = t.t; t.avanzar(-1); assert.equal(t.t, antes);
  t.cancelar(); assert.equal(t.activa, false); assert.equal(t.avanzar(0.1), null);
});

test('mezclarVector y normalizar', () => {
  assert.deepEqual(mezclarVector({ x: 0, y: 0, z: 0 }, { x: 10, y: 20, z: 30 }, 0.5), { x: 5, y: 10, z: 15 });
  const n = normalizar({ x: 3, y: 0, z: 4 }); cerca(Math.hypot(n.x, n.y, n.z), 1);
  assert.deepEqual(normalizar({ x: 0, y: 0, z: 0 }), { x: 0, y: 0, z: 0 });
});

test('esfericos reproduce la posición con la convención de ArcRotateCamera', () => {
  const target = { x: 1, y: 2, z: 3 }, pos = { x: 4, y: 6, z: 0 };
  const { alpha, beta, radius } = esfericos(pos, target);
  cerca(target.x + radius * Math.cos(alpha) * Math.sin(beta), pos.x);
  cerca(target.y + radius * Math.cos(beta), pos.y);
  cerca(target.z + radius * Math.sin(alpha) * Math.sin(beta), pos.z);
});

test('mezclarEsfericos toma el camino angular corto (cruce de ±π)', () => {
  const a = { alpha: Math.PI - 0.1, beta: 1, radius: 5 }, b = { alpha: -Math.PI + 0.1, beta: 1, radius: 5 };
  const m = mezclarEsfericos(a, b, 0.5);
  cerca(Math.abs(difAngulo(m.alpha, Math.PI)), 0, 1e-9); // queda en ±π, no en 0
  cerca(difAngulo(a.alpha, b.alpha), 0.2);
});

test('la mezcla es continua: ningún paso de 1/60 s se mueve más que una fracción de la distancia total', () => {
  const desde = { x: 0, y: 5, z: 0 }, hasta = { x: 12, y: -3, z: 7 };
  const t = new Transicion(); t.iniciar(DURACION_TRANSICION_S);
  const total = Math.hypot(hasta.x - desde.x, hasta.y - desde.y, hasta.z - desde.z);
  let prev = desde, maxPaso = 0, e;
  while ((e = t.avanzar(1 / 60)) !== null) { const p = mezclarVector(desde, hasta, e); maxPaso = Math.max(maxPaso, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)); prev = p; }
  assert.ok(maxPaso < total * 0.2, `paso máximo ${maxPaso} vs total ${total}`);
  cerca(prev.x, hasta.x); cerca(prev.y, hasta.y); cerca(prev.z, hasta.z);
});

test('cableado: V y el selector usan la transición, tocar la escena la cancela y no se persiste nada', () => {
  const cm = readFileSync(new URL('../../src/modules/scene/CameraModule.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  assert.match(cm, /siguiente\(\) \{[\s\S]*?this\.cambiarConTransicion\(n\)/);
  assert.match(cm, /setModo\(modo\) \{\s*const \{ sm \} = this;\s*this\.cancelarTransicion\(\)/);
  assert.match(cm, /this\._mezclar\(dt, adelante\)/);
  assert.match(main, /cam\.cambiarConTransicion\(m\)/);
  assert.match(main, /\['pointerdown', 'wheel'\][\s\S]{0,120}cam\.cancelarTransicion\(\)/);
  assert.match(main, /id = 'ajustes-camara'/);
  assert.doesNotMatch(cm, /localStorage/);
});

test('mezclarDireccion: unitaria, sin saltos grandes y robusta ante direcciones opuestas', () => {
  const a = { x: 1, y: 0, z: 0 }, b = { x: 0, y: 0, z: 1 };
  let prev = a, max = 0;
  for (let i = 1; i <= 20; i++) { const m = mezclarDireccion(a, b, i / 20); cerca(Math.hypot(m.x, m.y, m.z), 1, 1e-9); max = Math.max(max, Math.acos(Math.min(1, prev.x * m.x + prev.y * m.y + prev.z * m.z))); prev = m; }
  assert.ok(max < 0.25, `giro máximo por paso ${max} rad`);
  const opuesta = mezclarDireccion({ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, 0.5);
  assert.deepEqual(opuesta, { x: -1, y: 0, z: 0 });
  assert.deepEqual(direccion({ x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 }), { x: 0, y: 0, z: 1 });
});
