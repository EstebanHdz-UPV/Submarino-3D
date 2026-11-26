import test from 'node:test';
import assert from 'node:assert/strict';
import { crearDatosTrazadoSvg } from '../../src/modules/ui/stress/SvgStressTrace.js';

test('el trazado SVG distribuye las secciones a lo largo del casco', () => {
  const data = crearDatosTrazadoSvg({ forma: 'cilindro' }, [0.1, 0.5, 0.9]);
  assert.equal(data.segmentos.length, 3);
  assert.equal(data.segmentos[0].x, data.left);
  assert.ok(data.segmentos[2].x > data.segmentos[1].x);
  assert.equal(data.maxRatio, 0.9);
  assert.ok(data.segmentos[2].color.startsWith('rgb('));
});

test('el trazado rechaza razones ausentes o no finitas', () => {
  assert.throws(() => crearDatosTrazadoSvg({ forma: 'cilindro' }, []), TypeError);
  assert.throws(() => crearDatosTrazadoSvg({ forma: 'cilindro' }, [0.2, NaN]), TypeError);
});

test('el trazado limita la cantidad de color al rango visual sin alterar la razón reportada', () => {
  const data = crearDatosTrazadoSvg({ forma: 'cilindro' }, [1.4]);
  assert.equal(data.maxRatio, 1.4);
  assert.equal(data.segmentos[0].color, 'rgb(205,48,48)');
});
