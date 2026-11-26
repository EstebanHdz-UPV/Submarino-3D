import { h, limpiar, fmt } from '../dom.js';
import { icono } from '../Icons.js';
import { consecuencias } from '../../submarine/MissingParts.js';
import { puntoBajoPuntero, posRelDesdePuntero } from '../PlacementDrop.js';
import { PhysicsModule } from '../../physics/PhysicsModule.js';
import { entornoDe } from '../../trials/TrialRunner.js';
import { diagnosticarEnsamblaje, ejecutarPruebaFisica } from '../../submarine/AssemblyDiagnostics.js';
import { progresoEnsamblaje, fichaComponente, sugerenciaError } from '../../submarine/AssemblyGuide.js';
import { AssemblyHistory } from '../../submarine/AssemblyHistory.js';
import { revisarUbicacion, zonaEfectiva } from '../../submarine/Ubicacion.js';
import { evaluarColocacion } from '../../submarine/PlacementPreview.js';
import { semiextensiones, relAMetros, metrosARel, resolverPosicion, obstaculos, zonaDeSlot, posicionesVisuales } from '../../submarine/Placement.js';
import { FantasmaColocacion } from '../PlacementGhost.js';
import { FIJAS, usaTitan } from '../../scene/Titan.js';
import { CONCEPTOS, conceptosDeTipo, enlaceLibro1, lecturaDelDiseno, cargarConceptos, registrarConcepto } from '../../learning/PuenteSteam.js';

const TIPO_LABEL = {
  casco: 'Cascos', propulsion: 'Propulsión', lastre: 'Tanques de lastre', cabina: 'Cabinas y domos',
  aletas: 'Aletas', torre: 'Torres', bateria: 'Baterías', lastreFijo: 'Pesos de compensación',
  flotabilidad: 'Flotabilidad', focos: 'Iluminación', sonar: 'Sonar', controles: 'Timón y navegación', periscopio: 'Periscopios', portillas: 'Portillas', escotilla: 'Escotillas', robot: 'Robots y herramientas'
};
const TIPO_COLOR = { casco: '#91a8c2', propulsion: '#50b8d8', lastre: '#d99a45', cabina: '#7cc7e8', aletas: '#7b9bd0', torre: '#a2b1c2', bateria: '#71c78c', lastreFijo: '#c1a16c', flotabilidad: '#e2cb68', focos: '#f3d77b', sonar: '#d58c8c', controles: '#a6b8ca', periscopio: '#8ea9bf', portillas: '#71b9cc', escotilla: '#c3a477', robot: '#f0a020' };

function miniatura(pieza, nombre = '', indiceVariante = null) {
  // Miniatura vectorial individual: la silueta depende de la categoría y cada
  // variante utiliza su propio identificador para cambiar forma, proporciones y detalles.
  const part = typeof pieza === 'object' && pieza ? pieza : { tipo: pieza, nombre };
  const tipo = part.tipo || 'sonar';
  const id = String(part.id || part.nombre || nombre || tipo);
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const variant = Number.isInteger(indiceVariante) ? ((indiceVariante % 8) + 8) % 8 : seed % 8;
  const c = TIPO_COLOR[tipo] || '#8eb5d8';
  const w = 48 + (variant % 4) * 5;
  const hgt = 20 + ((variant * 3) % 5) * 3;
  const x = 48 - w / 2;
  let body = '';
  const stroke = '#e7f3ff';
  if (tipo === 'casco') {
    const r = part.forma === 'esfera' ? 25 + variant % 3 * 2 : 8 + variant % 4 * 2;
    body = part.forma === 'esfera'
      ? `<circle cx="48" cy="38" r="${r}"/><path d="M${48 - r + 5} 38h${(r - 5) * 2}" fill="none" stroke="${stroke}" stroke-width="2"/><path d="M48 ${38 - r + 4}v${(r - 4) * 2}" fill="none" stroke="${stroke}" stroke-width="1.5"/>`
      : `<rect x="${x}" y="${38 - hgt / 2}" width="${w}" height="${hgt}" rx="${r}"/><path d="M${x + 8} ${38 - hgt / 2 + 2}v${hgt - 4}M${x + w - 8} ${38 - hgt / 2 + 2}v${hgt - 4}" stroke="${stroke}" stroke-width="2" fill="none"/><path d="M${x + 14} 38h${w - 28}" stroke="${stroke}" stroke-width="1.5"/>`;
  } else if (tipo === 'propulsion') {
    const blades = 3 + variant % 4;
    const bladePaths = Array.from({ length: blades }, (_, i) => `<path d="M76 38 Q${82 + variant} ${25 + i * 2} ${88 + variant} ${18 + i * 3} Q${84 + variant} 38 76 38Z" transform="rotate(${i * 360 / blades} 76 38)"/>`).join('');
    body = `<rect x="${x}" y="27" width="${w - 12}" height="22" rx="${5 + variant % 4}"/><path d="M${x + 8} 30v16M${x + 16} 30v16" stroke="${stroke}" stroke-width="2"/><circle cx="76" cy="38" r="7"/><g>${bladePaths}</g>`;
  } else if (tipo === 'lastre') {
    body = `<rect x="${x + 5}" y="${23 - variant % 3}" width="${w - 10}" height="${30 + variant % 4 * 3}" rx="${4 + variant % 4}"/><path d="M${x + 10} 31h${w - 20}M${x + 10} 43h${w - 20}" stroke="${stroke}" stroke-width="2"/><path d="M${48 - 8} 20v-5h16v5" fill="none" stroke="${stroke}" stroke-width="2"/><circle cx="48" cy="38" r="${3 + variant % 3}" fill="${stroke}"/>`;
  } else if (tipo === 'cabina') {
    body = `<path d="M${x + 5} 52v-13a${18 + variant % 5} ${18 + variant % 5} 0 0 1 ${36 + variant % 5 * 2} 0v13Z"/><path d="M${x + 12} 38a${12 + variant % 4} ${12 + variant % 4} 0 0 1 ${24 + variant % 4 * 2} 0" fill="none" stroke="${stroke}" stroke-width="3"/><path d="M48 18v-5M${x + 8} 52h${w - 16}" stroke="${stroke}" stroke-width="2"/>`;
  } else if (tipo === 'aletas') {
    body = `<path d="M48 39L${x + 2} ${16 + variant % 5 * 2}l${10 + variant % 4} 34 28 5 28-5 ${96 - x - 2} ${16 + variant % 5 * 2}l-${10 + variant % 4} 34Z"/><path d="M48 39v25M${x + 8} 46l16 5m48-5-16 5" fill="none" stroke="${stroke}" stroke-width="2.5"/>`;
  } else if (tipo === 'torre') {
    body = `<path d="M${x + 8} 55V35l${8 + variant % 4} -${14 + variant % 4 * 2}h${w - 32}l${8 + variant % 4} ${14 + variant % 4 * 2}v20Z"/><rect x="${48 - 8 - variant % 3}" y="26" width="${16 + variant % 3 * 2}" height="9" rx="4" fill="${stroke}"/><path d="M48 16v-5m-8 7h16" stroke="${stroke}" stroke-width="2"/>`;
  } else if (tipo === 'bateria') {
    body = `<rect x="${x + 3}" y="24" width="${w - 6}" height="30" rx="${3 + variant % 4}"/><path d="M${x + w - 3} 32h6v14h-6"/><path d="M${x + 14} 31v16m-7-8h14M${x + 34} 31v16m-7-8h14" stroke="${stroke}" stroke-width="${2 + variant % 2}" fill="none"/><path d="M${x + 12} 20h${w - 24}" stroke="${stroke}" stroke-width="2"/>`;
  } else if (tipo === 'lastreFijo') {
    body = `<path d="M${x + 3} 25h${w - 6}v27h-${w - 6}Z"/><path d="M${x + 8} 19h${w - 16}v6h-${w - 16}ZM${x + 8} 52h${w - 16}v6h-${w - 16}Z" fill="${stroke}"/><path d="M${x + 14} 32h${w - 28}m0 8h${w - 28}" stroke="#243b53" stroke-width="2"/>`;
  } else if (tipo === 'flotabilidad') {
    body = `<path d="M${x + 3} 43q${10 + variant} -${22 + variant} ${20 + variant} 0t${20 + variant} 0t${20 + variant} 0" fill="none" stroke="${c}" stroke-width="${8 + variant % 3}" stroke-linecap="round"/><path d="M${x + 5} 53q${12 + variant} -${12 + variant} ${22 + variant} 0t${22 + variant} 0" fill="none" stroke="${stroke}" stroke-width="3"/><circle cx="${x + 8}" cy="23" r="3" fill="${stroke}"/><circle cx="${x + w - 8}" cy="19" r="2" fill="${stroke}"/>`;
  } else if (tipo === 'controles') {
    body = `<rect x="18" y="34" width="60" height="23" rx="4"/><circle cx="48" cy="28" r="15" fill="none" stroke="${stroke}" stroke-width="4"/><path d="M48 13v30m-15-15h30M25 35l-5-12m51 12 5-12" stroke="${stroke}" stroke-width="2"/><circle cx="30" cy="45" r="4" fill="${stroke}"/><circle cx="42" cy="45" r="4" fill="${stroke}"/>`;;
  } else if (tipo === 'periscopio') {
    body = `<path d="M38 58V20h20v38Z"/><path d="M38 20V14h31v10H58"/><rect x="60" y="15" width="12" height="8" rx="2" fill="${stroke}"/>`;;
  } else if (tipo === 'portillas') {
    body = `<circle cx="30" cy="38" r="17"/><circle cx="30" cy="38" r="11" fill="#75c9df"/><circle cx="66" cy="38" r="17"/><circle cx="66" cy="38" r="11" fill="#75c9df"/>`;;
  } else if (tipo === 'escotilla') {
    body = `<rect x="21" y="20" width="54" height="36" rx="7"/><path d="M21 29h54M28 17v12m40-12v12" stroke="${stroke}" stroke-width="3" fill="none"/><circle cx="48" cy="41" r="9" fill="none" stroke="${stroke}" stroke-width="3"/>`;;
  } else if (tipo === 'robot') {
    const r = part.robot || 'brazo';
    if (r === 'mini-rov') body = `<rect x="18" y="16" width="60" height="42" rx="3" fill="none" stroke="${stroke}" stroke-width="2"/><rect x="30" y="26" width="36" height="24" rx="4"/><circle cx="66" cy="38" r="6" fill="#75c9df"/><circle cx="30" cy="30" r="4" fill="${stroke}"/><circle cx="30" cy="46" r="4" fill="${stroke}"/>`;
    else if (r === 'auv') body = `<rect x="14" y="30" width="62" height="16" rx="8"/><path d="M76 38l8-7v14ZM20 30l-6-8M20 46l-6 8" stroke="${stroke}" stroke-width="2"/><rect x="40" y="30" width="5" height="16" fill="#243b53"/>`;
    else if (r === 'muestreador') body = `<ellipse cx="48" cy="56" rx="26" ry="5"/>${[24, 34, 44, 54, 64].map((x) => `<rect x="${x}" y="22" width="7" height="32" rx="2" fill="#75c9df" stroke="${stroke}"/>`).join('')}`;
    else if (r === 'camara') body = `<path d="M48 12v10"/><rect x="28" y="24" width="40" height="26" rx="6"/><circle cx="62" cy="37" r="8" fill="#75c9df"/><circle cx="22" cy="28" r="4" fill="#fff5c4"/><circle cx="74" cy="28" r="4" fill="#fff5c4"/>`;
    else if (r === 'perforadora') body = `<rect x="44" y="10" width="8" height="56" fill="${stroke}"/><rect x="30" y="18" width="36" height="18" rx="3"/><path d="M48 36v26" stroke="${c}" stroke-width="6"/><path d="M42 44l12 4M42 52l12 4M42 60l12 2" stroke="${stroke}" stroke-width="2"/>`;
    else if (r === 'ctd') body = `<ellipse cx="48" cy="16" rx="28" ry="5" fill="none" stroke="${stroke}" stroke-width="2"/><ellipse cx="48" cy="60" rx="28" ry="5" fill="none" stroke="${stroke}" stroke-width="2"/>${[26, 38, 50, 62].map((x) => `<rect x="${x}" y="20" width="8" height="36" rx="3" fill="#e9eef2"/>`).join('')}`;
    else { const dos = r === 'garra-doble'; const arm = (x0, k) => `<path d="M${x0} 16v8l${16 * k} 14l${-4 * k} 16" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/><circle cx="${x0}" cy="24" r="4" fill="${stroke}"/><circle cx="${x0 + 16 * k}" cy="38" r="3.5" fill="${stroke}"/><path d="M${x0 + 12 * k} 54l-5 8M${x0 + 12 * k} 54l5 8" stroke="${stroke}" stroke-width="2.5"/>`; body = `<rect x="22" y="10" width="52" height="6" rx="2"/>` + (dos ? arm(30, 0.6) + arm(66, -0.6) : arm(40, 1)); }
  } else if (tipo === 'focos') {
    body = `<path d="M${x + 9} 22h${w - 18}v27H${x + 9}Z"/><circle cx="48" cy="35" r="${9 + variant % 4 * 2}" fill="#fff5c4"/><path d="M${x + 15} 49l-8 12h${w - 14}l-8-12" fill="#fff0ad"/><path d="M48 10v7m-20 3-4-5m44 5 4-5" stroke="#fff5c4" stroke-width="2"/>`;
  } else {
    const rings = 1 + variant % 3;
    body = `<circle cx="48" cy="38" r="${18 + variant % 4 * 2}"/><circle cx="48" cy="38" r="${10 + variant % 3 * 2}" fill="none" stroke="${stroke}" stroke-width="2.5"/>${Array.from({ length: rings }, (_, i) => `<path d="M48 ${8 + i * 3}v10M48 58v10M18 ${38 + i * 2}h10M68 ${38 + i * 2}h10" stroke="${stroke}" stroke-width="2"/>`).join('')}<circle cx="48" cy="38" r="3" fill="${stroke}"/>`;
  }
  const accent = `<path d="M8 64h80" stroke="#6d8ba8" stroke-width="1" opacity=".45"/><text x="48" y="70" text-anchor="middle" font-size="6" fill="#dceaf7" opacity=".8">${String(variant + 1).padStart(2, '0')}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 76"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#1b405f"/><stop offset="1" stop-color="#0b2034"/></linearGradient></defs><rect width="96" height="76" rx="10" fill="url(#g)"/><g fill="${c}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${body}</g>${accent}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const resumen = (p) => {
  switch (p.tipo) {
    case 'casco': return `${p.forma} · radio ${p.radioM} m · pared ${(p.espesorM * 1000).toFixed(0)} mm`;
    case 'propulsion': return `${p.empujeMaxN} N · ${(p.potenciaNominalW / 1000).toFixed(1)} kW · ${p.masaKg} kg`;
    case 'lastre': return `${p.volumenM3} m³ · ${p.masaKg} kg`;
    case 'cabina': case 'torre': return `hasta ${p.profundidadDisenoM} m · ${p.masaKg} kg`;
    case 'aletas': return `${p.areaAletasM2} m² · ${p.masaKg} kg`;
    case 'bateria': return `${p.capacidadWh / 1000} kWh · ${p.masaKg} kg`;
    case 'lastreFijo': return `${p.masaKg} kg`;
    case 'flotabilidad': return `${p.volumenM3} m³ · hasta ${p.profundidadDisenoM} m`;
    case 'focos': return `${p.consumoW} W · ${p.alcanceLuzM} m`;
    case 'sonar': return `${p.alcanceM} m · ${p.consumoW} W`;
    case 'controles': return `Timón · instrumentos de profundidad y presión · ${p.masaKg} kg`;
    case 'periscopio': return `Óptica de observación · ${p.profundidadDisenoM} m · ${p.masaKg} kg`;
    case 'portillas': return `Cristal reforzado · ${p.profundidadDisenoM} m · ${p.masaKg} kg`;
    case 'escotilla': return `Apertura animada · cierre hermético · ${p.masaKg} kg`;
    case 'robot': return `${p.consumoW} W · hasta ${p.profundidadDisenoM} m · ${p.masaKg} kg`;
    default: return '';
  }
};

export function AssemblyScreen(app) {
  const { t } = app;
  let slotSel = 'casco';
  let cont;
  let canvas;
  let dragSlot = null;
  // Vista previa de colocación (silueta 3D + texto): pieza arrastrada, último puntero y elementos auxiliares.
  let arrastrando = null, ultimoPuntero = null, rafPrevia = 0, guiaEl = null, textoGuia = '';
  const fantasma = new FantasmaColocacion(app);
  const cacheDesfase = new Map(); // desfase modelo dibujado − caja de reglas, por punto de montaje (se vacía al redibujar)

  // Historial de deshacer/rehacer (en memoria, compartido entre visitas a esta pantalla).
  const historial = (app.historialEnsamblaje ??= new AssemblyHistory());
  const instantanea = () => AssemblyHistory.instantanea(app.assembly.piezas);
  const registrar = (antes) => historial.registrar(antes, app.assembly.piezas);
  async function cambiar(fn) {
    if (app.soloLectura) {
      app.aviso('Modo solo lectura del profesor: el diseño del alumno no puede modificarse.', 'error');
      return;
    }
    const antes = instantanea();
    const r = fn();
    if (r && r.ok === false) app.aviso([r.error, sugerenciaError(r.error)].filter(Boolean).join(' '), 'error');
    else { registrar(antes); app.bus?.emit?.('diseno_cambiado', { proyecto_id: app.proyecto_id }); }
    await app.refrescarVista();
    pintar();
  }
  /** Para acciones asíncronas que reemplazan el diseño (ejemplo, restaurar, cargar archivo). */
  async function conHistorial(accion) {
    const antes = instantanea();
    await accion();
    registrar(antes);
    pintar();
  }
  async function aplicarHistorial(direccion) {
    if (app.soloLectura) return;
    const previo = instantanea();
    const estado = direccion === 'deshacer' ? historial.deshacer(previo) : historial.rehacer(previo);
    if (!estado) { app.aviso(direccion === 'deshacer' ? 'No hay nada que deshacer' : 'No hay nada que rehacer'); return; }
    app.assembly.piezas = estado;
    app.bus?.emit?.('diseno_cambiado', { proyecto_id: app.proyecto_id });
    await app.refrescarVista();
    app.aviso(direccion === 'deshacer' ? 'Cambio deshecho' : 'Cambio rehecho');
    pintar();
  }
  const alTeclado = (e) => {
    if (!(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
    if (e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); aplicarHistorial('deshacer'); }
    else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) { e.preventDefault(); aplicarHistorial('rehacer'); }
  };

  function slotLibre(tipo, preferido = slotSel, excluir = null) {
    const prefer = app.assembly.slot(preferido);
    // Primero se respeta el punto seleccionado (permite sustituir su pieza).
    if (prefer?.tipo === tipo && prefer.id !== excluir) return prefer;
    // Después se busca un punto libre de la misma categoría.
    const libre = app.assembly.slots.find(s => s.tipo === tipo && s.id !== excluir && !app.assembly.get(s.id));
    if (libre) return libre;
    // Si todos están ocupados, se devuelve uno para que el usuario pueda sustituirlo.
    return app.assembly.slots.find(s => s.tipo === tipo && s.id !== excluir) || null;
  }

  function iniciarArrastre(e, p, indice, origenSlotId = null) {
    if (app.soloLectura || !e.dataTransfer) { e.preventDefault(); return; }
    const destino = origenSlotId
      ? (slotLibre(p.tipo, slotSel, origenSlotId) || app.assembly.slot(origenSlotId))
      : slotLibre(p.tipo, slotSel);
    dragSlot = destino?.id || null;
    arrastrando = { part: p, origenId: origenSlotId };
    const payload = { partId: p.id, tipo: p.tipo, slotId: dragSlot, sourceSlotId: origenSlotId };
    e.dataTransfer.effectAllowed = origenSlotId ? 'move' : 'copy';
    e.dataTransfer.setData('application/x-submarine-part', JSON.stringify(payload));
    // text/plain mantiene compatibilidad con navegadores que filtran MIME personalizados.
    e.dataTransfer.setData('text/plain', JSON.stringify(payload));
    const img = e.currentTarget?.querySelector?.('img');
    if (img && e.dataTransfer.setDragImage) {
      // La imagen original ya está cargada y visible: evita que el navegador
      // sustituya el arrastre por el texto del botón o por una miniatura vacía.
      const rect = img.getBoundingClientRect();
      e.dataTransfer.setDragImage(img, Math.max(1, rect.width / 2), Math.max(1, rect.height / 2));
    }
  }

  function listaSlots() {
    return h('div', { class: 'lista-piezas' }, app.assembly.slots.map((s) => {
      const puesto = app.assembly.get(s.id);
      const part = puesto?.part;
      return h('button', {
        class: 'slot-item' + (slotSel === s.id ? ' activo' : ''), draggable: !!part,
        onclick: () => { slotSel = s.id; pintar(); },
        ondragend: ocultarVistaPrevia,
        ondragstart: (e) => { if (part) iniciarArrastre(e, part, Math.max(0, app.catalog.byTipo(s.tipo).findIndex(p => p.id === part.id)), s.id); }
      },
        h('img', { class: 'mini-pieza mini-slot', src: miniatura(part || app.catalog.byTipo(s.tipo)[0] || s.tipo, '', part ? Math.max(0, app.catalog.byTipo(s.tipo).findIndex(p => p.id === part.id)) : 0), alt: `Miniatura ${part?.nombre || TIPO_LABEL[s.tipo]}`, draggable: 'false' }),
        h('span', { class: 'slot-nombre' }, s.nombre, s.obligatorio ? h('em', { class: 'obl' }, ' *') : null),
        h('span', { class: 'slot-estado ' + (puesto ? 'ok' : 'falta') }, puesto ? '✓' : '—'));
    }));
  }

  function detalle() {
    const slot = app.assembly.slot(slotSel); if (!slot) return h('div');
    const actual = app.assembly.piezas[slot.id];
    const variantes = app.catalog.byTipo(slot.tipo);
    const hijos = [h('div', { class: 'catalogo-cabecera' }, h('div', {}, h('h4', {}, TIPO_LABEL[slot.tipo] || slot.nombre), h('p', { class: 'tenue pequeno' }, `${variantes.length} opciones · ${slot.nombre}`)), h('span', { class: 'limite-piezas' }, `${app.assembly.slots.filter(s => s.tipo === slot.tipo).length} montaje(s) máx.`))];
    hijos.push(h('p', { class: 'tenue pequeno' }, 'Arrastra una miniatura sobre el submarino 3D: puedes ponerla donde quieras. Con el casco transparente (X) se coloca dentro; con casco opaco afuera; con Shift al soltar cambias dentro ↔ fuera. Si la pones donde no funciona, te avisamos por qué.'));
    hijos.push(h('div', { class: 'variantes variantes-graficas' }, variantes.map((p, indice) => h('button', {
      class: 'variante variante-grafica' + (actual?.partId === p.id ? ' activo' : ''),
      draggable: true,
      disabled: !!app.soloLectura,
      title: `${p.nombre}. ${p.descripcion}`,
      ondragstart: (e) => iniciarArrastre(e, p, indice),
      ondragend: ocultarVistaPrevia,
      onmouseenter: () => previsualizarVariante(p, slot), onfocus: () => previsualizarVariante(p, slot),
      onmouseleave: terminarVistaPrevia, onblur: terminarVistaPrevia,
      onclick: () => cambiar(() => {
        const r = app.assembly.place(slot.id, p.id, undefined);
        if (r?.ok) {
          app.bus.emit('objeto_colocado', { proyecto_id: app.proyecto_id, slotId: slot.id, partId: p.id });
        }
        return r;
      })
    }, h('img', { class: 'mini-pieza mini-variante', src: miniatura(p, '', indice), alt: `Ilustración única de ${p.nombre}`, draggable: 'false' }),
      h('span', { class: 'variante-texto' }, h('strong', {}, p.nombre), h('span', { class: 'tenue pequeno' }, resumen(p)), h('span', { class: 'tenue micro' }, p.descripcion)),
      h('span', { class: 'arrastrar-indicador', 'aria-hidden': 'true' }, '⠿')))));
    if (slot.tipo === 'escotilla' && actual) hijos.push(h('p', { class: 'nota-interaccion' }, 'En la vista 3D, haz clic sobre la tapa para alternar entre abierta y cerrada.'));
    if (slot.tipo === 'casco' && actual) {
      const part = app.catalog.part(actual.partId);
      hijos.push(h('label', { class: 'campo' }, t('ens.material', 'Material del casco'),
        h('select', { disabled: !!app.soloLectura, onchange: (e) => cambiar(() => app.assembly.place(slot.id, actual.partId, e.target.value)) },
          part.materialesPermitidos.map((id) => { const m = app.catalog.material(id); return h('option', { value: id, selected: id === actual.materialId }, `${m.nombre} · ${m.densidadKgM3} kg/m³ · ${m.limiteElasticoMPa} MPa`); }))));
      const m = app.catalog.material(actual.materialId);
      hijos.push(h('p', { class: 'tenue pequeno' }, m.uso));
    }
    if (actual) hijos.push(h('button', { class: 'btn peligro', disabled: !!app.soloLectura, onclick: () => cambiar(() => app.assembly.remove(slot.id)) }, t('ens.quitar', 'Quitar pieza')));
    return h('div', { class: 'detalle' }, hijos);
  }

  /** Progreso del ensamblaje y lista de verificación (no sustituye las validaciones: solo las resume). */
  function progreso() {
    const pr = progresoEnsamblaje(app.assembly);
    return h('div', { class: 'tarjeta progreso-ens', id: 'progreso-ensamblaje' },
      h('h4', {}, 'Progreso del ensamblaje'),
      h('div', { class: 'barra-progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pr.porcentaje), 'aria-label': 'Piezas obligatorias instaladas' },
        h('div', { class: 'barra-progreso-relleno', style: `width:${pr.porcentaje}%` })),
      h('p', { class: 'pequeno' }, `${pr.obligatoriasListas} de ${pr.obligatoriasTotal} piezas obligatorias · ${pr.opcionalesInstaladas} de ${pr.opcionalesTotal} opcionales`,
        pr.completo ? ' · ¡Diseño base completo!' : ''),
      h('ul', { class: 'lista-verificacion' }, pr.lista.filter((x) => x.obligatorio).map((x) =>
        h('li', { class: x.instalado ? 'ok' : 'falta' }, h('button', { type: 'button', class: 'enlace-slot', onclick: () => { slotSel = x.id; pintar(); } }, `${x.instalado ? '✔ Instalado' : '○ Falta'}: ${x.nombre}`)))),
      pr.siguiente ? h('p', { class: 'tenue pequeno' }, `Siguiente paso sugerido: ${pr.siguiente.nombre}.`) : null);
  }
  /** Ficha del componente instalado en el punto seleccionado. */
  function fichaDelSlot() {
    const it = app.assembly.get(slotSel); if (!it?.part) return null;
    const f = fichaComponente(it.part, it.material); if (!f) return null;
    return h('details', { class: 'tarjeta ficha-componente', id: 'ficha-componente', open: true },
      h('summary', {}, `Ficha: ${f.nombre}`),
      f.funcion ? h('p', {}, h('strong', {}, 'Función: '), f.funcion) : null,
      f.efecto ? h('p', {}, h('strong', {}, 'Efecto esperado: '), f.efecto) : null,
      f.material ? h('p', {}, h('strong', {}, 'Material: '), f.material) : null,
      h('dl', { class: 'ficha-datos' }, f.datos.flatMap((d) => [h('dt', {}, d.etiqueta), h('dd', {}, `${typeof d.valor === 'number' ? fmt(d.valor, d.valor >= 100 ? 0 : 2) : d.valor}${d.unidad ? ' ' + d.unidad : ''}`)])),
      f.nota ? h('p', { class: 'tenue pequeno' }, f.nota) : null);
  }

  /** «Aprende mientras ensamblas»: el concepto de la pieza elegida + qué significan los números de TU diseño. */
  function aprendeEnsamblando() {
    const slot = app.assembly.slot(slotSel), st = app.stats();
    const almacen = (() => { try { return localStorage; } catch { return null; } })();
    const vistos = cargarConceptos(almacen).vistos, total = Object.keys(CONCEPTOS).length;
    const conceptos = slot ? conceptosDeTipo(slot.tipo) : [], lectura = lecturaDelDiseno(st), libro1 = slot ? enlaceLibro1(slot.tipo) : null;
    const abrir = (id, libro, pagina) => { if (!app.soloLectura) registrarConcepto(almacen, id); app.abrirLibro(libro, pagina); };
    const marcar = (id) => { if (!app.soloLectura) registrarConcepto(almacen, id); pintar(); };
    const tarjeta = (c) => h('div', { class: 'steam-concepto', 'data-concepto': c.id },
      h('p', {}, h('strong', {}, `${c.dim} · ${c.titulo}`), vistos[c.id] ? ' ✓' : ''),
      h('p', { class: 'steam-formula' }, c.formula),
      h('p', { class: 'tenue pequeno' }, `Piensa: ${c.pregunta}`),
      h('div', { class: 'acciones' },
        h('button', { class: 'btn secundario', onclick: () => abrir(c.id, c.libro.id, c.libro.pagina) }, '📖 Libro 3'),
        libro1 ? h('button', { class: 'btn secundario', onclick: () => abrir(c.id, libro1.id, libro1.pagina) }, '📖 Libro 1') : null,
        h('button', { class: 'btn secundario', disabled: !!app.soloLectura || !!vistos[c.id], onclick: () => marcar(c.id) }, vistos[c.id] ? 'Explorado' : 'Lo entendí')));
    return h('details', { class: 'tarjeta steam-ensamblaje', id: 'steam-ensamblaje', open: true },
      h('summary', {}, `Aprende mientras ensamblas (${Object.keys(vistos).length}/${total} conceptos)`),
      slot ? h('p', { class: 'tenue pequeno' }, `Pieza seleccionada: ${TIPO_LABEL[slot.tipo] || slot.nombre}.`) : null,
      ...conceptos.map(tarjeta),
      lectura.length ? h('div', { class: 'steam-lectura' }, h('p', {}, h('strong', {}, 'Qué dicen los números de tu diseño')),
        h('ul', {}, lectura.map((l) => h('li', { class: l.estado === 'revisar' ? 'texto-aviso' : '', 'data-concepto-lectura': l.concepto }, `${l.estado === 'revisar' ? '⚠ ' : l.estado === 'ok' ? '✓ ' : 'ℹ '}${l.texto}`)))) : h('p', { class: 'tenue pequeno' }, 'Coloca un casco para ver qué significan las cifras de tu diseño.'));
  }

  function estadisticas() {
    const st = app.stats();
    const fila = (k, v, mal) => h('div', { class: 'fila-stat' + (mal ? ' mal' : '') }, h('span', {}, k), h('strong', {}, v));
    if (!st.casco) return h('div', { class: 'tarjeta' }, h('h4', {}, t('ens.stats', 'Estadísticas del diseño')), h('p', { class: 'tenue' }, t('ens.sincasco', 'Coloca un casco para ver las estadísticas.')));
    const neto = st.flotabilidadNetaKg;
    return h('div', { class: 'tarjeta' }, h('h4', {}, t('ens.stats', 'Estadísticas del diseño')),
      fila(t('ens.masa', 'Masa total (en seco)'), `${fmt(st.masaSecaKg, 0)} kg`),
      fila(t('ens.volumen', 'Volumen desplazado'), `${fmt(st.volumenEnvolventeM3, 2)} m³`),
      fila(t('ens.flot', 'Flotabilidad neta (lastre vacío)'), `${fmt(neto, 0)} kg`, neto < 0),
      fila(t('ens.neutro', 'Llenado de lastre neutro'), st.llenadoNeutro === null ? '—' : `${fmt(st.llenadoNeutro * 100, 0)} %`, st.llenadoNeutro !== null && (st.llenadoNeutro < 0 || st.llenadoNeutro > 1)),
      fila(t('ens.diseno', 'Profundidad de diseño'), `${fmt(st.profundidadDisenoM, 0)} m`),
      fila(t('ens.colapso', 'Profundidad de colapso'), `${fmt(st.profundidadColapsoM, 0)} m`),
      fila(t('ens.limitante', 'Pieza limitante'), st.limitante),
      fila(t('ens.bg', 'Estabilidad (BG)'), `${fmt(st.bgM, 2)} m`, st.bgM <= 0),
      fila(t('ens.trim', 'Trimado estimado'), st.trimadoDeg === null ? '—' : `${fmt(st.trimadoDeg, 1)}°`),
      fila(t('ens.autonomia', 'Autonomía a 1,5 m/s'), st.autonomiaCrucero ? `${fmt(st.autonomiaCrucero.horas, 1)} h` : '—'),
      fila(t('ens.costo', 'Costo estimado'), `$${fmt(st.costoUsd, 0)} USD`),
      st.advertencias.length ? h('ul', { class: 'advertencias' }, st.advertencias.map((a) => h('li', {}, a))) : null);
  }

  /** Punto de montaje que recibiría la pieza (misma regla para la vista previa y para soltar). */
  function destinoDeSoltado(data, tipo, origen, cx, cy) {
    let slotDestino = null;
    if (tipo === 'portillas' && app.stats().casco) {
      // Portillas: babor/estribor según el lado del casco donde se suelta.
      const lado = puntoBajoPuntero(app, canvas, cx, cy, 'exterior');
      if (lado) slotDestino = app.assembly.slot(lado.x >= 0 ? 'portillas_estribor' : 'portillas');
    }
    return slotDestino || (origen && origen.tipo === tipo && !slotLibre(tipo, slotSel, origen.id)
      ? origen
      : (app.assembly.slot(data.slotId || dragSlot) || slotLibre(tipo, slotSel, origen?.id)));
  }

  // ── Vista previa de colocación ─────────────────────────────────────────────
  function escribirGuia(ev) {
    if (!guiaEl) return;
    const texto = ev.texto || '';
    guiaEl.hidden = !texto; guiaEl.dataset.estado = ev.estado;
    if (texto !== textoGuia) { guiaEl.textContent = texto; textoGuia = texto; }
  }
  function ocultarVistaPrevia() {
    arrastrando = null; ultimoPuntero = null;
    if (rafPrevia) { cancelAnimationFrame(rafPrevia); rafPrevia = 0; }
    fantasma.ocultar(); textoGuia = ''; if (guiaEl) { guiaEl.hidden = true; guiaEl.textContent = ''; }
  }
  /**
   * Cabina, propulsor, aletas y focos se dibujan con un modelo en su lugar fijo del casco y solo se desplazan por la
   * diferencia respecto al punto de montaje: la caja de las reglas y el modelo difieren por una constante. Se mide
   * sobre el modelo ya dibujado para que la silueta caiga donde se verá la pieza (si no hay pieza dibujada, 0).
   */
  function desfaseModelo(part, slot, casco) {
    const cero = { x: 0, y: 0, z: 0 };
    if (!slot || !FIJAS.has(part.tipo) || !usaTitan(casco)) return cero;
    if (cacheDesfase.has(slot.id)) return cacheDesfase.get(slot.id);
    let d = cero;
    try {
      const B = BABYLON, raiz = app.view.root, vis = posicionesVisuales(app.assembly, casco).get(slot.id);
      // solo las mallas del modelo (con el id del punto de montaje): los nodos incluyen auxiliares como haces de luz
      const mallas = raiz.getChildMeshes().filter((m) => m.metadata?.slotId === slot.id && m.isEnabled() && m.isVisible && m.name !== 'fantasma-colocacion');
      if (vis && mallas.length) {
        raiz.computeWorldMatrix(true);
        const inv = raiz.getWorldMatrix().clone().invert();
        let mn = null, mx = null;
        for (const m of mallas) { m.computeWorldMatrix(true); const bb = m.getBoundingInfo().boundingBox; mn = mn ? B.Vector3.Minimize(mn, bb.minimumWorld) : bb.minimumWorld.clone(); mx = mx ? B.Vector3.Maximize(mx, bb.maximumWorld) : bb.maximumWorld.clone(); }
        const c = B.Vector3.TransformCoordinates(mn.add(mx).scale(0.5), inv);
        d = { x: c.x - vis.pos.x, y: c.y - vis.pos.y, z: c.z - vis.pos.z };
      }
    } catch { d = cero; }
    cacheDesfase.set(slot.id, d); return d;
  }
  function mostrarEvaluacion(part, slot, calc) {
    const st = app.stats(), posRel = calc?.posRel;
    const ubicacion = posRel && slot ? revisarUbicacion(part, posRel, zonaEfectiva(slot, posRel)) : null;
    const ev = evaluarColocacion({ part, calc, ubicacion, hayCasco: !!st.casco });
    if (ev.mostrar && calc?.posM && st.casco) {
      const d = desfaseModelo(part, slot, st.casco), q = calc.posM;
      fantasma.mostrar({ x: q.x + d.x, y: q.y + d.y, z: q.z + d.z }, semiextensiones(part, st.casco), ev.estado);
    } else fantasma.ocultar();
    escribirGuia(ev);
  }
  /** Mientras se arrastra: silueta bajo el puntero con la misma resolución que al soltar. */
  function previsualizarArrastre() {
    rafPrevia = 0;
    if (!arrastrando || !ultimoPuntero || !canvas) return;
    const { part, origenId } = arrastrando, st = app.stats();
    const origen = origenId ? app.assembly.slot(origenId) : null;
    let slot = null, calc = null;
    try {
      slot = destinoDeSoltado({ partId: part.id, tipo: part.tipo, slotId: dragSlot, sourceSlotId: origenId }, part.tipo, origen, ultimoPuntero.x, ultimoPuntero.y);
      if (st.casco && part.tipo !== 'casco' && slot) calc = posRelDesdePuntero(app, canvas, ultimoPuntero.x, ultimoPuntero.y, part, slot, origen ? [origen.id] : [], { invertirZona: ultimoPuntero.shift });
    } catch (err) { console.warn('Vista previa de colocación no disponible.', err); }
    mostrarEvaluacion(part, slot, calc);
  }
  function alPasarArrastre(e) {
    permitirSoltar(e);
    if (!arrastrando) return;
    ultimoPuntero = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    if (!rafPrevia) rafPrevia = requestAnimationFrame(previsualizarArrastre);
  }
  /** Al pasar el ratón o enfocar una variante: dónde quedaría en su punto de montaje (antes de instalarla). */
  function previsualizarVariante(part, slot) {
    if (arrastrando) return;
    const st = app.stats(); let calc = null;
    if (st.casco && part.tipo !== 'casco') {
      const actual = app.assembly.get(slot.id);
      const visual = actual?.partId === part.id ? posicionesVisuales(app.assembly, st.casco).get(slot.id) : null;
      const posRel = (actual?.partId === part.id ? actual.posRel : null) ?? part.posPreferida ?? slot.posRel;
      if (visual) {
        // pieza ya instalada: se muestra exactamente donde la dibuja la vista
        calc = { posRel: { ...metrosARel(visual.pos, st.casco), zona: visual.zona }, posM: visual.pos };
      } else if (posRel) {
        const zona = posRel.zona ?? zonaDeSlot(slot), half = semiextensiones(part, st.casco), deseada = relAMetros(posRel, st.casco);
        const r = resolverPosicion(deseada, half, obstaculos(app.assembly, st.casco, [slot.id], zona), st.casco, zona);
        const posM = r.ok ? r.pos : deseada;
        calc = { posRel: { ...metrosARel(posM, st.casco), zona }, posM };
      }
    }
    mostrarEvaluacion(part, slot, calc);
  }
  /** Al salir del canvas arrastrando: se oculta la silueta pero se conserva la pieza arrastrada. */
  function terminarVistaPreviaDeArrastre() { fantasma.ocultar(); textoGuia = ''; if (guiaEl) { guiaEl.hidden = true; guiaEl.textContent = ''; } }
  function terminarVistaPrevia() { if (!arrastrando) { fantasma.ocultar(); textoGuia = ''; if (guiaEl) { guiaEl.hidden = true; guiaEl.textContent = ''; } } }

  function alSoltar(e) {
    ocultarVistaPrevia();
    e.preventDefault();
    if (app.soloLectura) return app.aviso('Modo solo lectura del profesor: no se puede modificar el diseño del alumno.', 'error');
    let data;
    try { data = JSON.parse(e.dataTransfer.getData('application/x-submarine-part') || e.dataTransfer.getData('text/plain') || '{}'); } catch { data = {}; }
    if (!data.partId) return;
    const part = app.catalog.part(data.partId);
    const tipo = data.tipo || part?.tipo;
    if (!part || part.tipo !== tipo) return app.aviso('No se pudo identificar la pieza arrastrada.', 'error');
    // Al mover una pieza instalada se conserva su punto si no existe otro compatible;
    // al arrastrar desde el catálogo se permite reemplazar cuando la categoría está llena.
    const origen = data.sourceSlotId ? app.assembly.slot(data.sourceSlotId) : null;
    const slot = destinoDeSoltado(data, tipo, origen, e.clientX, e.clientY);
    if (!slot) return app.aviso(`No hay un punto de montaje compatible para ${TIPO_LABEL[tipo] || 'esta categoría'}. Selecciona un punto existente para sustituir la pieza o retira una.`, 'error');

    // Posición bajo el puntero: sobre el casco o, para lo que va dentro (baterías, pesos, timón…), dentro de él,
    // siempre sin atravesar otras piezas.
    let posRel = null;
    if (tipo !== 'casco' && app.stats().casco) {
      try {
        const calc = posRelDesdePuntero(app, canvas, e.clientX, e.clientY, part, slot, origen ? [origen.id] : [], { invertirZona: e.shiftKey });
        if (calc?.sinHueco) return app.aviso('No hay espacio libre en ese punto: las piezas no pueden atravesarse. Prueba otra zona.', 'error');
        posRel = calc?.posRel ?? null;
      } catch (err) { console.warn('No se pudo calcular la posición libre; se usará el punto de montaje.', err); }
    }

    cambiar(() => {
      const resultado = app.assembly.place(slot.id, data.partId, undefined, posRel);
      if (resultado?.ok) {
        app.bus.emit('objeto_colocado', { proyecto_id: app.proyecto_id, slotId: slot.id, partId: data.partId });
      }
      if (resultado?.ok && origen && origen.id !== slot.id) app.assembly.remove(origen.id);
      if (resultado?.ok) { // aviso inmediato si la pieza quedó en un sitio donde no funcionará bien
        const it = app.assembly.get(slot.id), u = it && revisarUbicacion(it.part, it.posRel ?? slot.posRel, zonaEfectiva(slot, it.posRel));
        if (u) setTimeout(() => app.aviso(`⚠ ${u.mensaje}${u.factor === 0 ? ' (no funcionará ahí)' : u.factor < 1 ? ` (funcionará al ${Math.round(u.factor * 100)} %)` : ''}`, 'error'), 50);
        else if (posRel) setTimeout(() => app.aviso(`✔ ${part.nombre} bien colocada`), 50);
      }
      return resultado;
    });
  }

  let pruebaComparativa = null;
  function panelDiagnostico() {
    const st = app.stats();
    const d = diagnosticarEnsamblaje(st);
    const salida = h('div', { class: 'resultado-diagnostico' });
    const ejecutar = (fallas) => {
      try {
        const env = entornoDe({ temperaturaC: 15 }, app.settings);
        const resultado = ejecutarPruebaFisica(PhysicsModule, app.worldEfectivo(), env, app.stats(), { fallas, segundos: 20 });
        pruebaComparativa = { tipo: fallas ? 'Falla inducida' : 'Condición nominal', ...resultado };
        limpiar(salida).append(
          h('strong', { class: fallas ? 'texto-aviso' : 'texto-ok' }, `${pruebaComparativa.tipo} · ${fmt(resultado.segundos, 1)} s`),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Masa final'), h('strong', {}, `${fmt(resultado.masaFinalKg, 1)} kg`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Agua acumulada'), h('strong', {}, `${fmt(resultado.inundacionKg, 2)} kg`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Balanceo / cabeceo'), h('strong', {}, `${fmt(resultado.rollDeg, 2)}° / ${fmt(resultado.pitchDeg, 2)}°`)),
          h('div', { class: 'fila-stat' }, h('span', {}, 'Profundidad final'), h('strong', {}, `${fmt(resultado.profundidadM, 2)} m`)),
          h('p', { class: 'tenue pequeno' }, resultado.colapsado ? 'Resultado: colapso detectado.' : `Eventos registrados: ${resultado.eventos.length}.`));
      } catch (e) { limpiar(salida).append(h('p', { class: 'texto-error' }, e.message)); }
    };
    return h('div', { class: 'tarjeta diagnostico-fisico' },
      h('h4', {}, 'Diagnóstico y simulación de seguridad'),
      h('p', { class: 'tenue pequeno' }, `${st.componentesFisicos?.length ?? 0} componentes con propiedades físicas registradas. Centro de gravedad: ${st.cgM.map(v => fmt(v, 3)).join(', ')} m.`),
      h('div', { class: 'fila-stat' }, h('span', {}, 'GM longitudinal'), h('strong', {}, `${fmt(st.gmLongM, 3)} m`)),
      h('div', { class: 'fila-stat' }, h('span', {}, 'GM transversal'), h('strong', {}, `${fmt(st.gmTransM, 3)} m`)),
      h('div', { class: 'fila-stat' }, h('span', {}, 'Evaluación'), h('strong', { class: d.seguro ? 'texto-ok' : 'texto-aviso' }, d.seguro ? 'Condición nominal aceptable' : 'Requiere revisión')),
      d.alertas.length ? h('ul', { class: 'advertencias' }, d.alertas.map(a => h('li', {}, a))) : h('p', { class: 'texto-ok pequeno' }, 'Sin alertas de montaje detectadas.'),
      h('div', { class: 'acciones' },
        h('button', { class: 'btn secundario', onclick: () => ejecutar(true) }, 'Simular fuga y desbalance'),
        h('button', { class: 'btn primario', onclick: () => ejecutar(false) }, 'Probar condición nominal')),
      salida);
  }

  function pintar() {
    cacheDesfase.clear();
    ocultarVistaPrevia();
    limpiar(cont);
    const st = app.stats();
    const cons = consecuencias(st).filter((c) => c.severidad !== 'aviso' || false);
    cont.append(...[ // la sección "faltan piezas" vale null si el diseño está completo
      h('h2', {}, t('ens.titulo', 'Armar submarino')),
      app.soloLectura
        ? h('div', { class: 'tarjeta aviso-profesor' },
          h('strong', {}, `Modo espejo docente (solo lectura) · Alumno: ${app.alumnoId}`),
          h('p', { class: 'tenue pequeno' }, 'Puedes inspeccionar cada punto de montaje, rotar la cámara 3D y ejecutar diagnósticos o pruebas, pero la edición y el guardado están bloqueados.'))
        : h('p', { class: 'tenue' }, 'Selecciona una categoría del menú original. Cada miniatura representa la pieza real que puedes arrastrar al submarino. * = obligatoria.'),
      progreso(), listaSlots(), detalle(), fichaDelSlot(), aprendeEnsamblando(), estadisticas(), panelDiagnostico(),
      cons.length ? h('div', { class: 'tarjeta aviso-caja' }, h('h4', {}, icono('alerta', 18), ' ', t('ens.faltan', 'Faltan piezas (se puede probar igual)')), h('ul', {}, cons.map((c) => h('li', {}, c.mensaje)))) : null,
      h('div', { class: 'acciones acciones-historial', role: 'group', 'aria-label': 'Deshacer y rehacer' },
        h('button', { id: 'ens-deshacer', class: 'btn secundario', disabled: !!app.soloLectura || !historial.puedeDeshacer, title: 'Deshacer el último cambio (Ctrl+Z)', onclick: () => aplicarHistorial('deshacer') }, '↶ Deshacer'),
        h('button', { id: 'ens-rehacer', class: 'btn secundario', disabled: !!app.soloLectura || !historial.puedeRehacer, title: 'Rehacer (Ctrl+Y)', onclick: () => aplicarHistorial('rehacer') }, '↷ Rehacer'),
        h('span', { class: 'tenue pequeno', role: 'status' }, `${historial.pasado.length} cambio(s) para deshacer`)),
      h('div', { class: 'acciones' },
        h('button', { class: 'btn secundario', disabled: !!app.soloLectura, onclick: () => cambiar(() => { app.assembly.clear(); }) }, t('ens.limpiar', 'Empezar de cero')),
        h('button', { class: 'btn secundario', disabled: !!app.soloLectura, onclick: () => conHistorial(() => app.cargarEjemplo()) }, t('ens.ejemplo', 'Cargar ejemplo')),
        h('button', { class: 'btn secundario', onclick: () => conHistorial(() => app.cargar()) }, t('ens.restaurar', 'Restaurar guardado')),
        h('button', { class: 'btn secundario', disabled: !!app.soloLectura, onclick: () => app.guardarDiseno() }, icono('guardar', 16), ' ', t('ens.guardar', 'Guardar diseño')),
        h('label', { class: 'btn secundario archivo' + (app.soloLectura ? ' deshabilitado' : '') }, t('ens.cargar', 'Cargar diseño…'),
          h('input', { type: 'file', disabled: !!app.soloLectura, accept: 'application/json,.json', onchange: async (e) => { if (app.soloLectura) return; const f = e.target.files[0]; if (f) { const json = JSON.parse(await f.text()); await conHistorial(() => app.cargarDiseno(json)); } } })),
        h('button', { class: 'btn primario', onclick: () => app.go('pruebas') }, t('comun.siguiente', 'Siguiente'), ' →'))].filter(Boolean));
  }

  return {
    async mount() {
      app.mostrarEscena(true, 'taller');
      cont = h('section', { class: 'pantalla compacta' });
      limpiar(app.panel).append(cont);
      canvas = app.view?.sm?.canvas || document.getElementById('render');
      if (canvas) {
        canvas.addEventListener('dragenter', permitirSoltar);
        canvas.addEventListener('dragover', alPasarArrastre);
        canvas.addEventListener('dragleave', terminarVistaPreviaDeArrastre);
        canvas.addEventListener('drop', alSoltar);
        guiaEl = h('div', { id: 'guia-colocacion', role: 'status', 'aria-live': 'polite', hidden: true });
        (document.getElementById('stage') ?? canvas.parentElement)?.append(guiaEl);
      }
      addEventListener('keydown', alTeclado);
      await app.refrescarVista();
      app.view.setCascoAlpha(0.45);
      pintar();
    },
    unmount() {
      removeEventListener('keydown', alTeclado);
      if (canvas) { canvas.removeEventListener('dragenter', permitirSoltar); canvas.removeEventListener('dragover', alPasarArrastre); canvas.removeEventListener('dragleave', terminarVistaPreviaDeArrastre); canvas.removeEventListener('drop', alSoltar); }
      ocultarVistaPrevia(); fantasma.dispose(); guiaEl?.remove(); guiaEl = null;
      app.view.setCascoAlpha(1);
    }
  };
}
function permitirSoltar(e) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; }
