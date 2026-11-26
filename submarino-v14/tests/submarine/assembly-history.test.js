import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AssemblyHistory } from '../../src/modules/submarine/AssemblyHistory.js';
import { PartsCatalog } from '../../src/modules/submarine/PartsCatalog.js';
import { Assembly } from '../../src/modules/submarine/Assembly.js';

const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const [pd, md, rules, ex] = await Promise.all([load('../../data/parts.json'), load('../../data/materials.json'), load('../../data/assembly-rules.json'), load('../../data/designs/ejemplo.json')]);
const screen = await readFile(new URL('../../src/modules/ui/screens/AssemblyScreen.js', import.meta.url), 'utf8');
const nuevo = () => { const a = new Assembly(new PartsCatalog(pd.piezas, md.materiales, pd.tipos), rules); a.load(ex); return a; };

test('registrar ignora cambios nulos y copia el estado (no comparte referencias)', () => {
  const h = new AssemblyHistory(); const a = { s1: { partId: 'x' } };
  assert.equal(h.registrar(a, { s1: { partId: 'x' } }), false); assert.equal(h.puedeDeshacer, false);
  assert.equal(h.registrar(a, { s1: { partId: 'y' } }), true);
  a.s1.partId = 'mutado'; assert.equal(h.deshacer({ s1: { partId: 'y' } }).s1.partId, 'x');
});

test('deshacer y rehacer recorren la historia; un cambio nuevo borra el futuro', () => {
  const h = new AssemblyHistory(); const e0 = {}, e1 = { a: 1 }, e2 = { a: 2 };
  h.registrar(e0, e1); h.registrar(e1, e2);
  assert.deepEqual(h.deshacer(e2), e1); assert.deepEqual(h.deshacer(e1), e0); assert.equal(h.deshacer(e0), null);
  assert.deepEqual(h.rehacer(e0), e1); assert.equal(h.puedeRehacer, true);
  h.registrar(e1, { a: 9 }); assert.equal(h.puedeRehacer, false);
  assert.equal(h.rehacer({}), null);
});

test('el límite descarta lo más antiguo y limpiar vacía todo', () => {
  const h = new AssemblyHistory(3); for (let i = 0; i < 6; i++) h.registrar({ n: i }, { n: i + 1 });
  assert.equal(h.pasado.length, 3); assert.deepEqual(h.pasado[0], { n: 3 });
  h.limpiar(); assert.ok(!h.puedeDeshacer && !h.puedeRehacer);
});

test('con un ensamblaje real: quitar una pieza y deshacer la restaura exacta', () => {
  const a = nuevo(), h = new AssemblyHistory();
  const slotId = Object.keys(a.piezas).find((id) => a.slot(id).tipo !== 'casco'); const original = JSON.stringify(a.piezas);
  const antes = AssemblyHistory.instantanea(a.piezas); a.remove(slotId); h.registrar(antes, a.piezas);
  assert.notEqual(JSON.stringify(a.piezas), original);
  a.piezas = h.deshacer(AssemblyHistory.instantanea(a.piezas)); assert.equal(JSON.stringify(a.piezas), original);
  a.piezas = h.rehacer(AssemblyHistory.instantanea(a.piezas)); assert.ok(!(slotId in a.piezas));
});

test('un cambio rechazado por las reglas no entra en el historial', () => {
  const a = nuevo(), h = new AssemblyHistory(); const antes = AssemblyHistory.instantanea(a.piezas);
  const r = a.place('slot-inexistente', 'x'); assert.equal(r.ok, false);
  assert.equal(h.registrar(antes, a.piezas), false);
});

test('la pantalla conecta botones, atajos y limpieza de listeners; no toca reglas', () => {
  assert.match(screen, /id: 'ens-deshacer'/); assert.match(screen, /id: 'ens-rehacer'/);
  assert.match(screen, /addEventListener\('keydown', alTeclado\)/); assert.match(screen, /removeEventListener\('keydown', alTeclado\)/);
  assert.match(screen, /registrar\(antes\)/); assert.match(screen, /conHistorial\(\(\) => app\.cargarEjemplo\(\)\)/);
  assert.match(screen, /emit\?\.\('diseno_cambiado'/);
});
