import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resumenProgresoExploracion, borrarProgresoExploracion } from '../../src/modules/ui/screens/SettingsScreen.js';
import { registrarMisionCompletada } from '../../src/modules/trials/Misiones.js';
import { registrarDescubrimiento } from '../../src/modules/trials/Descubrimientos.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('resumen y borrado del progreso de exploración', () => {
  const a = mem();
  assert.deepEqual(resumenProgresoExploracion(a), { misiones: 0, descubrimientos: 0, total: 6 });
  registrarMisionCompletada(a, 'titanic'); registrarDescubrimiento(a, 'proa'); registrarDescubrimiento(a, 'timon');
  assert.deepEqual(resumenProgresoExploracion(a), { misiones: 1, descubrimientos: 2, total: 6 });
  assert.equal(borrarProgresoExploracion(a), true);
  assert.deepEqual(resumenProgresoExploracion(a), { misiones: 0, descubrimientos: 0, total: 6 });
});
test('sin almacenamiento no lanza', () => { assert.deepEqual(resumenProgresoExploracion(null), { misiones: 0, descubrimientos: 0, total: 6 }); assert.equal(borrarProgresoExploracion(null), true); });
test('misiones y descubrimientos también emiten telemetría sin tocar aciertos/fallos', () => {
  const m = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  for (const e of ['mision-completada', 'mision-fallida', 'descubrimiento']) assert.match(m, new RegExp(`telemetry\\.event\\('${e}'`));
  assert.doesNotMatch(m, /telemetry\.event\('(mision-completada|mision-fallida|descubrimiento)'[^)]*exito/);
});
