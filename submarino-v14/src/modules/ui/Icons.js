// Iconos SVG (assets/icons/*.svg): para el DOM (<img>) y para el HUD en Canvas 2D (Image).
import { h } from './dom.js';
const cache = new Map();
export const icono = (nombre, tam = 20, clase = 'icono') => h('img', { src: `assets/icons/${nombre}.svg`, alt: '', width: tam, height: tam, class: clase, draggable: 'false' });
export function imagen(nombre) {
  if (!cache.has(nombre)) { const i = new Image(); i.src = `assets/icons/${nombre}.svg`; cache.set(nombre, i); }
  return cache.get(nombre);
}
/** Una imagen rota (archivo ausente) tiene complete = true pero ancho 0: dibujarla lanza una excepción. */
export const imagenLista = (im) => !!im && im.complete && im.naturalWidth > 0;
/** Dibuja un icono si está disponible; si falta o falla, simplemente no se dibuja. */
export function dibujarIcono(g, nombre, x, y, w, h) {
  const im = imagen(nombre);
  if (!imagenLista(im)) return false;
  try { g.drawImage(im, x, y, w, h); return true; } catch { return false; }
}
export const precargar = (nombres) => nombres.forEach(imagen);
