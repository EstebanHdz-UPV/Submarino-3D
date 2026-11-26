import { h, limpiar } from '../dom.js';
import { icono } from '../Icons.js';
import { BookViewer } from '../../books/BookViewer.js';

export function BooksScreen(app) {
  const { t } = app;
  let activo = 'piezas';
  return {
    async mount() {
      app.mostrarEscena(false);
      const cont = h('div', {});
      const destino = app.libroDestino; app.libroDestino = null; // enlace directo desde el ensamblaje, las pruebas o los resultados
      if (destino && app.datos.books[destino.libro]) activo = destino.libro;
      let primeraVez = true;
      const pintar = () => {
        limpiar(cont);
        const libro = app.datos.books[activo];
        const visor = new BookViewer(libro, { alIrA: (r) => app.go(r) });
        cont.append(h('div', { class: 'tabs' },
          h('button', { class: 'tab' + (activo === 'piezas' ? ' activo' : ''), onclick: () => { activo = 'piezas'; pintar(); } }, icono('pieza', 18), ' ', t('libros.piezas', 'Libro 1 · Piezas y ensamblaje')),
          h('button', { class: 'tab' + (activo === 'materiales' ? ' activo' : ''), onclick: () => { activo = 'materiales'; pintar(); } }, icono('libro', 18), ' ', t('libros.materiales', 'Libro 2 · Materiales')),
          app.datos.books.ciencia ? h('button', { class: 'tab' + (activo === 'ciencia' ? ' activo' : ''), onclick: () => { activo = 'ciencia'; pintar(); } }, icono('libro', 18), ' ', t('libros.ciencia', 'Libro 3 · Ciencia y matemáticas')) : null),
          h('h2', {}, libro.titulo), visor.el);
        if (primeraVez && destino?.pagina) visor.irATitulo(destino.pagina);
        primeraVez = false;
      };
      pintar();
      limpiar(app.panel).append(h('section', { class: 'pantalla' }, cont));
    },
    unmount() {}
  };
}
