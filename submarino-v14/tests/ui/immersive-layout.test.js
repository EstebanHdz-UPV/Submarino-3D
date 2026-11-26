import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../../src/main.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../../src/styles/nautilus.css', import.meta.url), 'utf8');

test('el modo inmersivo ofrece controles flotantes para menú y salida', () => {
  assert.match(html, /id="controles-inmersivos"/);
  assert.match(html, /id="btn-menu-inmersivo"/);
  assert.match(html, /id="btn-cerrar-menu-inmersivo"/);
  assert.match(html, /id="btn-salir-inmersivo"/);
  assert.match(main, /btnMenuInmersivo\?\.addEventListener\('click'/);
  assert.match(main, /btnSalirInmersivo\?\.addEventListener\('click'/);
});

test('la navegación lateral se puede volver a abrir durante pantalla completa', () => {
  assert.match(main, /menu-inmersivo-abierto/);
  assert.match(css, /#app\.modo-pantalla-completa\.menu-inmersivo-abierto > #sidebar/);
  assert.match(main, /aria-expanded/);
});

test('el redimensionamiento del motor se agrupa ante cambios de viewport', () => {
  assert.match(main, /const solicitarResize = \(\) =>/);
  assert.match(main, /new ResizeObserver\(solicitarResize\)/);
  assert.match(main, /addEventListener\('orientationchange', solicitarResize/);
  assert.match(main, /visualViewport\?\.addEventListener\('resize', solicitarResize/);
});

test('los estilos contemplan movimiento reducido y tamaños móviles', () => {
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /@media \(max-width:760px\)/);
  assert.match(css, /min-width:0; min-height:0/);
});
