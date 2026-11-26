// Bitácora de aprendizaje: historial de actividades, experimentos, pruebas y expediciones, con filtros y notas propias.
import { h, limpiar } from '../dom.js';
import { FASES, MAX_NOTA, filtrarEntradas, agruparPorDia, estadoTexto } from '../../trials/BitacoraAprendizaje.js';

export function BitacoraScreen(app) {
  let filtros = { fase: '', desde: '', hasta: '' };
  let confirmando = false;
  let cont = null;

  const fechaLarga = (dia) => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  const hora = (iso) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

  function pintar() {
    const todas = app.leerBitacora();
    const visibles = filtrarEntradas(todas, filtros);
    const grupos = agruparPorDia(visibles);
    const campo = (rotulo, control) => h('label', { class: 'campo-filtro' }, h('span', { class: 'pequeno tenue' }, rotulo), control);
    const selFase = h('select', { id: 'bit-fase', onchange: (e) => { filtros = { ...filtros, fase: e.target.value }; pintar(); } },
      h('option', { value: '' }, 'Todas las fases'), Object.entries(FASES).map(([k, v]) => h('option', { value: k, selected: filtros.fase === k }, `${k} · ${v}`)));
    const fecha = (id, clave) => h('input', { type: 'date', id, value: filtros[clave], onchange: (e) => { filtros = { ...filtros, [clave]: e.target.value }; pintar(); } });
    const area = h('textarea', { id: 'bit-nota', maxlength: String(MAX_NOTA), rows: '2', placeholder: 'Escribe lo que descubriste o te preguntas (máx. 280 caracteres)', 'aria-label': 'Nueva nota de la bitácora' });
    area.setAttribute('maxlength', String(MAX_NOTA));
    // append nativo no aplana arreglos ni ignora null: se aplana y filtra antes
    limpiar(cont).append(...[
      h('h2', {}, 'Bitácora de aprendizaje'),
      h('p', { class: 'tenue' }, 'Aquí quedan tus actividades completadas, experimentos, cuestionarios, pruebas, expediciones, misiones y descubrimientos. Las cifras vienen de la simulación; no son mediciones reales.'),
      app.soloLectura ? null : h('div', { class: 'tarjeta' }, h('h4', {}, 'Añadir una nota'), area,
        h('button', { type: 'button', class: 'btn primario', id: 'bit-agregar', onclick: () => {
          if (!app.agregarNotaBitacora(area.value)) { app.aviso('Escribe una nota antes de guardarla.', 'error'); return; }
          app.aviso('Nota guardada en la bitácora'); pintar();
        } }, 'Guardar nota')),
      h('div', { class: 'tarjeta filtros-bitacora' }, campo('Fase', selFase), campo('Desde', fecha('bit-desde', 'desde')), campo('Hasta', fecha('bit-hasta', 'hasta')),
        (filtros.fase || filtros.desde || filtros.hasta) ? h('button', { type: 'button', class: 'btn secundario', onclick: () => { filtros = { fase: '', desde: '', hasta: '' }; pintar(); } }, 'Quitar filtros') : null),
      h('p', { class: 'pequeno', role: 'status' }, todas.length ? `Mostrando ${visibles.length} de ${todas.length} entrada(s).` : ''),
      !todas.length ? h('div', { class: 'tarjeta' }, h('p', { class: 'tenue' }, 'Todavía no hay entradas. Completa una actividad de la Ruta STEAM, un cuestionario, una prueba o una expedición, o escribe una nota.')) : null,
      todas.length && !visibles.length ? h('div', { class: 'tarjeta' }, h('p', { class: 'tenue' }, 'Ninguna entrada coincide con los filtros.')) : null,
      grupos.map((g) => h('section', { class: 'tarjeta bitacora-dia', 'aria-label': fechaLarga(g.dia) },
        h('h4', {}, fechaLarga(g.dia)),
        h('ul', { class: 'bitacora-lista' }, g.entradas.map((e) => h('li', { class: 'bitacora-entrada' },
          h('div', { class: 'bitacora-cab' }, h('span', { class: 'etiqueta-fase' }, `${e.fase} · ${FASES[e.fase]}`), h('span', { class: 'tenue pequeno' }, hora(e.t)),
            h('span', { class: 'estado-' + (e.exito === true ? 'ok' : e.exito === false ? 'mal' : 'neutro') }, estadoTexto(e.exito))),
          h('strong', {}, e.titulo), e.resultado ? h('p', { class: 'pequeno' }, e.resultado) : null))))),
      todas.length && !app.soloLectura ? h('div', { class: 'acciones' },
        h('button', { type: 'button', class: 'btn secundario', id: 'bit-borrar', onclick: () => {
          if (!confirmando) { confirmando = true; pintar(); return; }
          confirmando = false; app.borrarBitacora(); app.aviso('Bitácora borrada'); pintar();
        } }, confirmando ? 'Pulsa de nuevo para confirmar el borrado' : 'Borrar bitácora'),
        confirmando ? h('span', { class: 'tenue pequeno', role: 'status' }, ' Esta acción no se puede deshacer.') : null) : null].flat(Infinity).filter(Boolean));
  }

  return {
    async mount() {
      app.mostrarEscena(false);
      confirmando = false;
      cont = h('section', { class: 'pantalla' });
      limpiar(app.panel).append(cont);
      pintar();
    },
    unmount() { cont = null; }
  };
}
