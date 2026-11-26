import test from 'node:test';
import assert from 'node:assert/strict';
import { lecturaSonar, textoSonar, ESTADO_SONAR } from '../../src/modules/ui/SonarLectura.js';

const T = [{ x: 0, z: 100, nombre: 'TITANIC' }, { x: 300, z: 0, nombre: 'POPA' }];

test('sin sonar instalado → apagado', () => {
  const l = lecturaSonar({ x: 0, z: 0 }, 0, 0, T);
  assert.equal(l.estado, ESTADO_SONAR.APAGADO);
  assert.deepEqual(textoSonar(l), ['SONAR NO INSTALADO']);
});
test('contacto dentro de alcance: distancia y lado respecto al rumbo', () => {
  const l = lecturaSonar({ x: 0, z: 0 }, 0, 150, T);
  assert.equal(l.estado, ESTADO_SONAR.ACTIVO);
  assert.equal(l.principal.nombre, 'TITANIC'); assert.equal(Math.round(l.principal.distM), 100);
  assert.equal(l.principal.lado, 'al frente');
  const g = lecturaSonar({ x: 0, z: 0 }, Math.PI / 2, 150, T); // proa al este: el pecio queda a la izquierda
  assert.equal(g.principal.lado, 'a la izquierda'); assert.equal(Math.round(g.principal.relDeg), -90);
});
test('fuera de alcance → sin señal con el más cercano', () => {
  const l = lecturaSonar({ x: 0, z: 0 }, 0, 50, T);
  assert.equal(l.estado, ESTADO_SONAR.SIN_SENAL);
  assert.deepEqual(textoSonar(l), ['SIN SEÑAL', 'fuera de alcance: TITANIC a 100 m']);
});
test('sin marcadores → nada en el alcance; ángulos normalizados', () => {
  assert.deepEqual(textoSonar(lecturaSonar({ x: 0, z: 0 }, 0, 80, [])), ['SIN SEÑAL', 'nada en 80 m']);
  const l = lecturaSonar({ x: 0, z: 0 }, 3.0, 150, [{ x: 0, z: -50, nombre: 'A' }]);
  assert.ok(Math.abs(l.principal.relDeg) <= 180);
});
test('Hud usa la lectura del sonar', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../../src/modules/ui/Hud.js', import.meta.url), 'utf8'), /_lecturaSonar\(g,/);
});
