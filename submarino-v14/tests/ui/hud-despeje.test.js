import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Hud } from '../../src/modules/ui/Hud.js';

test('Hud._despejar baja la caja bajo los rectángulos reservados', () => {
  const h = Object.create(Hud.prototype);
  h.reservas = [{ x: 12, y: 12, w: 110, h: 38 }];
  assert.equal(h._despejar(12, 12, 168, 28), 56);
  assert.equal(h._despejar(300, 12, 100, 28), 12);
  h.reservas = [];
  assert.equal(h._despejar(12, 12, 168, 28), 12);
});

test('main.js alimenta reservas y el seguimiento de misión vive en #stage', () => {
  const m = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  assert.match(m, /hud\.reservas\s*=/);
  assert.match(m, /getElementById\('stage'\)\?\.append\(estadoMision\)/);
});
