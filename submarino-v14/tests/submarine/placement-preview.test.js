import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluarColocacion, ESTADOS_COLOCACION } from '../../src/modules/submarine/PlacementPreview.js';
import { revisarUbicacion } from '../../src/modules/submarine/Ubicacion.js';

const pieza = (tipo, nombre = 'Pieza') => ({ id: 'x', tipo, nombre });
const calcOk = { posRel: { x: 0, y: 0, z: -0.9, zona: 'exterior' }, posM: { x: 0, y: 0, z: -2 } };

test('sin pieza, casco, sin casco o sin puntero: no se dibuja silueta y se explica', () => {
  assert.equal(evaluarColocacion({ part: null }).mostrar, false);
  const casco = evaluarColocacion({ part: pieza('casco'), calc: calcOk });
  assert.equal(casco.mostrar, false); assert.match(casco.texto, /material/);
  const sinCasco = evaluarColocacion({ part: pieza('propulsion'), calc: calcOk, hayCasco: false });
  assert.equal(sinCasco.mostrar, false); assert.match(sinCasco.texto, /casco/);
  const sinPuntero = evaluarColocacion({ part: pieza('propulsion'), calc: null });
  assert.equal(sinPuntero.mostrar, false); assert.equal(sinPuntero.estado, 'neutro');
});

test('sin hueco libre: error y no hay silueta (las piezas no se atraviesan)', () => {
  const r = evaluarColocacion({ part: pieza('bateria'), calc: { sinHueco: true } });
  assert.equal(r.estado, 'error'); assert.equal(r.mostrar, false); assert.match(r.texto, /espacio libre/);
});

test('ubicación correcta: válida con texto afirmativo', () => {
  const part = pieza('propulsion', 'Motor');
  const u = revisarUbicacion(part, { x: 0, y: 0, z: -0.9 }, 'exterior');
  assert.equal(u, null);
  const r = evaluarColocacion({ part, calc: calcOk, ubicacion: u });
  assert.equal(r.estado, 'ok'); assert.equal(r.mostrar, true); assert.match(r.texto, /✔.*Motor/);
});

test('ubicación que no funciona (factor 0): error con el motivo de Ubicacion.js y aclara que se puede colocar', () => {
  const part = pieza('propulsion', 'Motor');
  const u = revisarUbicacion(part, { x: 0, y: 0, z: 0 }, 'interior');
  const r = evaluarColocacion({ part, calc: calcOk, ubicacion: u });
  assert.equal(u.factor, 0);
  assert.equal(r.estado, 'error'); assert.equal(r.mostrar, true);
  assert.ok(r.texto.includes(u.mensaje), 'el texto reutiliza el mensaje de las reglas, sin duplicarlo');
  assert.match(r.texto, /se puede colocar, pero no funcionará/i);
});

test('ubicación mejorable (0 < factor < 1): aviso con porcentaje; factor 1: aviso sin porcentaje', () => {
  const aletas = pieza('aletas', 'Aletas');
  const u1 = revisarUbicacion(aletas, { x: 0, y: 0, z: 0.5 }, 'exterior');
  assert.ok(u1.factor > 0 && u1.factor < 1);
  const r1 = evaluarColocacion({ part: aletas, calc: calcOk, ubicacion: u1 });
  assert.equal(r1.estado, 'aviso'); assert.match(r1.texto, new RegExp(`${Math.round(u1.factor * 100)} %`));
  const lastre = pieza('lastre', 'Tanque');
  const u2 = revisarUbicacion(lastre, { x: 0, y: -0.5, z: 0 }, 'exterior');
  assert.equal(u2.factor, 1);
  const r2 = evaluarColocacion({ part: lastre, calc: calcOk, ubicacion: u2 });
  assert.equal(r2.estado, 'aviso'); assert.doesNotMatch(r2.texto, /Funcionaría al/);
});

test('el estado no depende solo del color: cada texto lleva un símbolo y los estados tienen color distinto', () => {
  const cols = ['ok', 'aviso', 'error'].map((k) => JSON.stringify(ESTADOS_COLOCACION[k].color));
  assert.equal(new Set(cols).size, 3);
  const part = pieza('propulsion', 'Motor');
  for (const ubicacion of [null, { mensaje: 'x', factor: 0 }, { mensaje: 'x', factor: 0.5 }])
    assert.match(evaluarColocacion({ part, calc: calcOk, ubicacion }).texto, /^[✔⚠✖]/);
});

test('cableado: la vista previa reutiliza las reglas, se oculta al soltar/redibujar/salir y no escribe datos', () => {
  const as = readFileSync(new URL('../../src/modules/ui/screens/AssemblyScreen.js', import.meta.url), 'utf8');
  const gh = readFileSync(new URL('../../src/modules/ui/PlacementGhost.js', import.meta.url), 'utf8');
  const pv = readFileSync(new URL('../../src/modules/submarine/PlacementPreview.js', import.meta.url), 'utf8');
  assert.match(as, /function destinoDeSoltado/);
  assert.match(as, /const slot = destinoDeSoltado\(data, tipo, origen, e\.clientX, e\.clientY\)/);   // soltar usa la misma regla
  assert.match(as, /slot = destinoDeSoltado\(\{ partId: part\.id/);                                   // la vista previa también
  assert.match(as, /function alSoltar\(e\) \{\s*ocultarVistaPrevia\(\);/);
  assert.match(as, /function pintar\(\) \{\s*cacheDesfase\.clear\(\);\s*ocultarVistaPrevia\(\);/);
  assert.match(as, /ocultarVistaPrevia\(\); fantasma\.dispose\(\); guiaEl\?\.remove\(\)/);
  assert.match(as, /ondragend: ocultarVistaPrevia/);
  assert.match(as, /onmouseenter: \(\) => previsualizarVariante\(p, slot\)/);
  assert.match(as, /onfocus: \(\) => previsualizarVariante\(p, slot\)/);
  assert.match(as, /id: 'guia-colocacion', role: 'status', 'aria-live': 'polite'/);
  // la silueta no se puede seleccionar ni toca el ensamblaje
  assert.match(gh, /isPickable = false/);
  assert.doesNotMatch(gh + pv, /assembly|localStorage|\.place\(|\.remove\(/);
});

test('CSS: el texto de la guía va abajo y centrado; la cabecera no desborda y los pasos se compactan en anchos medios', () => {
  const css = readFileSync(new URL('../../src/styles/nautilus.css', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  assert.match(css, /#guia-colocacion \{\s*position:absolute; z-index:6; bottom:12px; left:12px; right:12px; margin:0 auto; width:max-content;/);
  assert.match(css, /#guia-colocacion\[data-estado="error"\]/);
  // las reglas anti-desborde ya no están limitadas a ≤900 px
  assert.match(css, /\n#contenido, #barra, \.nx-header-actions \{ min-width:0; max-width:100%; \}/);
  assert.match(css, /@media \(max-width:1180px\) \{ #pasos \.paso:not\(\.activo\) > span:not\(\.paso-num\) \{ display:none; \} \}/);
  assert.match(main, /class: 'paso', title: `Paso \$\{n\}:/); // al compactar, la etiqueta sigue disponible como título
});
