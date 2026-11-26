import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESCUBRIMIENTOS, detectarNuevos, cargarDescubrimientos, registrarDescubrimiento, normalizarDescubrimientos } from '../../src/modules/trials/Descubrimientos.js';
import { normalizarEntrada } from '../../src/modules/trials/BitacoraAprendizaje.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('detecta solo lo que está dentro del radio y no repite lo ya visto', () => {
  const med = { mastil: { distM: 10, dyM: 5 }, helice: { distM: 19, dyM: 10 }, timon: { distM: 500 }, proa: null };
  assert.deepEqual(detectarNuevos(med), ['mastil']); // helice: hypot(19,10)=21.5 > 20
  assert.deepEqual(detectarNuevos(med, ['mastil']), []);
  assert.deepEqual(detectarNuevos({ calderas: { distM: NaN } }), []);
});
test('todas las definiciones tienen datos completos e ids únicos', () => {
  assert.equal(new Set(DESCUBRIMIENTOS.map((d) => d.id)).size, DESCUBRIMIENTOS.length);
  for (const d of DESCUBRIMIENTOS) { assert.ok(d.nombre && d.pista && d.ficha && d.radioM > 0); }
});
test('persistencia: registra una vez, ignora ids desconocidos y datos corruptos', () => {
  const a = mem();
  registrarDescubrimiento(a, 'proa', 1000); registrarDescubrimiento(a, 'proa', 9999); registrarDescubrimiento(a, 'xx');
  const e = cargarDescubrimientos(a);
  assert.deepEqual(Object.keys(e.vistos), ['proa']); assert.equal(e.vistos.proa.fecha, new Date(1000).toISOString());
  a.setItem('nautilus.descubrimientos', '{no json'); assert.deepEqual(cargarDescubrimientos(a), { vistos: {} });
  assert.deepEqual(normalizarDescubrimientos({ vistos: { proa: 5, timon: { fecha: 'x' }, otro: {} } }).vistos, { timon: { fecha: 'x' } });
});
test('modo espejo no escribe y main.js cablea la detección', () => {
  const m = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  assert.match(m, /if \(!app\.soloLectura\) registrarDescubrimiento/);
  assert.match(m, /actualizarDescubrimientos\(m\)/);
});
