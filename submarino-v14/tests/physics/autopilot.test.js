import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Autopilot, difAngulo } from '../../src/modules/controls/Autopilot.js';
import { RESERVADAS } from '../../src/modules/controls/KeyBindings.js';
import { ControlsModule } from '../../src/modules/controls/ControlsModule.js';
import { PartsCatalog } from '../../src/modules/submarine/PartsCatalog.js';
import { Assembly } from '../../src/modules/submarine/Assembly.js';
import { PhysicsModule } from '../../src/modules/physics/PhysicsModule.js';

const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const [wd, pd, md, rules, ex] = await Promise.all([load('../../data/physics.json'), load('../../data/parts.json'), load('../../data/materials.json'), load('../../data/assembly-rules.json'), load('../../data/designs/ejemplo.json')]);
const world = { ...wd, pasoFijoS: 1 / 60, dtMaxS: 0.1 };
const assembly = new Assembly(new PartsCatalog(pd.piezas, md.materiales, pd.tipos), rules); assembly.load(ex);
const env = { tipoAgua: 'mar', temperaturaC: 15, corrienteMs: 0, corrienteDirRad: 0 };
const stats = assembly.stats(world, env);
const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');
const sinOrden = { throttle: 0, rudder: 0, ballastCmd: 0, blow: false, power: true };

test('difAngulo devuelve la diferencia más corta', () => {
  assert.equal(difAngulo(10, 350), 20); assert.equal(difAngulo(350, 10), -20); assert.equal(difAngulo(0, 180), 180); assert.equal(difAngulo(90, 90), 0);
});

test('mantener profundidad: llega al objetivo y se estabiliza (bajando y subiendo)', () => {
  for (const [ini, obj] of [[30, 50], [30, 15]]) {
    const phys = new PhysicsModule(world, env, stats, { startDepthM: ini, fill: 0.86 }), ap = new Autopilot();
    ap.fijarProfundidad(phys.snapshot(), obj, phys.neutralFill());
    let maxErr = 0, maxVz = 0;
    for (let i = 0; i < 240 * 60; i++) {
      phys.step(1 / 60, ap.aplicar(1 / 60, phys.snapshot(), sinOrden).input);
      if (i > 180 * 60) { maxErr = Math.max(maxErr, Math.abs(phys.depth - obj)); maxVz = Math.max(maxVz, Math.abs(phys.vel[2])); }
    }
    assert.ok(maxErr < 0.5, `error ${maxErr} m (${ini}→${obj})`); assert.ok(maxVz < 0.1, `deriva ${maxVz} m/s`);
  }
});

test('mantener rumbo con avance: converge sin oscilar', () => {
  for (const obj of [60, 315]) {
    const phys = new PhysicsModule(world, env, stats, { startDepthM: 30, fill: 0.86 }), ap = new Autopilot();
    ap.fijarRumbo(phys.snapshot(), obj);
    for (let i = 0; i < 90 * 60; i++) phys.step(1 / 60, ap.aplicar(1 / 60, phys.snapshot(), { ...sinOrden, throttle: 0.6 }).input);
    assert.ok(Math.abs(difAngulo(obj, phys.snapshot().headingDeg)) < 2, `rumbo ${phys.snapshot().headingDeg} vs ${obj}`);
  }
});

test('el control manual del mismo eje suelta el asistente; el otro eje sigue activo', () => {
  const phys = new PhysicsModule(world, env, stats, { startDepthM: 30, fill: 0.86 }), ap = new Autopilot();
  ap.fijarProfundidad(phys.snapshot(), 30, phys.neutralFill()); ap.fijarRumbo(phys.snapshot(), 0);
  let r = ap.aplicar(1 / 60, phys.snapshot(), { ...sinOrden, ballastCmd: 1 });
  assert.deepEqual(r.soltados, ['profundidad']); assert.equal(r.input.ballastCmd, 1); assert.equal(ap.profundidad.activo, false); assert.equal(ap.rumbo.activo, true);
  r = ap.aplicar(1 / 60, phys.snapshot(), { ...sinOrden, rudder: -1 });
  assert.deepEqual(r.soltados, ['rumbo']); assert.equal(r.input.rudder, -1); assert.equal(ap.activo, false);
});

test('soplar lastre (emergencia) desactiva la profundidad asistida', () => {
  const phys = new PhysicsModule(world, env, stats, { startDepthM: 30, fill: 0.86 }), ap = new Autopilot();
  ap.fijarProfundidad(phys.snapshot(), 30); assert.deepEqual(ap.aplicar(1 / 60, phys.snapshot(), { ...sinOrden, blow: true }).soltados, ['profundidad']);
});

test('sin energía o colapsado no emite órdenes asistidas; sin avance el timón queda neutro', () => {
  const ap = new Autopilot(); const snap = { depthM: 30, headingDeg: 0, forwardMs: 0, yawRateDegS: 0, ballastFill: 0.8, powered: true, colapsado: false };
  ap.fijarProfundidad(snap, 40); ap.fijarRumbo(snap, 90);
  assert.equal(ap.aplicar(1 / 60, { ...snap, powered: false }, sinOrden).input.ballastTarget, undefined);
  assert.equal(ap.aplicar(1 / 60, snap, sinOrden).input.rudder, 0); assert.equal(ap.rumbo.activo, true);
});

test('el objetivo de profundidad respeta mínimo y máximo', () => {
  const ap = new Autopilot(); ap.fijarProfundidad({ depthM: 20, ballastFill: 0.8 }, 0.2);
  assert.equal(ap.profundidad.objetivoM, 1); ap.mover(500, 100); assert.equal(ap.profundidad.objetivoM, 100); ap.mover(-500, 100); assert.equal(ap.profundidad.objetivoM, 1);
});

test('U y O piden el asistente, están reservadas, y main.js lo integra', () => {
  const ev = []; const k = new ControlsModule({ emit: (n) => ev.push(n) });
  for (const code of ['KeyU', 'KeyO']) k._down({ code, target: { tagName: 'DIV' }, repeat: false, preventDefault() {} });
  assert.deepEqual(ev, ['asistente-profundidad', 'asistente-rumbo']); assert.ok(RESERVADAS.includes('KeyU') && RESERVADAS.includes('KeyO'));
  assert.match(main, /asistente\.aplicar\(dt/); assert.match(main, /asistente\.soltarTodo\(\)/); assert.match(main, /id = 'estado-asistente'/);
});
