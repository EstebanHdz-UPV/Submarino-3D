import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/styles/nautilus.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');

test('en pantalla completa los controles esenciales bajan debajo de la barra inmersiva', () => {
  for (const id of ['#btn-hud', '#btn-ajustes-piloto', '#btn-pausa'])
    assert.match(css, new RegExp(`#app\\.modo-pantalla-completa ${id}[^{]*\\{[^}]*top:\\s*\\d+px`), id);
  assert.match(css, /#app\.modo-pantalla-completa #ajustes-piloto \{ top:104px/);
});

test('el cajón del menú en pantallas pequeñas tiene cierre propio, fondo tocable y Escape', () => {
  assert.match(css, /#app:not\(\.sidebar-oculto\):not\(\.modo-pantalla-completa\) \.nx-close-immersive \{ display:inline-flex/);
  assert.match(main, /const cajonAbierto = /);
  assert.match(main, /e\.target === appRoot && cajonAbierto\(\)/);
  assert.match(main, /e\.code === 'Escape' && cajonAbierto\(\)/);
  // cerrar el cajón no debe tocar la preferencia guardada
  const cerrar = main.match(/const cerrarCajon = [^\n]*/)[0];
  assert.doesNotMatch(cerrar, /localStorage/);
});

test('pantalla completa sigue redimensionando Babylon y el HUD', () => {
  assert.match(main, /requestAnimationFrame\(\(\) => \{ sm\.resize\(\); hud\.resize\(\); \}\)/);
});
