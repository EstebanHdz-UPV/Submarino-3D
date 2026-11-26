import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.document ??= { hidden: false, addEventListener() {} };
const { Loop } = await import('../../src/core/Loop.js');
const { ControlsModule } = await import('../../src/modules/controls/ControlsModule.js');
const { RESERVADAS } = await import('../../src/modules/controls/KeyBindings.js');
const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');

const nuevo = () => { const c = { steps: 0, updates: 0 }; c.loop = new Loop({ step: () => c.steps++, update: () => c.updates++, fixedStep: 0.1 }); return c; };

test('en pausa no avanza la simulación pero se sigue dibujando', () => {
  const c = nuevo();
  c.loop.tick(0.1); assert.equal(c.steps, 1);
  c.loop.setPausa(true);
  for (let i = 0; i < 20; i++) c.loop.tick(0.1);
  assert.equal(c.steps, 1, 'sin pasos de física'); assert.equal(c.updates, 21, 'la escena sigue actualizándose');
});

test('al reanudar no se recupera el tiempo pausado', () => {
  const c = nuevo();
  c.loop.setPausa(true); c.loop.tick(0.09); c.loop.setPausa(false);
  c.loop.tick(0.05); assert.equal(c.steps, 0);
  c.loop.tick(0.05); assert.equal(c.steps, 1);
});

test('alternar notifica solo cuando el estado cambia', () => {
  const c = nuevo(); const ev = []; c.loop.alCambiarPausa = (v) => ev.push(v);
  c.loop.setPausa(true); c.loop.setPausa(true); assert.equal(c.loop.alternarPausa(), false); c.loop.setPausa(false);
  assert.deepEqual(ev, [true, false]);
});

test('P pide pausa y está reservada para no reasignarla', () => {
  const emitidos = []; const k = new ControlsModule({ emit: (n) => emitidos.push(n) });
  k._down({ code: 'KeyP', target: { tagName: 'DIV' }, repeat: false, preventDefault() {} });
  assert.deepEqual(emitidos, ['pausa-alternar']); assert.ok(!k.keys.has('KeyP'));
  assert.ok(RESERVADAS.includes('KeyP'));
});

test('main.js conecta botón, aviso visible y salida segura del pilotaje', () => {
  assert.match(main, /id = 'btn-pausa'/); assert.match(main, /id = 'aviso-pausa'/);
  assert.match(main, /bus\.on\('pausa-alternar'/); assert.match(main, /loop\.alCambiarPausa/);
  assert.match(main, /loop\.setPausa\(false\)/);
});
