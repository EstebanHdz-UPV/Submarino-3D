import { h, limpiar } from '../dom.js';
import { densidadAgua } from '../../physics/Pressure.js';
import { PERFILES, ORDEN, eleccion, guardarEleccion, perfilId, detectar } from '../../../core/Calidad.js';

import { cargarMisiones, CLAVE_MISIONES } from '../../trials/Misiones.js';
import { cargarDescubrimientos, CLAVE_DESCUBRIMIENTOS, DESCUBRIMIENTOS } from '../../trials/Descubrimientos.js';

const almacen = () => { try { return localStorage; } catch { return null; } };
/** Resumen del progreso de exploración guardado en este navegador (misiones y descubrimientos). */
export function resumenProgresoExploracion(alm = almacen()) {
  const m = Object.keys(cargarMisiones(alm).completadas).length, d = Object.keys(cargarDescubrimientos(alm).vistos).length;
  return { misiones: m, descubrimientos: d, total: DESCUBRIMIENTOS.length };
}
export function borrarProgresoExploracion(alm = almacen()) { try { alm?.removeItem(CLAVE_MISIONES); alm?.removeItem(CLAVE_DESCUBRIMIENTOS); return true; } catch { return false; } }

const CLIMAS = [['tranquilo', 'Tranquilo', 0], ['suave', 'Corriente suave', 0.3], ['fuerte', 'Corriente fuerte', 0.8]];
const GRAVEDADES = [[9.81, '9,81 m/s² (estándar)'], [9.78, '9,78 m/s² (ecuador)'], [9.83, '9,83 m/s² (polos)']];

export function SettingsScreen(app) {
  const { t } = app;
  let borrador, confirmaBorrado = false;
  const progresoExploracion = () => {
    const r = resumenProgresoExploracion();
    return h('div', { class: 'tarjeta', id: 'tarjeta-progreso-exploracion' }, h('h4', {}, 'Progreso de exploración'),
      h('p', { class: 'tenue' }, `Misiones cumplidas: ${r.misiones} · Descubrimientos: ${r.descubrimientos}/${r.total}. Se guardan solo en este navegador.`),
      h('button', { class: 'btn secundario', id: 'borrar-progreso-exploracion', disabled: !!app.soloLectura || !(r.misiones || r.descubrimientos),
        onclick: () => { if (!confirmaBorrado) { confirmaBorrado = true; pantalla.mount(); return; } confirmaBorrado = false; borrarProgresoExploracion(); app.aviso('Progreso de exploración borrado'); pantalla.mount(); } },
      confirmaBorrado ? 'Pulsa de nuevo para confirmar el borrado' : 'Borrar progreso de exploración'));
  };
  const sel = (opciones, valor, onchange) => h('select', { onchange: (e) => onchange(e.target.value) },
    opciones.map(([v, txt]) => h('option', { value: v, selected: String(v) === String(valor) }, txt)));
  const toggle = (etiqueta, clave) => h('label', { class: 'toggle' }, h('span', {}, etiqueta),
    h('input', { type: 'checkbox', checked: borrador[clave], onchange: (e) => { borrador[clave] = e.target.checked; } }));

  const pantalla = {
    async mount() {
      app.mostrarEscena(false);
      borrador = { ...app.settings };
      let calidad = eleccion(); const detectada = PERFILES[detectar()].nombre;
      const ayudaCal = h('p', { class: 'tenue pequeno' });
      const pintarAyuda = () => { ayudaCal.textContent = calidad === 'auto' ? `Elegida según tu equipo: ${detectada}. Si va lento, baja la calidad.` : PERFILES[calidad].ayuda; };
      pintarAyuda();
      const rho = densidadAgua({ ...app.datos.physics, modoSimplificado: true }, { tipoAgua: borrador.tipoAgua }, 0);
      const dens = h('strong', {}, `${rho.toFixed(0)} kg/m³`);
      limpiar(app.panel).append(h('section', { class: 'pantalla' },
        h('h2', {}, t('config.titulo', 'Configuración de la simulación')),
        h('p', { class: 'tenue' }, t('config.sub', 'Ajusta los parámetros generales del entorno.')),
        h('div', { class: 'grid3' },
          h('div', { class: 'tarjeta' }, h('h4', {}, t('config.entorno', 'Entorno')),
            h('label', {}, t('config.agua', 'Tipo de agua'),
              sel(Object.entries(app.datos.physics.agua).map(([k, a]) => [k, a.nombre]), borrador.tipoAgua, (v) => { borrador.tipoAgua = v; dens.textContent = `${densidadAgua({ ...app.datos.physics, modoSimplificado: true }, { tipoAgua: v }, 0).toFixed(0)} kg/m³`; })),
            h('label', {}, t('config.clima', 'Clima'), sel(CLIMAS.map(([k, n]) => [k, n]), borrador.clima, (v) => { borrador.clima = v; }))),
          h('div', { class: 'tarjeta' }, h('h4', {}, t('config.fisicos', 'Parámetros físicos')),
            h('label', {}, t('config.gravedad', 'Gravedad'), sel(GRAVEDADES, borrador.gravedad, (v) => { borrador.gravedad = Number(v); })),
            h('p', { class: 'tenue' }, t('config.densidad', 'Densidad del agua (superficie):'), ' ', dens)),
          h('div', { class: 'tarjeta' }, h('h4', {}, t('config.opciones', 'Opciones')),
            toggle(t('config.malla', 'Mostrar malla'), 'mostrarMalla'),
            toggle(t('config.datos', 'Mostrar datos (HUD)'), 'mostrarDatos'),
            toggle(t('config.simplificado', 'Modo simplificado'), 'modoSimplificado'),
            h('p', { class: 'tenue pequeno' }, t('config.simpl.ayuda', 'El modo simplificado usa densidad constante y sin variación con la profundidad.'))),
          progresoExploracion(),
          h('div', { class: 'tarjeta', id: 'tarjeta-graficos' }, h('h4', {}, 'Gráficos'),
            h('label', {}, 'Calidad gráfica', sel([['auto', `Automática (${detectada})`], ...ORDEN.map((k) => [k, PERFILES[k].nombre])], calidad, (v) => { calidad = v; pintarAyuda(); })),
            ayudaCal,
            h('p', { class: 'tenue pequeno' }, `En uso ahora: ${PERFILES[perfilId()].nombre}. Baja = texturas 512 px, sin sombras ni reflejos; Media = texturas 1K y sombras simples; Alta = texturas 2K, sombras en cascada y rayos de sol; Ultra = resolución nativa y sombras 4K. Al cambiarla, el simulador se recarga.`),
            h('button', { class: 'btn secundario', onclick: () => { if (calidad === eleccion()) { app.aviso('Esa calidad ya está activa'); return; } guardarEleccion(calidad); app.aviso('Aplicando la nueva calidad gráfica…'); setTimeout(() => location.reload(), 700); } }, 'Aplicar calidad y recargar'))),
        h('div', { class: 'acciones' },
          h('button', { class: 'btn primario', disabled: !!app.soloLectura, onclick: () => { app.guardarAjustes(borrador); app.aviso(t('config.guardado', 'Cambios guardados')); } }, t('config.guardar', 'Guardar cambios')),
          h('button', { class: 'btn secundario', disabled: !!app.soloLectura, onclick: () => { app.guardarAjustes(null); this.mount(); } }, t('config.restablecer', 'Restablecer')),
          h('button', { class: 'btn secundario', onclick: () => app.slog.exportJSON() }, t('config.exportar.slog', 'Exportar SLog')),
          h('button', { class: 'btn secundario', onclick: () => app.telemetry.exportJSONL() }, t('config.exportar.tel', 'Exportar telemetría')))));
    },
    unmount() {}
  };
  return pantalla;
}
export { CLIMAS };
