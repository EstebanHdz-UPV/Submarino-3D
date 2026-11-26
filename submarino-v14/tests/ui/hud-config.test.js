import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { INSTRUMENTOS, IDS_INSTRUMENTOS, CLAVE_HUD, instrumentosPorDefecto, normalizarInstrumentos,
  cargarInstrumentos, guardarInstrumentos, nivelesInstrumentos, chipsVisibles } from '../../src/modules/ui/HudConfig.js';
import { Hud } from '../../src/modules/ui/Hud.js';

const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');
const almacenFalso = (ini = {}) => { const m = { ...ini }; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, m }; };
const stats = { profundidadDisenoM: 100, profundidadColapsoM: 150, alertaProfundidadFrac: 0.85 };
const base = { depthM: 10, soc: 0.8, powered: true, floodKg: 0, colapsado: false };

test('por defecto todos los instrumentos se ven (sin cambiar el HUD previo)', () => {
  const d = instrumentosPorDefecto();
  assert.deepEqual(Object.keys(d), IDS_INSTRUMENTOS);
  assert.ok(Object.values(d).every((v) => v === true));
  assert.equal(INSTRUMENTOS.length, IDS_INSTRUMENTOS.length);
});

test('normalizar ignora claves desconocidas y valores no booleanos', () => {
  const n = normalizarInstrumentos({ sonar: false, brujula: 'no', inventado: false });
  assert.equal(n.sonar, false); assert.equal(n.brujula, true); assert.ok(!('inventado' in n));
  assert.deepEqual(normalizarInstrumentos(null), instrumentosPorDefecto());
  assert.deepEqual(normalizarInstrumentos([1, 2]), instrumentosPorDefecto());
});

test('la preferencia se guarda en nautilus.hud y no toca nautilus.piloto', () => {
  const a = almacenFalso({ 'nautilus.piloto': '{"sensibilidad":1.5}' });
  assert.ok(guardarInstrumentos(a, { ...instrumentosPorDefecto(), sonar: false }));
  assert.equal(cargarInstrumentos(a).sonar, false);
  assert.equal(a.m['nautilus.piloto'], '{"sensibilidad":1.5}');
  assert.ok(CLAVE_HUD in a.m);
});

test('datos corruptos o almacenamiento ausente devuelven los valores por defecto', () => {
  assert.deepEqual(cargarInstrumentos(almacenFalso({ [CLAVE_HUD]: '{no-json' })), instrumentosPorDefecto());
  assert.deepEqual(cargarInstrumentos(null), instrumentosPorDefecto());
  assert.equal(guardarInstrumentos({ setItem() { throw new Error('lleno'); } }, {}), false);
});

test('los niveles llevan texto y usan los mismos umbrales que las alertas', () => {
  assert.equal(nivelesInstrumentos(base, stats).profundidad.id, 'normal');
  const aviso = nivelesInstrumentos({ ...base, depthM: 90 }, stats);
  assert.equal(aviso.profundidad.texto, 'AVISO'); assert.equal(aviso.presion.id, 'aviso');
  const crit = nivelesInstrumentos({ ...base, depthM: 120 }, stats);
  assert.equal(crit.profundidad.texto, 'CRÍTICO');
  assert.equal(nivelesInstrumentos({ ...base, soc: 0.1 }, stats).bateria.id, 'aviso');
  assert.equal(nivelesInstrumentos({ ...base, powered: false }, stats).bateria.id, 'critico');
  assert.equal(nivelesInstrumentos({ ...base, floodKg: 5 }, stats).lastre.id, 'critico');
  // coherencia con Hud.alertas
  assert.ok(Hud.alertas({ ...base, depthM: 120 }, stats).some((a) => a.nivel === 'critica'));
  assert.ok(Hud.alertas({ ...base, depthM: 90 }, stats).some((a) => a.nivel === 'aviso'));
});

test('chipsVisibles respeta el orden y los instrumentos ocultos', () => {
  assert.deepEqual(chipsVisibles(instrumentosPorDefecto()), ['bateria', 'velocidad', 'profundidad', 'presion', 'motor', 'lastre']);
  assert.deepEqual(chipsVisibles({ ...instrumentosPorDefecto(), velocidad: false, lastre: false }), ['bateria', 'profundidad', 'presion', 'motor']);
});

test('el HUD solo dibuja los instrumentos elegidos', () => {
  const llamadas = [];
  const g = new Proxy({}, { get: (_, p) => (p === 'canvas' ? {} : (...a) => { if (p === 'fillText') llamadas.push(String(a[0])); }), set: () => true });
  const canvas = { getContext: () => g, getBoundingClientRect: () => ({ width: 800, height: 600 }) };
  globalThis.Image ??= class { constructor() { this.complete = false; } };
  globalThis.window ??= { devicePixelRatio: 1 }; globalThis.performance ??= { now: () => Date.now() };
  const hud = new Hud(canvas); hud.w = 800; hud.h = 600;
  const s = { ...base, forwardMs: 0, pressureAtm: 2, throttle: 0, powerW: 0, energyWh: 1000, ballastFill: 0.5, pitchDeg: 0, rollDeg: 0, headingDeg: 90 };
  hud.sonar = { dibujar() { llamadas.push('SONAR'); } };
  hud.setInstrumentos({ ...instrumentosPorDefecto(), brujula: false, sonar: false, velocidad: false });
  hud._ultimoDibujo = -1e9; // evita el límite de 20 Hz en la prueba
  hud.dibujar(s, { ...stats, alcanceSonarM: 100 }, { mostrarDatos: true, sonar: {} });
  assert.ok(!llamadas.includes('SONAR'));
  assert.ok(!llamadas.some((t) => t.includes('nudos')));
  assert.ok(!llamadas.includes('180°'), 'sin brújula');
  assert.ok(llamadas.some((t) => t.includes('atm')));
});

test('main.js conecta el panel de instrumentos y persiste cambios', () => {
  assert.match(main, /hud-instrumentos/);
  assert.match(main, /guardarInstrumentos\(localStorage/);
  assert.match(main, /hud\.setInstrumentos\(/);
});
