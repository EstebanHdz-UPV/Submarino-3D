import test from 'node:test';
import assert from 'node:assert/strict';
import { profundidadObjetivo, crearPrediccion, leerValorAtm, evaluarPrediccion, resumenIntento } from '../../src/modules/trials/CicloSteam.js';
import { crearMisiones } from '../../src/modules/trials/Misiones.js';
import { densidadAgua, presionAbsolutaPa } from '../../src/modules/physics/Pressure.js';
import { entradaDesdeEvento } from '../../src/modules/trials/BitacoraAprendizaje.js';
import { readFileSync } from 'node:fs';

const physics = JSON.parse(readFileSync(new URL('../../data/physics.json', import.meta.url), 'utf8'));
const ctx = (world = physics, env = {}) => ({ presionAbsAtm: (h) => presionAbsolutaPa(world, env, h) / 101325, rhoSuperficie: densidadAgua(world, env, 0), g: world.gravedad, patmAtm: world.presionAtmosfericaPa / 101325 });
const def = crearMisiones({ profTitanicM: 212, profDisenoM: 300 }).find((m) => m.id === 'titanic');

test('la profundidad objetivo sale del primer objetivo de profundidad', () => {
  assert.equal(profundidadObjetivo(def), 182);
  assert.equal(profundidadObjetivo({ objetivos: [{ tipo: 'cerca' }] }), null);
  assert.equal(crearPrediccion({ objetivos: [] }, ctx()), null);
});
test('la presión de referencia es la de la física de la simulación y supera a la de densidad constante', () => {
  const p = crearPrediccion(def, ctx());
  assert.equal(p.h, 182); assert.ok(p.simulaAtm > 18 && p.simulaAtm < 21, String(p.simulaAtm));
  assert.ok(p.simpleAtm > 1 && Math.abs(p.simpleAtm - p.simulaAtm) / p.simulaAtm < 0.05);
});
test('entrada del estudiante: coma decimal, vacío y absurdos', () => {
  assert.equal(leerValorAtm('18,5'), 18.5); assert.equal(leerValorAtm(' 19 '), 19);
  for (const x of ['', 'abc', '-3', 0, null, '99999']) assert.equal(leerValorAtm(x), null);
});
test('evaluación y explicación según el tipo de error', () => {
  const p = crearPrediccion(def, ctx());
  const bien = evaluarPrediccion(p, p.simulaAtm * 1.02, p.simulaAtm);
  assert.equal(bien.exito, true); assert.match(bien.lineas.join(' '), /Muy buena estimación/);
  const sinAtm = evaluarPrediccion(p, p.simpleAtm - 1, p.simulaAtm);
  assert.equal(sinAtm.exito, true); /* error pequeño, pero se explica el olvido */ assert.match(sinAtm.lineas.join(' '), /suma además 1 atm/);
  const densCte = evaluarPrediccion(p, p.simpleAtm, p.simulaAtm * 1.06); // medida un 6 % mayor: la explicación es la densidad
  assert.match(densCte.lineas.join(' '), /densidad (constante|aumenta)/);
  const lejos = evaluarPrediccion(p, 3, null); assert.equal(lejos.medida, false); assert.match(lejos.lineas[0], /calcula/); assert.match(lejos.lineas.join(' '), /Pista/);
  const media = evaluarPrediccion(p, p.simulaAtm * 1.09, p.simulaAtm); assert.equal(media.exito, true); assert.match(media.lineas.join(' '), /Buena estimación/);
  assert.equal(evaluarPrediccion(p, 'x'), null);
});
test('resumen para registro y entrada de bitácora (fase M, sin puntos)', () => {
  const p = crearPrediccion(def, ctx()), ev = evaluarPrediccion(p, p.simulaAtm, p.simulaAtm), r = resumenIntento(p, ev);
  assert.equal(r.fase, 'M'); assert.equal(r.exito, true); assert.equal(r.errorPct, 0);
  const e = entradaDesdeEvento('prediccion-mision', r);
  assert.equal(e.fase, 'M'); assert.equal(e.tipo, 'prediccion'); assert.equal(e.exito, true); assert.match(e.titulo, /182 m/); assert.match(e.resultado, /atm/);
  assert.equal(entradaDesdeEvento('prediccion-mision', {}), null);
});

test('evidencias del pilotaje para la Ruta: solo cuenta predicciones registradas', async () => {
  const { evidenciasPilotaje } = await import('../../src/modules/trials/CicloSteam.js');
  const e = evidenciasPilotaje([{ tipo: 'prediccion', exito: true }, { tipo: 'prediccion', exito: false }, { tipo: 'mision', exito: true }, null], { misiones: 1, descubrimientos: 2, totalDescubrimientos: 6 });
  assert.deepEqual(e, { predicciones: 2, prediccionesAcertadas: 1, misiones: 1, totalMisiones: 4, descubrimientos: 2, totalDescubrimientos: 6 });
  assert.equal(evidenciasPilotaje(undefined).predicciones, 0);
  const r = readFileSync(new URL('../../src/modules/ui/screens/RouteScreen.js', import.meta.url), 'utf8');
  assert.match(r, /id="st-evidencias"/); assert.match(r, /pintarEvidencias\(\);/);
});
