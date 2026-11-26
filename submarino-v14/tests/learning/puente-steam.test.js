import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONCEPTOS, POR_TIPO, conceptosDeTipo, enlaceLibro1, lecturaDelDiseno, cargarConceptos, registrarConcepto, normalizarConceptos } from '../../src/modules/learning/PuenteSteam.js';

const leer = (r) => JSON.parse(readFileSync(new URL(r, import.meta.url), 'utf8').replace(/^﻿/, ''));
const l1 = leer('../../data/books/libro-piezas.json'), l3 = leer('../../data/books/libro-ciencia.json'), partes = leer('../../data/parts.json');
const titulos = (l) => new Set(l.paginas.map((p) => p.titulo));
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('Libro 3: estructura completa y cubre las cinco dimensiones STEAM', () => {
  assert.match(l3.titulo, /Libro 3/); assert.ok(l3.paginas.length >= 8);
  for (const p of l3.paginas) { assert.ok(p.titulo && p.parrafos?.length && p.dimension, p.titulo); for (const x of p.pruebalo ?? []) assert.ok(['ensamblaje', 'pruebas', 'resultados', 'ruta', 'libros'].includes(x.ruta), x.ruta); }
  const dims = l3.paginas.map((p) => p.dimension).join('');
  for (const d of 'MSTEA') assert.ok(dims.includes(d), `falta la dimensión ${d}`);
  assert.equal(new Set(l3.paginas.map((p) => p.titulo)).size, l3.paginas.length);
});
test('todo enlace a un capítulo apunta a una página que existe', () => {
  const t3 = titulos(l3), t1 = titulos(l1);
  for (const c of Object.values(CONCEPTOS)) { assert.equal(c.libro.id, 'ciencia'); assert.ok(t3.has(c.libro.pagina), `Libro 3 sin «${c.libro.pagina}»`); }
  for (const [tipo, e] of Object.entries(POR_TIPO)) { for (const id of e.conceptos) assert.ok(CONCEPTOS[id], `${tipo}→${id}`); if (e.libro1) assert.ok(t1.has(e.libro1), `Libro 1 sin «${e.libro1}»`); }
});
test('todos los tipos de pieza del catálogo tienen un concepto asociado', () => {
  const sin = partes.tipos.filter((t) => !POR_TIPO[t]);
  assert.deepEqual(sin, [], `tipos sin concepto: ${sin}`);
  assert.deepEqual(conceptosDeTipo('inexistente'), []); assert.equal(enlaceLibro1('lastre').pagina, 'Tanque de lastre');
});
test('lectura del diseño usa las cifras reales y avisa cuando conviene revisar', () => {
  assert.deepEqual(lecturaDelDiseno({ casco: null }), []);
  const bien = lecturaDelDiseno({ casco: {}, flotabilidadNetaKg: 150, volumenEnvolventeM3: 2, masaSecaKg: 1900, bgM: 0.12, profundidadDisenoM: 400, profundidadColapsoM: 600, limitante: 'Casco', autonomiaCrucero: { horas: 5 } });
  assert.deepEqual(bien.map((x) => x.estado), ['ok', 'ok', 'ok', 'info']);
  assert.match(bien[0].texto, /150 kg/); assert.match(bien[2].texto, /1[.,]50/);
  const mal = lecturaDelDiseno({ casco: {}, flotabilidadNetaKg: -20, bgM: -0.1, profundidadDisenoM: 400, profundidadColapsoM: 440 });
  assert.deepEqual(mal.map((x) => x.estado), ['revisar', 'revisar', 'revisar']);
  assert.equal(lecturaDelDiseno({ casco: {} }).length, 0);
});
test('progreso de conceptos: persistencia validada', () => {
  const a = mem(); registrarConcepto(a, 'presion'); registrarConcepto(a, 'presion'); registrarConcepto(a, 'nope');
  assert.deepEqual(cargarConceptos(a), { vistos: { presion: { n: 2 } } });
  a.setItem('nautilus.conceptos', '{mal'); assert.deepEqual(cargarConceptos(a), { vistos: {} });
  assert.deepEqual(normalizarConceptos({ vistos: { presion: { n: -4 }, x: {} } }), { vistos: { presion: { n: 1 } } });
});
test('cableado: Config carga el Libro 3 como opcional, BooksScreen y Ensamblaje lo usan', () => {
  const src = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');
  assert.match(src('../../src/core/Config.js'), /bookScience/); assert.match(src('../../manifest.json'), /libro-ciencia\.json/);
  assert.match(src('../../src/modules/ui/screens/BooksScreen.js'), /app\.libroDestino/); assert.match(src('../../src/modules/books/BookViewer.js'), /irATitulo/);
  assert.match(src('../../src/modules/ui/screens/AssemblyScreen.js'), /aprendeEnsamblando\(\), estadisticas\(\)/); assert.match(src('../../src/main.js'), /abrirLibro\(libro, pagina\)/);
});
