import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONCEPTOS_ESCENARIO, conceptosDeEscenario, ctxFisica, interpretarResultado, evaluarPrediccionAprobado } from '../../src/modules/learning/AprendizajePrueba.js';
import { CONCEPTOS } from '../../src/modules/learning/PuenteSteam.js';
import { crearPrediccion } from '../../src/modules/trials/CicloSteam.js';

const leer = (r) => JSON.parse(readFileSync(new URL(r, import.meta.url), 'utf8').replace(/^﻿/, ''));
const esc = leer('../../data/scenarios.json').escenarios, physics = leer('../../data/physics.json');

test('todos los escenarios y criterios de data/scenarios.json tienen contenido STEAM', () => {
  for (const e of esc) assert.ok(CONCEPTOS_ESCENARIO[e.id], `escenario sin conceptos: ${e.id}`);
  for (const ids of Object.values(CONCEPTOS_ESCENARIO)) for (const id of ids) assert.ok(CONCEPTOS[id], id);
  const r = { resumen: { profundidadFinalM: 1, inclinacionMaxDeg: 1, errorMinProfundidadM: 1, colapso: false, piezaColapso: null, factorSeguridadMin: 2, giroTotalDeg: 90, radioGiroM: 3, energiaFinalPct: 50, derivaFinalM: 1 },
    dictamen: { checks: esc.flatMap((e) => e.criterios).map((c) => ({ id: c.id, ok: false })) } };
  const ids = new Set(esc.flatMap((e) => e.criterios.map((c) => c.id)));
  const out = interpretarResultado(r); assert.equal(new Set(out.map((x) => x.criterio)).size, ids.size, 'criterio sin interpretación');
  for (const x of out) { assert.ok(x.texto && x.mejora && x.concepto); assert.doesNotMatch(x.texto, /undefined|NaN|null/); }
  assert.equal(conceptosDeEscenario('profundidad')[0].id, 'presion'); assert.deepEqual(conceptosDeEscenario('x'), []);
});
test('interpretación: aprobado explica por qué y no propone mejora; fallo propone mejora con cifras reales', () => {
  const resumen = { profundidadFinalM: 12.34, piezaColapso: 'Casco principal', factorSeguridadMin: 1.2, energiaFinalPct: 8 };
  const [ok] = interpretarResultado({ resumen, dictamen: { checks: [{ id: 'sinColapso', ok: true }] } });
  assert.equal(ok.ok, true); assert.equal(ok.mejora, null);
  const [no, fs] = interpretarResultado({ resumen, dictamen: { checks: [{ id: 'sinColapso', ok: false }, { id: 'seguridad', ok: false }] } });
  assert.match(no.texto, /Casco principal/); assert.ok(no.mejora); assert.match(fs.texto, /1[.,]2/);
  assert.deepEqual(interpretarResultado(null), []); assert.deepEqual(interpretarResultado({ resumen, dictamen: { checks: [{ id: 'raro', ok: false }] } }), []);
});
test('predicción cualitativa y contexto físico real', () => {
  assert.equal(evaluarPrediccionAprobado('si', true).acierto, true); assert.equal(evaluarPrediccionAprobado('si', false).acierto, false);
  assert.match(evaluarPrediccionAprobado('no', true).texto, /no coincidió/); assert.equal(evaluarPrediccionAprobado(null, true), null);
  const p = crearPrediccion({ objetivos: [{ tipo: 'profundidad-min', m: 100 }] }, ctxFisica(physics, {}));
  assert.ok(p.simulaAtm > 10 && p.simulaAtm < 12, String(p.simulaAtm));
});
