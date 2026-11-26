import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import { seccionesEsfuerzo, esfuerzoMembranaPa } from '../../physics/HullStress.js';
import { presionManometricaPa } from '../../physics/Pressure.js';
import { entornoDe } from '../../trials/TrialRunner.js';
import { crearDatosTrazadoSvg } from '../stress/SvgStressTrace.js';


const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== null) node.textContent = String(text);
  return node;
}

/** Dibuja el perfil del casco y sus secciones coloreadas con la razón de esfuerzo. */
function renderTrazadoSvg(casco, razones, profundidadM) {
  const data = crearDatosTrazadoSvg(casco, razones);
  const svg = svgEl('svg', { viewBox: `0 0 ${data.width} ${data.height}`, class: 'stress-svg', role: 'img', 'aria-label': `Mapa de esfuerzo a ${profundidadM} metros` });
  svg.append(svgEl('title', {}, `Trazado de esfuerzo del casco a ${profundidadM} m`));
  svg.append(svgEl('text', { x: 40, y: 18, class: 'stress-svg-label' }, 'POPA'));
  svg.append(svgEl('text', { x: 680, y: 18, 'text-anchor': 'end', class: 'stress-svg-label' }, 'PROA'));
  if (casco.forma === 'esfera') {
    const ratio = Math.max(...razones);
    const segment = data.segmentos.reduce((best, item) => item.ratio > best.ratio ? item : best, data.segmentos[0]);
    svg.append(svgEl('circle', { cx: 360, cy: 98, r: 66, fill: segment.color, stroke: '#dce7f5', 'stroke-width': 3 }));
    svg.append(svgEl('circle', { cx: 360, cy: 98, r: 73, fill: 'none', stroke: '#8ca3bd', 'stroke-width': 1.5 }));
    svg.append(svgEl('text', { x: 360, y: 185, 'text-anchor': 'middle', class: 'stress-svg-label' }, `Esfera · ${(ratio * 100).toFixed(1)} %`));
  } else {
    svg.append(svgEl('rect', { x: 38, y: 48, width: 684, height: 100, rx: 48, fill: '#182b40', stroke: '#8ca3bd', 'stroke-width': 2 }));
    const group = svgEl('g', { 'clip-path': 'url(#stressHullClip)' });
    const defs = svgEl('defs');
    const clip = svgEl('clipPath', { id: 'stressHullClip' });
    clip.append(svgEl('rect', { x: 39, y: 49, width: 682, height: 98, rx: 47 }));
    defs.append(clip); svg.append(defs);
    for (const segment of data.segmentos) {
      const rect = svgEl('rect', { x: segment.x, y: 50, width: segment.width, height: 96, fill: segment.color, stroke: '#ffffff', 'stroke-opacity': 0.28, 'stroke-width': 0.7 });
      rect.append(svgEl('title', {}, `Sección ${segment.index}: ${(segment.ratio * 100).toFixed(1)} % del límite`));
      group.append(rect);
    }
    svg.append(group);
    svg.append(svgEl('path', { d: 'M 48 98 H 712', stroke: '#ffffff', 'stroke-opacity': 0.45, 'stroke-dasharray': '5 5' }));
  }
  svg.append(svgEl('text', { x: 40, y: 174, class: 'stress-svg-label' }, '0 %'));
  svg.append(svgEl('text', { x: 680, y: 174, 'text-anchor': 'end', class: 'stress-svg-label' }, `Máx. ${(data.maxRatio * 100).toFixed(1)} %`));
  return svg;
}

export function StressScreen(app) {
  const { t } = app;
  let cont;
  return {
    async mount() {
      app.mostrarEscena(true, 'taller');
      const r = app.resultado;
      const world = app.worldEfectivo();
      const env = r ? r.env : entornoDe({ temperaturaC: 15 }, app.settings);
      const st = app.assembly.stats(world, env);
      cont = h('section', { class: 'pantalla compacta' });
      limpiar(app.panel).append(cont);
      await app.refrescarVista();
      app.view.setCascoAlpha(1);
      if (!st.casco) { cont.append(h('h2', {}, t('est.titulo', 'Estrés estructural')), h('p', { class: 'tenue' }, t('ens.sincasco', 'Coloca un casco para ver las estadísticas.'))); return; }
      const maxD = Math.ceil(st.profundidadColapsoM * 1.3 / 10) * 10;
      let depth = Math.min(maxD, Math.max(0, Math.round(r ? r.resumen.profundidadMaxM : st.profundidadDisenoM * 0.5)));
      const info = h('div', { class: 'tarjeta' }), msg = h('div', { class: 'mensaje-est' });
      const trace = h('div', { class: 'tarjeta stress-svg-card', role: 'img', 'aria-label': 'Trazado SVG longitudinal de esfuerzo del casco' });
      const slider = h('input', { type: 'range', min: 0, max: maxD, step: 5, value: depth, oninput: (e) => { depth = Number(e.target.value); actualizar(); } });
      function actualizar() {
        const razones = seccionesEsfuerzo(st.casco, st.casco.colapso, world, env, depth, 12);
        app.fx.mostrarMapa(st.casco, razones, app.view.root);
        limpiar(trace).append(renderTrazadoSvg(st.casco, razones, depth));
        const rmax = Math.max(...razones);
        const dP = presionManometricaPa(world, env, depth);
        const sf = dP > 0 ? st.casco.colapso / dP : Infinity;
        limpiar(info).append(h('h4', {}, `${t('est.profundidad', 'Profundidad analizada')}: ${depth} m`), slider,
          h('div', { class: 'fila-stat' }, h('span', {}, t('est.presion', 'Presión manométrica')), h('strong', {}, `${fmt(dP / 101325, 1)} atm`)),
          h('div', { class: 'fila-stat' }, h('span', {}, t('est.esfuerzo', 'Esfuerzo de membrana')), h('strong', {}, `${fmt(esfuerzoMembranaPa(st.casco, world, env, depth) / 1e6, 0)} MPa`)),
          h('div', { class: 'fila-stat' }, h('span', {}, t('est.razon', 'Esfuerzo máximo / colapso')), h('strong', {}, `${fmt(rmax * 100, 0)} %`)),
          h('div', { class: 'fila-stat' }, h('span', {}, t('est.sf', 'Factor de seguridad (casco)')), h('strong', {}, Number.isFinite(sf) ? fmt(sf, 2) : '—')),
          h('div', { class: 'fila-stat' }, h('span', {}, t('est.modo', 'Modo de falla')), h('strong', {}, st.casco.modo === 'pandeo' ? 'pandeo elástico' : 'fluencia')));
        const falla = rmax >= 1, aviso = !falla && sf < st.factorSeguridad;
        limpiar(msg).append(icono(falla || aviso ? 'alerta' : 'ok', 26), h('div', {},
          h('strong', { class: falla ? 'texto-error' : aviso ? 'texto-aviso' : 'texto-ok' }, falla ? t('est.falla', 'Falla detectada') : aviso ? t('est.limite', 'Por debajo del factor de seguridad') : t('est.sinfallas', 'Sin fallas detectadas')),
          h('p', { class: 'tenue pequeno' }, falla ? t('est.falla.txt', 'El casco colapsaría a esta profundidad.') : aviso ? t('est.limite.txt', 'El casco resiste, pero con poco margen.') : t('est.sinfallas.txt', 'El casco soporta las cargas aplicadas.'))));
      }
      cont.append(h('h2', {}, t('est.titulo', 'Estrés estructural')),
        h('p', { class: 'tenue' }, t('est.sub', 'Se aplican cargas para verificar la resistencia del casco.')),
        h('div', { class: 'leyenda' }, h('span', {}, t('est.bajo', 'Bajo')), h('div', { class: 'gradiente' }), h('span', {}, t('est.alto', 'Alto'))),
        info, trace, msg,
        h('p', { class: 'tenue pequeno' }, t('est.nota', 'Modelo simplificado por secciones (fluencia y pandeo), no es un análisis de elementos finitos.')),
        h('div', { class: 'acciones' },
          h('button', { class: 'btn secundario', onclick: () => app.go('pruebas') }, '← ', t('comun.atras', 'Atrás')),
          h('button', { class: 'btn primario', onclick: () => app.go('resultados') }, t('comun.siguiente', 'Siguiente'), ' →')));
      actualizar();
    },
    unmount() { app.fx.limpiar(); }
  };
}
