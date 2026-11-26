import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { progresoEnsamblaje, fichaComponente, sugerenciaError } from '../../src/modules/submarine/AssemblyGuide.js';
import { PartsCatalog } from '../../src/modules/submarine/PartsCatalog.js';
import { Assembly } from '../../src/modules/submarine/Assembly.js';

const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const [pd, md, rules, ex] = await Promise.all([load('../../data/parts.json'), load('../../data/materials.json'), load('../../data/assembly-rules.json'), load('../../data/designs/ejemplo.json')]);
const screen = await readFile(new URL('../../src/modules/ui/screens/AssemblyScreen.js', import.meta.url), 'utf8');
const catalog = new PartsCatalog(pd.piezas, md.materiales, pd.tipos);
const nuevo = () => new Assembly(catalog, rules);

test('diseño vacío: 0 % y el siguiente paso es el casco', () => {
  const pr = progresoEnsamblaje(nuevo());
  assert.equal(pr.porcentaje, 0); assert.equal(pr.completo, false); assert.equal(pr.siguiente.id, 'casco');
  assert.equal(pr.obligatoriasTotal, rules.slots.filter((s) => s.obligatorio).length);
});

test('el diseño de ejemplo cuenta sus obligatorias y el avance es coherente', () => {
  const a = nuevo(); a.load(ex); const pr = progresoEnsamblaje(a);
  assert.ok(pr.obligatoriasListas > 0 && pr.obligatoriasListas <= pr.obligatoriasTotal);
  assert.equal(pr.porcentaje, Math.round(pr.obligatoriasListas / pr.obligatoriasTotal * 100));
  assert.equal(pr.completo, pr.obligatoriasListas === pr.obligatoriasTotal);
  a.remove(pr.lista.find((x) => x.obligatorio && x.instalado).id);
  assert.ok(progresoEnsamblaje(a).porcentaje < pr.porcentaje);
});

test('fichas: todas las piezas del catálogo tienen datos válidos y sin NaN', () => {
  for (const p of pd.piezas) {
    const f = fichaComponente(p); assert.ok(f && f.funcion, p.id);
    for (const d of f.datos) { assert.ok(d.valor !== undefined && !Number.isNaN(d.valor), `${p.id}.${d.clave}`); assert.ok(typeof d.etiqueta === 'string'); }
  }
  assert.equal(fichaComponente(null), null);
});

test('la ficha solo muestra datos existentes y con unidades', () => {
  const casco = fichaComponente(catalog.part('casco-cilindro-corto'), catalog.material('aluminio-6061'));
  assert.ok(casco.datos.some((d) => d.clave === 'masaKg' && d.unidad === 'kg')); assert.ok(casco.datos.some((d) => d.unidad === 'm³')); assert.ok(casco.nota); assert.ok(casco.material);
  const prop = pd.piezas.find((p) => p.tipo === 'propulsion'); const f = fichaComponente(prop);
  assert.ok(f.datos.some((d) => d.clave === 'empujeMaxN' && d.unidad === 'N')); assert.ok(!f.datos.some((d) => d.clave === 'capacidadWh'));
});

test('sugerencias para los rechazos reales de Assembly.place', () => {
  const a = nuevo(); const casco = pd.piezas.find((p) => p.tipo === 'casco');
  const tipoMal = a.place('propulsion', casco.id); assert.equal(tipoMal.ok, false); assert.ok(sugerenciaError(tipoMal.error));
  const matMal = a.place('casco', casco.id, 'material-que-no-existe'); assert.equal(matMal.ok, false); assert.ok(sugerenciaError(matMal.error));
  assert.equal(sugerenciaError('otro error'), ''); assert.equal(sugerenciaError(undefined), '');
});

test('la pantalla integra progreso, ficha y sugerencias sin cambiar place()', () => {
  assert.match(screen, /id: 'progreso-ensamblaje'/); assert.match(screen, /id: 'ficha-componente'/);
  assert.match(screen, /role: 'progressbar'/); assert.match(screen, /sugerenciaError\(r\.error\)/);
  assert.match(screen, /progreso\(\), listaSlots\(\), detalle\(\), fichaDelSlot\(\)/);
});
