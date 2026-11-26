import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { comprobarWebGL, mensajeFalloArranque, MENSAJE_SIN_WEBGL, ErrorWebGL } from '../../src/core/WebGL.js';

globalThis.document ??= { hidden: false, addEventListener() {} };
globalThis.Image ??= class { constructor() { this.complete = false; this.naturalWidth = 0; } };
const { Loop } = await import('../../src/core/Loop.js');
const { imagenLista, dibujarIcono } = await import('../../src/modules/ui/Icons.js');
const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');

const canvasCon = (disp) => () => ({ getContext: (t) => (disp.includes(t) ? { getExtension: () => ({ loseContext() {} }) } : null) });

test('comprobarWebGL distingue WebGL2, WebGL1 y ausencia', () => {
  assert.deepEqual(comprobarWebGL(canvasCon(['webgl2', 'webgl'])), { ok: true, version: 2 });
  assert.deepEqual(comprobarWebGL(canvasCon(['webgl'])), { ok: true, version: 1 });
  assert.deepEqual(comprobarWebGL(canvasCon([])), { ok: false, version: 0, motivo: 'sin-contexto' });
  assert.equal(comprobarWebGL(() => { throw new Error('x'); }).motivo, 'no-canvas');
  assert.equal(comprobarWebGL(() => ({ getContext() { throw new Error('bloqueado'); } })).ok, false);
});

test('los mensajes de fallo son útiles: WebGL, datos y genérico', () => {
  const w = mensajeFalloArranque(new ErrorWebGL()); assert.equal(w.titulo, MENSAJE_SIN_WEBGL.titulo); assert.ok(w.pasos.length >= 3); assert.ok(w.reintentar);
  assert.equal(mensajeFalloArranque(new Error('Babylon: no se pudo crear el contexto WebGL')).titulo, MENSAJE_SIN_WEBGL.titulo);
  assert.match(mensajeFalloArranque(new Error('404 failed to load data/physics.json')).titulo, /datos/);
  const g = mensajeFalloArranque(new Error('algo raro')); assert.match(g.titulo, /No se pudo iniciar/); assert.equal(g.tecnico, 'algo raro');
  assert.equal(mensajeFalloArranque(undefined).tecnico, 'error desconocido'); assert.ok(mensajeFalloArranque(new Error('x'.repeat(900))).tecnico.length <= 300);
});

test('main.js comprueba WebGL pronto, muestra el mensaje sin innerHTML con datos y no recarga en bucle', () => {
  assert.match(main, /comprobarWebGL\(\(\) => document\.createElement\('canvas'\)\)\.ok\) throw new ErrorWebGL\(\)/);
  assert.match(main, /mensajeFalloArranque\(e\)/); assert.match(main, /replaceChildren\(caja\)/);
  assert.match(main, /Se perdió el contexto gráfico/);
});

test('una imagen rota no se dibuja ni lanza excepción', () => {
  assert.equal(imagenLista({ complete: true, naturalWidth: 0 }), false); assert.equal(imagenLista({ complete: false, naturalWidth: 20 }), false);
  assert.equal(imagenLista({ complete: true, naturalWidth: 20 }), true); assert.equal(imagenLista(null), false);
  let llamadas = 0; const g = { drawImage() { llamadas++; throw new Error("broken state"); } };
  assert.equal(dibujarIcono(g, 'no-existe', 0, 0, 10, 10), false); assert.equal(llamadas, 0, 'imagen sin cargar: no se intenta dibujar');
});

test('el bucle sigue vivo si update o step lanzan, y registra una vez por mensaje', () => {
  const regs = []; let pasos = 0, upd = 0;
  const l = new Loop({ step: () => { pasos++; }, update: () => { upd++; throw new Error('dibujo roto'); }, fixedStep: 0.1 }); l.alError = (e, etapa) => regs.push(`${etapa}:${e.message}`);
  for (let i = 0; i < 5; i++) l.tick(0.1);
  assert.equal(pasos, 5, 'la física sigue avanzando'); assert.equal(upd, 5); assert.deepEqual(regs, ['update:dibujo roto']);
  let intentos = 0; const m = new Loop({ step: () => { intentos++; throw new Error('física rota'); }, update() {}, fixedStep: 0.01 }); m.alError = () => {};
  m.tick(0.1); assert.equal(intentos, 1, 'un paso fallido no se repite 32 veces en el mismo fotograma');
  const p = new Loop({ step() {}, update: () => { throw new Error('x'); }, fixedStep: 0.1 }); p.alError = () => {}; p.setPausa(true); assert.doesNotThrow(() => p.tick(0.1));
});

test('el menú lateral arranca cerrado en pantallas pequeñas sin preferencia y se cierra al navegar', () => {
  assert.match(main, /matchMedia\('\(max-width: 900px\)'\)/);
  assert.match(main, /aplicarMenu\(menuGuardado === null \? pantallaPequena\(\) : menuGuardado === '1'\)/);
  assert.match(main, /alCambiar\(id\) \{\s*cerrarMenuSiEsCajon\(\);/);
  assert.doesNotMatch(main.match(/const cerrarMenuSiEsCajon[^\n]*/)[0], /localStorage/, 'cerrar el cajón no cambia la preferencia');
});
