// Punto de entrada: carga datos JSON, crea la escena 3D, el ensamble y las pantallas.
import { SLog } from './core/SLog.js';
import { loadAll } from './core/Config.js';
import { Telemetry } from './core/Telemetry.js';
import { Evaluacion, generarPuntajes, pesosDesdeRubrica } from './core/evaluacion.js';
import { Loop } from './core/Loop.js';
import { EventBus } from './core/EventBus.js';
import { iniciarAutoguardado, cargar, guardar, enviarBeaconSnapshot, obtenerAlumnoId, esModoSoloLectura } from './core/guardado.js';
import { SceneModule } from './modules/scene/SceneModule.js';
import { ModelLoader } from './modules/scene/ModelLoader.js';
import { crearPrediccion, evaluarPrediccion, leerValorAtm, resumenIntento } from './modules/trials/CicloSteam.js';
import { presionAbsolutaPa, densidadAgua } from './modules/physics/Pressure.js';
import { DESCUBRIMIENTOS, detectarNuevos, cargarDescubrimientos, registrarDescubrimiento } from './modules/trials/Descubrimientos.js';
import { crearMisiones, ProgresoMision, guiaHaciaPunto, textoSeguimiento, cargarMisiones, registrarMisionCompletada } from './modules/trials/Misiones.js';
import { CameraModule, MODOS_CAMARA } from './modules/scene/CameraModule.js';
import { ETIQUETAS_CAMARA } from './modules/scene/CameraTransition.js';
import { AssemblyView, aBabylon } from './modules/scene/AssemblyView.js';
import { OceanModule } from './modules/environment/OceanModule.js';
import { Seabed } from './modules/environment/Seabed.js';
import { Particles } from './modules/environment/Particles.js';
import { DamageFx } from './modules/environment/DamageFx.js';
import { Visuals } from './modules/environment/Visuals.js';
import { Plants } from './modules/environment/Plants.js';
import { Fauna } from './modules/environment/Fauna.js';
import { Implosion } from './modules/environment/Implosion.js';
import { Plataforma } from './modules/environment/Plataforma.js';
import { Salpicadura } from './modules/environment/Salpicadura.js';
import { IntroGrua } from './modules/environment/IntroGrua.js';
import { VidaSubmarino } from './modules/scene/VidaSubmarino.js';
import { Reloj, alturaOla } from './modules/render/Realismo.js';
import { perfil, perfilId, eleccion, guardarEleccion, inferior, PERFILES } from './core/Calidad.js';
import { Extras } from './modules/environment/Extras.js';
import { Sonido } from './modules/audio/Sonido.js';
import { Titanic } from './modules/environment/Titanic.js';
import { Dron, TECLAS_DRON } from './modules/scene/Dron.js';
import { Clima, CLIMAS_VISUALES } from './modules/environment/Clima.js';
import { PartsCatalog } from './modules/submarine/PartsCatalog.js';
import { Assembly } from './modules/submarine/Assembly.js';
import { PhysicsModule } from './modules/physics/PhysicsModule.js';
import { entornoDe, caladoEquilibrio } from './modules/trials/TrialRunner.js';
import { resolverContacto } from './modules/physics/ContactoFondo.js';
import { ControlsModule } from './modules/controls/ControlsModule.js';
import { Hud } from './modules/ui/Hud.js';
import { ResumenExpedicion, cargarExpediciones, guardarExpedicion, borrarExpediciones } from './modules/trials/ExpedicionLog.js';
import { entradaDesdeEvento, entradaNota, agregarEntrada, cargarBitacora, borrarBitacora } from './modules/trials/BitacoraAprendizaje.js';
import { BitacoraScreen } from './modules/ui/screens/BitacoraScreen.js';
import { comprobarWebGL, mensajeFalloArranque, ErrorWebGL } from './core/WebGL.js';
import { Autopilot } from './modules/controls/Autopilot.js';
import { ACCIONES, cargarTeclas, guardarTeclas, porDefecto as teclasPorDefecto, validarAsignacion, nombreTecla } from './modules/controls/KeyBindings.js';
import { INSTRUMENTOS, cargarInstrumentos, guardarInstrumentos } from './modules/ui/HudConfig.js';
import { Router } from './modules/ui/Router.js';
import { h, limpiar } from './modules/ui/dom.js';
import { precargar } from './modules/ui/Icons.js';
import { iconoNav } from './modules/ui/NavIcons.js';
import { HomeScreen } from './modules/ui/screens/HomeScreen.js';
import { AssemblyScreen } from './modules/ui/screens/AssemblyScreen.js';
import { TrialsScreen } from './modules/ui/screens/TrialsScreen.js';
import { StressScreen } from './modules/ui/screens/StressScreen.js';
import { ResultsScreen } from './modules/ui/screens/ResultsScreen.js';
import { BooksScreen } from './modules/ui/screens/BooksScreen.js';
import { LibraryScreen } from './modules/ui/screens/LibraryScreen.js';
import { RouteScreen } from './modules/ui/screens/RouteScreen.js';
import { ProjectScreen } from './modules/ui/screens/ProjectScreen.js';
import { SettingsScreen, CLIMAS } from './modules/ui/screens/SettingsScreen.js';
import { TECLAS } from './modules/controls/ControlsModule.js';
import { Tutorial } from './modules/ui/Tutorial.js';
import { ModelosEscaneados } from './modules/environment/ModelosEscaneados.js';
import { revisarUbicacion, zonaEfectiva, alertasDeUbicacion } from './modules/submarine/Ubicacion.js';
import { aThin, instanciasBajo } from './modules/render/Estaticos.js';

const localStorageSeguro = () => { try { return localStorage; } catch { return null; } };
const AJUSTES_BASE = { tipoAgua: 'mar', gravedad: 9.81, clima: 'tranquilo', mostrarMalla: false, mostrarDatos: true, modoSimplificado: false };
// Menú lateral (NAUTILUS): [grupo, [[ruta, texto por defecto], ...]]. Los textos se pueden cambiar en data/i18n/es.json (nav.<ruta>).
const NAV = [
  ['NAVEGACIÓN', [['inicio', 'Inicio']]],
  ['SIMULADOR', [['ensamblaje', 'Ensamblaje 3D'], ['pruebas', 'Pruebas y simulación'], ['resultados', 'Resultados'], ['libros', 'Libros']]],
  ['APRENDIZAJE', [['biblioteca', 'Biblioteca STEAM'], ['ruta', 'Ruta STEAM'], ['proyecto', 'Proyecto STEAM'], ['bitacora', 'Bitácora']]],
  ['SISTEMA', [['configuracion', 'Configuración']]]
];
// Encabezado de cada pantalla: [texto superior, título]
const TITULOS = {
  inicio: ['CENTRO DE EXPLORACIÓN', 'Panel de misión'], ensamblaje: ['SIMULADOR', 'Ensamblaje 3D'], pruebas: ['SIMULADOR', 'Pruebas y simulación'], estres: ['SIMULADOR', 'Estrés estructural'],
  resultados: ['SIMULADOR', 'Resultados'], libros: ['REFERENCIA', 'Libros de piezas y materiales'], configuracion: ['SISTEMA', 'Configuración'],
  biblioteca: ['APRENDIZAJE', 'Biblioteca STEAM'], ruta: ['APRENDIZAJE', 'Ruta STEAM'], proyecto: ['APRENDIZAJE', 'Proyecto STEAM'], bitacora: ['APRENDIZAJE', 'Bitácora de aprendizaje']
};
const PASO = { ensamblaje: 1, pruebas: 2, estres: 2, resultados: 3 };

async function boot() {
  const cargando = document.getElementById('cargando');
  const progreso = (p, txt) => globalThis.__progreso?.(p, txt);
  if (!comprobarWebGL(() => document.createElement('canvas')).ok) throw new ErrorWebGL(); // falla pronto y con mensaje útil
  progreso(5, 'Leyendo datos del proyecto…');
  const datos = await loadAll();
  const major = parseInt(String(BABYLON.Engine.Version), 10);
  if (!(major >= datos.manifest.engine.minMajor)) throw new Error(`Se requiere Babylon.js ${datos.manifest.engine.minVersion} o superior (encontrada ${BABYLON.Engine.Version})`);
  SLog.info('Main', `Proyecto ${datos.manifest.name} v${datos.manifest.version}`);

  const bus = new EventBus();
  const t = (k, d) => datos.i18n[k] ?? d ?? k;
  let settings = { ...AJUSTES_BASE };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('submarino.ajustes') ?? '{}')); } catch { /* sin almacenamiento */ }

  const canvas = document.getElementById('render'), hudCanvas = document.getElementById('hud');
  progreso(15, 'Iniciando motor gráfico…');
  const sm = new SceneModule(canvas);
  Reloj.detalle = perfil().detalle ?? 1;
  SLog.info('Main', `Calidad gráfica: ${perfil().nombre} (${eleccion() === 'auto' ? 'automática' : 'elegida'})`);
  // Si la tarjeta gráfica se queda sin memoria (contexto WebGL perdido), se recarga con un perfil más bajo en lugar de quedar en blanco.
  sm.engine.onContextLostObservable.add(() => {
    const abajo = inferior(perfilId());
    if (!abajo) { // ya está en la calidad más baja: no se recarga solo (evita bucles), se explica y se ofrece recargar
      if (document.getElementById('aviso-gpu')) return;
      const av = document.createElement('div'); av.id = 'aviso-gpu'; av.setAttribute('role', 'alert');
      const t1 = document.createElement('b'); t1.textContent = 'Se perdió el contexto gráfico (WebGL)';
      const t2 = document.createElement('span'); t2.textContent = 'Cierra otras pestañas pesadas y recarga la página. Tu diseño guardado no se pierde.';
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Recargar'; b.addEventListener('click', () => location.reload());
      av.append(t1, t2, b); document.body.append(av); return;
    }
    guardarEleccion(abajo);
    const aviso = document.createElement('div'); aviso.id = 'aviso-gpu';
    aviso.innerHTML = `<b>La tarjeta gráfica se quedó sin memoria</b><span>Recargando con calidad ${PERFILES[abajo].nombre}… (puedes cambiarla en Configuración → Gráficos)</span>`;
    document.body.append(aviso); setTimeout(() => location.reload(), 2500);
  });
  const loader = new ModelLoader(sm.scene);
  const view = new AssemblyView(sm, loader);
  const cam = new CameraModule(sm);
  const ocean = new OceanModule(sm);
  progreso(25, 'Generando el lecho marino…');
  const seabed = await new Seabed(sm, loader, 250).build(); seabed.precargarCapas();
  progreso(45, 'Poblando el arrecife y la fauna…');
  const particles = new Particles(sm); particles.seguir(view.root);
  particles.detener(); particles.iniciar = () => {}; // sin partículas/burbujas flotando en el agua: se veían como trabas y costaban cada cuadro
  const visuals = new Visuals(sm);
  const plants = new Plants(sm, seabed);
  const fauna = new Fauna(sm, seabed);
  for (const m of [ocean.cielo.domo, ocean.cielo.sol]) visuals.glow?.addExcludedMesh(m); // el cielo no debe 'brillar' sobre toda la imagen
  visuals.onNivel = (n) => { // equipo lento: menos partículas y detalle; en el último nivel, sin fauna
    if (n >= 2) { particles.ps.emitRate = 60; Reloj.detalle = 0; }
    if (n >= 3) fauna.setEnabled(false);
  };
  const implosion = new Implosion(view, sm);
  // Plataforma petrolera con grúa (botadura al iniciar el pilotaje), salpicadura y detalles vivos del submarino.
  const plataforma = new Plataforma(sm);
  plataforma.root.getChildMeshes().forEach((m) => { m.receiveShadows = true; }); // recibe la sombra del submarino (proyectarlas costaba cientos de dibujos extra por cuadro)
  const salpicadura = new Salpicadura(sm);
  const intro = new IntroGrua(sm, view, plataforma, salpicadura); intro.visuals = visuals;
  const vida = new VidaSubmarino(sm, view);
  const extras = new Extras(sm, seabed); // fumarolas hidrotermales
  // El Titanic: a ~80 m de donde se suelta el submarino, sobre una meseta llana (sitio calculado con el relieve)
  const sitioTitanic = (() => {
    const x = 69.3, z = -40, rumbo = 150 * Math.PI / 180, ux = Math.sin(rumbo), uz = Math.cos(rumbo);
    let suma = 0, n = 0; for (let l = -70; l <= 70; l += 10) { suma += seabed.heightAt(x + ux * l, z + uz * l); n++; }
    return { x, z, rumbo, fondoY: suma / n - 1 };
  })();
  const titanic = new Titanic(sm, seabed, sitioTitanic);
  // rocas, conchas, restos, boyas y salvavidas escaneados: se cargan en segundo plano (no retrasan el inicio)
  const escaneados = new ModelosEscaneados(sm, seabed, { titanic, plataforma });
  if (perfil().modelos > 0) escaneados.cargar().then(() => {
    // rocas, conchas y restos: thin instances (y fuera las raíces vacías de cada copia)
    for (const nodo of [escaneados.fondo, escaneados.restos]) {
      for (const nm of aThin(instanciasBajo([nodo]), nodo, 300)) nm.material?.forceCompilationAsync?.(nm, { useInstances: true }).catch(() => {}); // listos antes de verlos
      for (const r of nodo.getChildMeshes(true)) if (!r.getTotalVertices?.() && !r.thinInstanceCount && !r.getChildMeshes().length) r.dispose();
    }
    let intentos = 0;
    const unir = () => { try { mundoFondo.elipsoides.push(...escaneados.colisiones); } catch { if (++intentos < 20) setTimeout(unir, 500); } }; unir();
  }).catch((e) => SLog.warn('Main', 'Error al cargar modelos escaneados', e?.message ?? String(e)));
  // Sin peces, medusas, sardinas ni cangrejos: eran la mayor carga por cuadro bajo el agua.
  for (const g of fauna._moviles?.values() ?? []) g.src.dispose();
  fauna._moviles = new Map(); fauna.peces = Object.assign([], { liderGrupos: [] }); fauna.medusas = []; fauna.cebo = null; fauna.cangrejos = [];
  fauna.fuentes = (fauna.fuentes ?? []).filter((m) => !m.isDisposed());
  // Rendimiento: miles de objetos estáticos (algas, corales, bentos, rocas, detalles del Titanic y vigas de la plataforma)
  // pasan a thin instances. Antes la CPU revisaba ~7400 objetos en cada cuadro (~20 ms) en cualquier computadora.
  {
    const nodo = (n) => new BABYLON.TransformNode(n, sm.scene);
    const hp = nodo('plantas-estaticas'); aThin(instanciasBajo(plants.todos), hp, 150); hp.setEnabled(plants.activo === true); plants.todos = [hp];
    const hb = nodo('bentos-estatico'); aThin(instanciasBajo(fauna.bentos), hb, 150); hb.setEnabled(fauna.bentosOn === true); fauna.bentos = [hb];
    const hr = nodo('rocas-estaticas'); aThin(instanciasBajo(seabed.rocas), hr, 150); seabed.rocas = [...seabed.rocas.filter((r) => !r.isDisposed()), hr];
    aThin(instanciasBajo([titanic.root], (i) => i.parent === titanic.root), titanic.root, 200);
    aThin(instanciasBajo([plataforma.root], (i) => i.parent === plataforma.root), plataforma.root, 200);
    for (const n of ['grua-pivote', 'grua-giro']) { const g = sm.scene.getTransformNodeByName(n) ?? sm.scene.getMeshByName(n); if (g) aThin(instanciasBajo([g], (i) => i.parent === g), g, 1e6, { movil: true }); }
    const ef = sm.scene.getTransformNodeByName('extras-fondo'); if (ef) aThin(instanciasBajo([ef], (i) => i.parent === ef), ef, 150);
    const fijarLuz = (luz, mallas) => { if (!luz) return; luz.includedOnlyMeshes = mallas.filter((m) => m.getTotalVertices?.() > 0); luz.setEnabled(true); };
    const mallasPlat = [...plataforma.root.getChildMeshes(), ocean.superficie];
    fijarLuz(plataforma.luzFuego, mallasPlat); fijarLuz(plataforma.focoCubierta, mallasPlat);
    const lecho = seabed.node ? [...(seabed.node.getChildMeshes?.() ?? []), seabed.node] : [];
    fijarLuz(extras.luzFumarola, [...extras.root.getChildMeshes(), ...lecho]);
  }
  const marcadoresRadar = [
    { x: titanic.centroMundo.x, z: titanic.centroMundo.z, nombre: 'TITANIC', rumbo: sitioTitanic.rumbo, largo: 140, color: '#ffcf5a' },
    { x: titanic.popaMundo.x, z: titanic.popaMundo.z, nombre: 'POPA', color: '#ff9a5a' }
  ];
  // Dron ROV para explorar el pecio
  const dron = new Dron(sm, { alturaFondo: (x, z) => seabed.alturaColision(x, z), elipsoides: () => mundoFondo.elipsoides, cableMax: 160 });
  const btnDron = document.createElement('button'); btnDron.type = 'button'; btnDron.id = 'btn-dron'; btnDron.hidden = true;
  const hudDron = document.createElement('div'); hudDron.id = 'hud-dron'; hudDron.hidden = true;
  hudDron.innerHTML = `<i class="hd-esq hd-1"></i><i class="hd-esq hd-2"></i><i class="hd-esq hd-3"></i><i class="hd-esq hd-4"></i>
    <div class="hd-sup"><span class="hd-rec">● REC</span> MINI NAUTILUS ROV · TITANIC <span id="hd-modo"></span></div>
    <div class="hd-datos" id="hd-datos"></div>
    <div class="hd-ayuda">${TECLAS_DRON.map(([k, d]) => `<span><kbd>${k}</kbd> ${d}</span>`).join('')}</div>`;
  document.getElementById('stage')?.append(btnDron, hudDron);
  let avisoTitanic = false;
  /** La pieza Mini NAUTILUS ROV instalada (o null) y si está en un sitio donde puede funcionar. */
  const dronInstalado = () => {
    const slot = assembly.slot('robot'), it = assembly.get('robot');
    if (it?.part?.robot !== 'dron' || !view.nodos.get('robot')) return null;
    const u = revisarUbicacion(it.part, it.posRel ?? slot.posRel, zonaEfectiva(slot, it.posRel));
    return { nodo: view.nodos.get('robot'), funciona: !u || u.factor > 0, motivo: u?.mensaje };
  };
  const soltarDron = () => {
    if (!app.manual || app.intro || dron.activo) return;
    const di = dronInstalado();
    if (!di) { app.aviso('No llevas dron: instala la pieza «Mini NAUTILUS ROV» (Robots y herramientas) en el lomo del submarino.', 'error'); return; }
    if (!di.funciona) { app.aviso(`⚠ ${di.motivo}`, 'error'); return; }
    if (cam.modo === 'proa') cam.setModo('seguimiento');
    controls.detach(); // el submarino queda en espera mientras se pilota el dron
    try { visuals.pipe?.addCamera(dron.cam); if (visuals.distorsion) dron.cam.attachPostProcess(visuals.distorsion); } catch { /* ya añadida */ }
    const W = view.root.getWorldMatrix(), ancla = () => BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, -0.9, -0.5), view.root.getWorldMatrix());
    void W; dron.setLuces(lucesOn);
    dron.soltar(view.root.position, Math.atan2(view.adelante.x, view.adelante.z), () => dron.dockMundo());
    hudDron.hidden = false; document.getElementById('app')?.classList.add('modo-dron'); app.aviso('Mini NAUTILUS en el agua: W/S avanzar · A/D girar · Q/E subir/bajar · R para que regrese solo');
  };
  // Cuna del dron sobre el lomo del submarino (el mini Titan va montado ahí y sale/vuelve a ella)
  const dockLocal = (n) => { const b = view._cajaLocal(n); return new BABYLON.Vector3((b.lo.x + b.hi.x) / 2, b.hi.y + 0.36, (b.lo.z + b.hi.z) / 2); }; // encima de la pieza instalada
  const cuna = (() => {
    const B = BABYLON, n = new B.TransformNode('cuna-dron', sm.scene), m = new B.PBRMaterial('mat-cuna', sm.scene);
    m.albedoColor = new B.Color3(0.05, 0.05, 0.055); m.metallic = 0.6; m.roughness = 0.45;
    for (const z of [-0.35, 0.3]) for (const s of [-1, 1]) { const b = B.MeshBuilder.CreateBox('cuna-soporte', { width: 0.05, height: 0.32, depth: 0.06 }, sm.scene); b.position.set(s * 0.16, -0.2, z); b.rotation.z = -s * 0.35; b.material = m; b.parent = n; }
    for (const z of [-0.35, 0.3]) { const t = B.MeshBuilder.CreateTorus('cuna-abrazadera', { diameter: 0.5, thickness: 0.035, tessellation: 24, arc: 0.5 }, sm.scene); t.rotation.set(0, Math.PI / 2, Math.PI); t.position.set(0, -0.02, z); t.material = m; t.parent = n; }
    const base = B.MeshBuilder.CreateBox('cuna-base', { width: 0.5, height: 0.04, depth: 0.95 }, sm.scene); base.position.y = -0.36; base.material = m; base.parent = n;
    n.getChildMeshes().forEach((x) => { x.isPickable = false; });
    return n;
  })();
  const montarDron = () => {
    const di = dronInstalado();
    if (!di) { cuna.setEnabled(false); if (!dron.activo) dron.desmontar(); return; }
    const l = dockLocal(di.nodo); cuna.setEnabled(true); cuna.parent = view.root; cuna.position.copyFrom(l);
    if (!dron.activo) dron.acoplar(view.root, l);
  };
  dron.onGuardado = () => {
    hudDron.hidden = true; document.getElementById('app')?.classList.remove('modo-dron'); cam.setModo(cam.modo === 'proa' ? 'seguimiento' : cam.modo);
    if (app.manual) { controls.attach(); app.aviso('Dron recuperado: vuelves a pilotar el submarino'); }
  };
  const alternarDron = () => { if (dron.activo) { dron.recoger(); app.aviso('El dron vuelve al submarino…'); } else soltarDron(); };
  btnDron.addEventListener('click', () => { alternarDron(); btnDron.blur(); });
  addEventListener('keydown', (e) => {
    if (e.repeat || !app.manual || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
    if (e.code === 'KeyR' && dron.activo) { dron.recoger(); app.aviso('Regreso automático: el dron vuelve solo al submarino'); return; } // R = regresar
    if (e.code === 'KeyT') { const cerca = !btnDron.hidden; if (dron.activo || cerca) alternarDron(); }
  });
  const sonido = new Sonido();
  // Botón de sonido (también tecla M)
  const btnSonido = document.createElement('button'); btnSonido.type = 'button'; btnSonido.id = 'btn-sonido'; btnSonido.hidden = true;
  const pintarSonido = () => { btnSonido.textContent = sonido.mudo ? '🔇 Sonido: no' : '🔊 Sonido: sí'; btnSonido.title = 'Activa o silencia el sonido ambiente (M)'; btnSonido.setAttribute('aria-pressed', String(!sonido.mudo)); };
  const alternarSonido = () => { sonido.setMudo(!sonido.mudo); pintarSonido(); };
  btnSonido.addEventListener('click', () => { alternarSonido(); btnSonido.blur(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) alternarSonido(); });
  pintarSonido(); document.getElementById('stage')?.append(btnSonido);
  // Clima atmosférico (botón y tecla K): despejado, nublado, atardecer, niebla, lluvia, tormenta
  const clima = new Clima(sm, ocean, sonido);
  const btnClima = document.createElement('button'); btnClima.type = 'button'; btnClima.id = 'btn-clima'; btnClima.hidden = true;
  const pintarClima = () => { const c = clima.actual; btnClima.textContent = `${c.icono} Clima: ${c.nombre} (K)`; btnClima.title = 'Cambia el clima: ' + CLIMAS_VISUALES.map((x) => x.nombre).join(' → '); };
  const cambiarClima = () => { const c = clima.siguiente(); pintarClima(); app.aviso(`${c.icono} Clima: ${c.nombre}`); };
  btnClima.addEventListener('click', () => { cambiarClima(); btnClima.blur(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyK' && !e.repeat && app.modo === 'agua' && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) cambiarClima(); });
  pintarClima(); document.getElementById('stage')?.append(btnClima);
  // Tutorial con voz en español (se lanza solo la primera vez tras la botadura; el botón lo repite)
  const tutorial = new Tutorial();
  const btnTutorial = document.createElement('button'); btnTutorial.type = 'button'; btnTutorial.id = 'btn-tutorial'; btnTutorial.hidden = true;
  btnTutorial.textContent = '🎓 Tutorial con voz'; btnTutorial.title = 'Una guía en español te explica cómo pilotar el submarino';
  btnTutorial.addEventListener('click', () => { if (tutorial.activo) tutorial.terminar(); else tutorial.iniciar(); btnTutorial.blur(); });
  document.getElementById('stage')?.append(btnTutorial);

  // Controles rápidos del HUD: el usuario puede despejar la vista sin detener la simulación.
  const btnHud = document.createElement('button');
  btnHud.type = 'button'; btnHud.id = 'btn-hud'; btnHud.textContent = '◉ HUD: visible';
  btnHud.title = 'Mostrar u ocultar instrumentos en pantalla (H)';
  btnHud.setAttribute('aria-pressed', 'true');
  const alternarHud = () => {
    const oculto = hudCanvas.classList.toggle('hud-oculto');
    btnHud.setAttribute('aria-pressed', String(!oculto));
    btnHud.textContent = oculto ? '◉ HUD: oculto' : '◉ HUD: visible';
    btnHud.title = oculto ? 'Mostrar instrumentos en pantalla (H)' : 'Ocultar instrumentos en pantalla (H)';
    try { localStorage.setItem('nautilus.hud-oculto', oculto ? '1' : '0'); } catch { /* almacenamiento opcional */ }
  };
  try {
    const oculto = localStorage.getItem('nautilus.hud-oculto') === '1';
    hudCanvas.classList.toggle('hud-oculto', oculto);
    btnHud.setAttribute('aria-pressed', String(!oculto));
    btnHud.textContent = oculto ? '◉ HUD: oculto' : '◉ HUD: visible';
  } catch { /* almacenamiento opcional */ }
  btnHud.addEventListener('click', alternarHud);
  document.getElementById('stage')?.append(btnHud);
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyH' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) { e.preventDefault(); alternarHud(); }
  });
  // reflejos reales en el mar: cielo, nubes, plataforma y submarino
  const listaReflejos = () => [ocean.cielo.domo, clima.nubes, ...(perfil().msaa >= 2 ? plataforma.root.getChildMeshes().filter((m) => m.getTotalVertices?.() > 0 && !/lampara|eslinga|cable/.test(m.name)) : []), ...view.root.getChildMeshes()];
  ocean.activarReflejos(listaReflejos());
  visuals.clima = clima; visuals.rayosSol(ocean.cielo, [ocean.cielo.domo, clima.nubes, ocean.cielo.sol]);
  const zonaProf = document.createElement('div'); zonaProf.id = 'zona-prof'; zonaProf.hidden = true; document.getElementById('stage')?.append(zonaProf);
  view.onReconstruido = () => { view._ezCache = null; vida.reconstruir(); visuals.registrarBrillos(); try { ocean.setReflejos(listaReflejos()); montarDron(); } catch { /* aún no hay clima o dron */ } };
  const OLEAJE = { tranquilo: 0.75, suave: 1.05, fuerte: 1.5 };
  // Casco transparente (botón arriba a la derecha o tecla X) para ver el interior durante el pilotaje.
  const btnCasco = document.createElement('button');
  btnCasco.id = 'btn-casco'; btnCasco.type = 'button'; btnCasco.hidden = true;
  const escenaVisible = () => document.getElementById('main')?.classList.contains('con-escena');
  document.getElementById('stage')?.append(btnCasco);
  const pintarBtnCasco = () => { const t = view.hullAlpha < 0.95; btnCasco.textContent = t ? 'Casco: transparente' : 'Casco: opaco'; btnCasco.setAttribute('aria-pressed', String(t)); btnCasco.title = 'Alterna casco transparente (X)'; };
  const alternarCasco = () => { view.setCascoAlpha(view.hullAlpha < 0.95 ? 1 : 0.22); pintarBtnCasco(); };
  btnCasco.addEventListener('click', () => { alternarCasco(); btnCasco.blur(); });
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyX' || e.repeat || !escenaVisible() || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
    alternarCasco();
  });
  // El botón vive mientras haya escena (montaje o pilotaje); se actualiza al mostrar/ocultar la escena sin polling continuo.
  const actualizarBtnCasco = () => { const v = !!escenaVisible(); if (btnCasco.hidden === v) btnCasco.hidden = !v; if (v) pintarBtnCasco(); };
  let manualPrevio = false, dentroPrevio = false;

  // Primera persona en la cabina: arrastrar el ratón para mirar y F para caminar por dentro del casco.
  const btnCaminar = document.createElement('button');
  btnCaminar.id = 'btn-caminar'; btnCaminar.type = 'button'; btnCaminar.hidden = true;
  const pintarCaminar = () => { const c = view.caminando; btnCaminar.textContent = c ? 'Caminando: WASD · flechas (F)' : 'Caminar por dentro (F)'; btnCaminar.setAttribute('aria-pressed', String(c)); btnCaminar.title = 'Caminar por la cabina / volver a pilotar (F)'; };
  const alternarCaminar = () => { if (!app.manual || !view.dentro) return; view.setCaminar(!view.caminando); controls.caminando = view.caminando; pintarCaminar(); };
  btnCaminar.addEventListener('click', () => { alternarCaminar(); btnCaminar.blur(); });
  document.getElementById('stage')?.append(btnCaminar);
  addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) alternarCaminar(); });
  // Explorar el interior (botón o tecla I): entra a la cabina en primera persona y camina por dentro; otra vez para salir
  const btnInterior = document.createElement('button'); btnInterior.id = 'btn-interior'; btnInterior.type = 'button'; btnInterior.hidden = true;
  btnInterior.textContent = '🚪 Explorar interior (I)'; btnInterior.title = 'Entra y recorre el interior del submarino';
  const explorarInterior = () => {
    if (!app.manual || app.intro || dron.activo) return;
    if (view.dentro) { if (view.caminando) alternarCaminar(); cam.setModo('seguimiento'); telemetry.setCamara?.('seguimiento'); app.aviso('Vuelves a la vista exterior'); return; }
    cam.setModo('proa'); telemetry.setCamara?.('proa');
    setTimeout(() => { if (view.dentro && !view.caminando) alternarCaminar(); app.aviso('Interior: WASD para caminar · arrastra para mirar · I para salir'); }, 120);
  };
  btnInterior.addEventListener('click', () => { explorarInterior(); btnInterior.blur(); });
  document.getElementById('stage')?.append(btnInterior);
  addEventListener('keydown', (e) => { if (e.code === 'KeyI' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) explorarInterior(); });
  { // mirar alrededor arrastrando (ratón o dedo) sobre la escena
    const stage = document.getElementById('stage'); let ult = null;
    stage?.addEventListener('pointerdown', (e) => { if (!view.dentro || e.target.closest('button, #mando-cabina, #btn-casco, #btn-caminar')) return; ult = { x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch { /* sin captura */ } });
    stage?.addEventListener('pointermove', (e) => { if (!ult || !view.dentro) return; view.girar((e.clientX - ult.x) * 0.0045, -(e.clientY - ult.y) * 0.0045); ult = { x: e.clientX, y: e.clientY }; });
    const fin = () => { ult = null; };
    stage?.addEventListener('pointerup', fin); stage?.addEventListener('pointercancel', fin);
  }

  // Mando de cabina: solo en primera persona (cámara de proa) y con el timón/controles instalados.
  const mando = document.createElement('div');
  mando.id = 'mando-cabina'; mando.hidden = true; mando.setAttribute('role', 'group'); mando.setAttribute('aria-label', 'Mando de cabina');
  const mantener = (txt, code, titulo) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.title = titulo;
    const dn = (e) => { e.preventDefault(); controls.presionar(code); b.classList.add('activo'); try { b.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
    const up = () => { controls.soltar(code); b.classList.remove('activo'); };
    b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    return b;
  };
  const fila = (...bs) => { const f = document.createElement('div'); f.className = 'fila'; f.append(...bs); return f; };
  const btnLuces = document.createElement('button'); btnLuces.type = 'button'; btnLuces.id = 'btn-luces';
  let lucesOn = true;
  // Botón de focos siempre visible durante el pilotaje (además del que hay en el mando de cabina).
  const btnFocos = document.createElement('button'); btnFocos.type = 'button'; btnFocos.id = 'btn-focos'; btnFocos.hidden = true;
  const pintarLuces = () => {
    btnLuces.textContent = lucesOn ? 'Luces: encendidas (L)' : 'Luces: apagadas (L)'; btnLuces.setAttribute('aria-pressed', String(lucesOn));
    btnFocos.textContent = lucesOn ? '💡 Focos: encendidos (L)' : '💡 Focos: apagados (L)'; btnFocos.setAttribute('aria-pressed', String(lucesOn)); btnFocos.classList.toggle('apagado', !lucesOn);
    btnFocos.title = 'Enciende o apaga los focos del submarino (L)';
  };
  const alternarLuces = () => { lucesOn = !lucesOn; view.setLuces(lucesOn); dron.setLuces(lucesOn); pintarLuces(); app.aviso(lucesOn ? 'Focos encendidos' : 'Focos apagados'); };
  btnLuces.addEventListener('click', () => { alternarLuces(); btnLuces.blur(); });
  btnFocos.addEventListener('click', () => { alternarLuces(); btnFocos.blur(); });
  document.getElementById('stage')?.append(btnFocos);
  const titulo = document.createElement('strong'); titulo.textContent = 'Mando de cabina';
  mando.append(titulo, fila(mantener('▲ Acelerar', 'KeyW', 'Aumenta el empuje (W)'), mantener('▼ Frenar', 'KeyS', 'Reduce el empuje (S)')),
    fila(mantener('◀ Timón', 'KeyA', 'Timón a la izquierda (A)'), mantener('Timón ▶', 'KeyD', 'Timón a la derecha (D)')),
    fila(mantener('Subir', 'KeyQ', 'Vaciar lastre (Q)'), mantener('Bajar', 'KeyE', 'Llenar lastre (E)')), btnLuces);
  pintarLuces();
  document.getElementById('stage')?.append(mando);
  const tieneTimon = () => {
    const slot = assembly.slot('controles'), it = assembly.get('controles');
    if (!it) return false;
    const u = revisarUbicacion(it.part, it.posRel ?? slot.posRel, zonaEfectiva(slot, it.posRel));
    return !u || u.factor > 0;
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat && app.manual && !app.intro && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) alternarLuces(); });
  const sincronizarCabina = (depthM) => {
    const manual = !!app.manual;
    btnAjustesPiloto.hidden = !(manual && !app.intro);
    if (btnPausa.hidden === (manual && !app.intro)) btnPausa.hidden = !(manual && !app.intro);
    if (!(manual && !app.intro) && asistente.activo) { asistente.soltarTodo(); pintarAsistente(); }
    if (!(manual && !app.intro) && loop.pausaUsuario) loop.setPausa(false); // al salir del pilotaje nunca queda pausado
    if (btnAjustesPiloto.hidden && !panelAjustesPiloto.hidden) {
      panelAjustesPiloto.hidden = true; btnAjustesPiloto.setAttribute('aria-expanded', 'false');
    }
    if (manual && !manualPrevio) view.setCascoAlpha(1); // el pilotaje arranca con casco sólido
    manualPrevio = manual;
    const dentro = manual && cam.modo === 'proa';
    view.setDentro(dentro); visuals.dentro = dentro;
    if (btnFocos.hidden === (manual && !app.intro)) btnFocos.hidden = !(manual && !app.intro);
    // dentro de la cabina no puede haber partículas de agua flotando
    if (dentro !== particulasFuera) { particulasFuera = dentro; if (dentro) particles.detener(); else if (app.modo === 'agua') particles.iniciar(); }
    if (dentro !== dentroPrevio) { dentroPrevio = dentro; if (dentro) app.aviso('Primera persona: arrastra el ratón para mirar · F para caminar por dentro'); }
    if (!dentro) controls.caminando = false;
    { const vI = manual && !app.intro; if (btnInterior.hidden === vI) btnInterior.hidden = !vI; const ti = dentro ? '🚪 Salir del interior (I)' : '🚪 Explorar interior (I)'; if (btnInterior.textContent !== ti) btnInterior.textContent = ti; }
    const verCaminar = dentro; if (btnCaminar.hidden === verCaminar) { btnCaminar.hidden = !verCaminar; } if (verCaminar) pintarCaminar();
    const mandoVisible = dentro && tieneTimon();
    if (mando.hidden === mandoVisible) { mando.hidden = !mandoVisible; if (!mandoVisible) { for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE']) controls.soltar(c); } }
    view.interior?.actualizarMar(Math.exp(-Math.max(0, depthM) / 35));
  };
  // El fondo y el arrecife solo se dibujan si la niebla deja verlos (a 250 m, desde poca profundidad son invisibles:
  // dibujarlos igual costaba mucho). Sobre el agua tampoco, para que no se vea una 'isla' pálida a través de la superficie.
  let particulasFuera = false, plantasOn = null, fondoOn = null;
  const actualizarAgua = (profM) => {
    ocean.update(profM);
    const cp = sm.scene.activeCamera?.globalPosition, alto = cp ? cp.y - seabed.heightAt(cp.x, cp.z) : 999;
    const nf = (sm.scene.fogDensity * alto) ** 2, visible = profM > 3 && (fondoOn ? nf < 9.5 : nf < 6.5); // histéresis: no parpadea en el límite
    if (visible !== fondoOn) { fondoOn = visible; seabed.setEnabled(visible); extras.setEnabled(visible); }
    const cerca = visible && (plantasOn ? alto < 135 : alto < 110);
    if (cerca !== plantasOn) { plantasOn = cerca; plants.setEnabled(cerca); fauna.setBentos(cerca); }
  };
  const fx = new DamageFx(sm);
  const hud = new Hud(hudCanvas);
  const controls = new ControlsModule(bus);
  // Sensibilidad del pilotaje: preferencia independiente de los parámetros de física.
  const pilotoPrefs = (() => { try { return JSON.parse(localStorage.getItem('nautilus.piloto') ?? '{}'); } catch { return {}; } })();
  controls.setSensibilidad(pilotoPrefs.sensibilidad ?? 1);
  const btnAjustesPiloto = document.createElement('button');
  btnAjustesPiloto.type = 'button'; btnAjustesPiloto.id = 'btn-ajustes-piloto';
  btnAjustesPiloto.textContent = '⚙ Pilotaje'; btnAjustesPiloto.hidden = true; btnAjustesPiloto.setAttribute('aria-expanded', 'false');
  btnAjustesPiloto.setAttribute('aria-controls', 'ajustes-piloto');
  const panelAjustesPiloto = document.createElement('section');
  panelAjustesPiloto.id = 'ajustes-piloto'; panelAjustesPiloto.hidden = true;
  panelAjustesPiloto.setAttribute('aria-label', 'Ajustes del pilotaje');
  const labelSensibilidad = document.createElement('label');
  labelSensibilidad.htmlFor = 'sensibilidad-piloto'; labelSensibilidad.textContent = 'Respuesta del acelerador';
  const rangoSensibilidad = document.createElement('input');
  rangoSensibilidad.type = 'range'; rangoSensibilidad.id = 'sensibilidad-piloto';
  rangoSensibilidad.min = '0.5'; rangoSensibilidad.max = '2'; rangoSensibilidad.step = '0.1';
  rangoSensibilidad.value = String(controls.sensibilidad);
  rangoSensibilidad.setAttribute('aria-describedby', 'sensibilidad-valor');
  const valorSensibilidad = document.createElement('output');
  valorSensibilidad.id = 'sensibilidad-valor'; valorSensibilidad.htmlFor = 'sensibilidad-piloto';
  const pintarSensibilidad = () => { valorSensibilidad.value = `${Number(rangoSensibilidad.value).toFixed(1)}×`; };
  rangoSensibilidad.addEventListener('input', () => {
    controls.setSensibilidad(rangoSensibilidad.value); pintarSensibilidad();
    try { localStorage.setItem('nautilus.piloto', JSON.stringify({ sensibilidad: controls.sensibilidad })); } catch { /* preferencia opcional */ }
  });
  pintarSensibilidad();
  panelAjustesPiloto.append(labelSensibilidad, rangoSensibilidad, valorSensibilidad);
  // Instrumentos del HUD: el estudiante elige qué ver (preferencia en `nautilus.hud`, independiente de `nautilus.piloto`).
  const instrumentosHud = cargarInstrumentos((() => { try { return localStorage; } catch { return null; } })());
  hud.setInstrumentos(instrumentosHud);
  const grupoInstrumentos = document.createElement('fieldset');
  grupoInstrumentos.id = 'hud-instrumentos';
  const leyenda = document.createElement('legend'); leyenda.textContent = 'Instrumentos visibles';
  grupoInstrumentos.append(leyenda);
  for (const { id, etiqueta } of INSTRUMENTOS) {
    const fila = document.createElement('label');
    const caja = document.createElement('input'); caja.type = 'checkbox'; caja.checked = instrumentosHud[id]; caja.dataset.instrumento = id;
    caja.addEventListener('change', () => {
      instrumentosHud[id] = caja.checked; hud.setInstrumentos(instrumentosHud);
      try { guardarInstrumentos(localStorage, instrumentosHud); } catch { /* preferencia opcional */ }
    });
    fila.append(caja, ' ' + etiqueta); grupoInstrumentos.append(fila);
  }
  // Selector de cámara: una forma visible de cambiar de vista (la tecla V sigue funcionando).
  const grupoCamara = document.createElement('fieldset'); grupoCamara.id = 'ajustes-camara';
  const leyendaCamara = document.createElement('legend'); leyendaCamara.textContent = 'Cámara (tecla V)';
  const filaCamara = document.createElement('div'); filaCamara.className = 'fila-camara';
  const botonesCamara = new Map();
  // `app` se declara más abajo: durante la construcción del panel aún no existe.
  const camaraActiva = () => { try { return !!(app.manual && !app.intro); } catch { return false; } };
  const pintarCamara = () => {
    for (const [m, b] of botonesCamara) { b.setAttribute('aria-pressed', String(cam.modo === m)); b.disabled = !camaraActiva(); }
  };
  for (const m of MODOS_CAMARA) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.camara = m; b.textContent = ETIQUETAS_CAMARA[m];
    b.addEventListener('click', () => {
      if (!camaraActiva() || cam.modo === m) return;
      cam.cambiarConTransicion(m); telemetry.setCamara?.(m); app.aviso(`Cámara: ${ETIQUETAS_CAMARA[m]}`);
    });
    botonesCamara.set(m, b); filaCamara.append(b);
  }
  grupoCamara.append(leyendaCamara, filaCamara);
  cam.alCambiarModo = pintarCamara;
  pintarCamara();
  panelAjustesPiloto.append(grupoCamara);
  panelAjustesPiloto.append(grupoInstrumentos);
  // Teclas del pilotaje: asignación personalizable (preferencia `nautilus.teclas`).
  let teclas = cargarTeclas((() => { try { return localStorage; } catch { return null; } })());
  controls.setTeclas(teclas);
  const grupoTeclas = document.createElement('fieldset'); grupoTeclas.id = 'ajustes-teclas';
  const leyendaTeclas = document.createElement('legend'); leyendaTeclas.textContent = 'Teclas de pilotaje';
  const msgTeclas = document.createElement('p'); msgTeclas.id = 'teclas-mensaje'; msgTeclas.setAttribute('role', 'status'); msgTeclas.textContent = 'Elige una acción y pulsa la nueva tecla (Esc cancela). Las flechas siguen activas.';
  grupoTeclas.append(leyendaTeclas);
  const botonesTecla = new Map();
  const pintarTeclas = () => { for (const a of ACCIONES) { const b = botonesTecla.get(a.id); b.textContent = `${a.etiqueta}: ${nombreTecla(teclas[a.id])}`; b.setAttribute('aria-label', `${a.etiqueta}, tecla ${nombreTecla(teclas[a.id])}. Pulsa para cambiar`); } };
  const aplicarTeclas = (nuevas) => {
    teclas = nuevas; controls.setTeclas(teclas);
    try { guardarTeclas(localStorage, teclas); } catch { /* preferencia opcional */ }
    pintarTeclas(); bus.emit('teclas-cambiadas', teclas);
  };
  let capturando = null;
  const terminarCaptura = () => { if (!capturando) return; removeEventListener('keydown', capturando.fn, true); capturando.btn.removeAttribute('data-capturando'); capturando = null; };
  for (const a of ACCIONES) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.accion = a.id; botonesTecla.set(a.id, b);
    b.addEventListener('click', () => {
      terminarCaptura(); b.dataset.capturando = 'true'; msgTeclas.textContent = `Pulsa la nueva tecla para «${a.etiqueta}» (Esc cancela).`;
      const fn = (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.code === 'Escape') { msgTeclas.textContent = 'Cambio cancelado.'; terminarCaptura(); return; }
        if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return;
        const v = validarAsignacion(teclas, a.id, e.code);
        if (!v.ok) { msgTeclas.textContent = v.motivo + ' Prueba con otra tecla.'; return; }
        aplicarTeclas({ ...teclas, [a.id]: e.code }); msgTeclas.textContent = `«${a.etiqueta}» ahora es ${nombreTecla(e.code)}.`; terminarCaptura(); b.focus();
      };
      capturando = { fn, btn: b }; addEventListener('keydown', fn, true);
    });
    grupoTeclas.append(b);
  }
  const btnRestablecerTeclas = document.createElement('button'); btnRestablecerTeclas.type = 'button'; btnRestablecerTeclas.id = 'teclas-restablecer'; btnRestablecerTeclas.textContent = 'Restablecer teclas';
  btnRestablecerTeclas.addEventListener('click', () => { terminarCaptura(); aplicarTeclas(teclasPorDefecto()); msgTeclas.textContent = 'Teclas restablecidas (W A S D Z C E Q).'; });
  grupoTeclas.append(btnRestablecerTeclas, msgTeclas); pintarTeclas();
  panelAjustesPiloto.append(grupoTeclas);
  panelAjustesPiloto.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !capturando) { panelAjustesPiloto.hidden = true; btnAjustesPiloto.setAttribute('aria-expanded', 'false'); btnAjustesPiloto.focus(); } });
  btnAjustesPiloto.addEventListener('click', () => {
    const abierto = panelAjustesPiloto.hidden;
    panelAjustesPiloto.hidden = !abierto; btnAjustesPiloto.setAttribute('aria-expanded', String(abierto)); if (abierto) { pintarCamara(); pintarMisiones(); pintarDescubrimientos(); }
    if (abierto) rangoSensibilidad.focus();
  });
  document.getElementById('stage')?.append(btnAjustesPiloto, panelAjustesPiloto);
  // Pausa: congela la simulación (física, controles, telemetría); no es solo un panel encima.
  const btnPausa = document.createElement('button');
  btnPausa.type = 'button'; btnPausa.id = 'btn-pausa'; btnPausa.hidden = true;
  btnPausa.textContent = '⏸ Pausa'; btnPausa.setAttribute('aria-pressed', 'false'); btnPausa.title = 'Pausar o reanudar la simulación (P)';
  const avisoPausa = document.createElement('div');
  avisoPausa.id = 'aviso-pausa'; avisoPausa.hidden = true; avisoPausa.setAttribute('role', 'status');
  const textoPausa = document.createElement('span'); textoPausa.textContent = 'PAUSA · la simulación está detenida';
  const btnReanudar = document.createElement('button'); btnReanudar.type = 'button'; btnReanudar.textContent = '▶ Reanudar';
  avisoPausa.append(textoPausa, btnReanudar);
  const alternarPausa = () => { if (btnPausa.hidden && !loop.pausaUsuario) return; loop.alternarPausa(); };
  btnPausa.addEventListener('click', () => { alternarPausa(); btnPausa.blur(); });
  btnReanudar.addEventListener('click', () => { alternarPausa(); document.getElementById('render')?.focus?.(); });
  bus.on('pausa-alternar', alternarPausa);
  // Zona de estado inferior: apila (de abajo hacia arriba) el aviso de pausa y el indicador del asistente sin depender de sus alturas.
  const zonaEstado = document.createElement('div'); zonaEstado.id = 'zona-estado';
  zonaEstado.append(avisoPausa);
  document.getElementById('stage')?.append(btnPausa, zonaEstado);
  // Asistente de pilotaje (principiantes): mantiene profundidad y/o rumbo; el control manual del mismo eje lo suelta.
  const asistente = new Autopilot();
  const grupoAsistente = document.createElement('fieldset'); grupoAsistente.id = 'ajustes-asistente';
  const leyendaAsistente = document.createElement('legend'); leyendaAsistente.textContent = 'Asistente de pilotaje';
  const mkBoton = (id, texto, ayuda) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = texto; b.title = ayuda; return b; };
  const btnAsistProf = mkBoton('asist-profundidad', 'Mantener profundidad (U)', 'Fija la profundidad actual usando el lastre');
  const btnAsistRumbo = mkBoton('asist-rumbo', 'Mantener rumbo (O)', 'Fija el rumbo actual usando el timón; requiere avanzar');
  btnAsistProf.setAttribute('aria-pressed', 'false'); btnAsistRumbo.setAttribute('aria-pressed', 'false');
  const btnProfMas = mkBoton('asist-prof-mas', 'Objetivo +5 m', 'Aumenta la profundidad objetivo'), btnProfMenos = mkBoton('asist-prof-menos', 'Objetivo −5 m', 'Reduce la profundidad objetivo');
  const estadoAsistente = document.createElement('div'); estadoAsistente.id = 'estado-asistente'; estadoAsistente.hidden = true; estadoAsistente.setAttribute('role', 'status');
  const notaAsistente = document.createElement('p'); notaAsistente.textContent = 'Si usas Q/E (lastre) o A/D (timón), el asistente de ese eje se desactiva y tú tienes el control.';
  grupoAsistente.append(leyendaAsistente, btnAsistProf, btnAsistRumbo, btnProfMenos, btnProfMas, notaAsistente);
  panelAjustesPiloto.append(grupoAsistente);
  const profMaxAsistente = () => { const st = app.manual?.stats; return st?.profundidadDisenoM > 0 ? Math.floor(st.profundidadDisenoM * (st.alertaProfundidadFrac ?? 0.85) * 0.9) : Infinity; };
  const pintarAsistente = () => {
    const p = asistente.profundidad, r = asistente.rumbo;
    btnAsistProf.setAttribute('aria-pressed', String(p.activo)); btnAsistRumbo.setAttribute('aria-pressed', String(r.activo));
    btnProfMas.disabled = btnProfMenos.disabled = !p.activo;
    const partes = []; if (p.activo) partes.push(`Profundidad ${Math.round(p.objetivoM)} m`); if (r.activo) partes.push(`Rumbo ${Math.round(r.objetivoDeg)}°`);
    estadoAsistente.hidden = !partes.length; estadoAsistente.textContent = partes.length ? `ASISTENTE · ${partes.join(' · ')}` : '';
  };
  const alternarAsistProf = () => {
    const m = app.manual; if (!m || app.intro) return;
    if (asistente.profundidad.activo) asistente.soltarProfundidad();
    else { const sn = m.phys.snapshot(); asistente.fijarProfundidad(sn, Math.min(Math.max(1, Math.round(sn.depthM)), profMaxAsistente()), m.phys.neutralFill()); }
    pintarAsistente();
  };
  const alternarAsistRumbo = () => {
    const m = app.manual; if (!m || app.intro) return;
    if (asistente.rumbo.activo) asistente.soltarRumbo(); else asistente.fijarRumbo(m.phys.snapshot(), Math.round(m.phys.snapshot().headingDeg));
    pintarAsistente();
  };
  btnAsistProf.addEventListener('click', alternarAsistProf); btnAsistRumbo.addEventListener('click', alternarAsistRumbo);
  btnProfMas.addEventListener('click', () => { asistente.mover(5, profMaxAsistente()); pintarAsistente(); });
  btnProfMenos.addEventListener('click', () => { asistente.mover(-5, profMaxAsistente()); pintarAsistente(); });
  bus.on('asistente-profundidad', alternarAsistProf); bus.on('asistente-rumbo', alternarAsistRumbo);
  zonaEstado.append(estadoAsistente);

  // ── Misiones de exploración: objetivos verificables con datos de la simulación (ver Misiones.js) ──
  const almacenMisiones = localStorageSeguro();
  let misionProg = null;
  const estadoMision = document.createElement('div'); estadoMision.id = 'estado-mision'; estadoMision.hidden = true; estadoMision.setAttribute('role', 'status');
  document.getElementById('stage')?.append(estadoMision);
  const grupoMisiones = document.createElement('fieldset'); grupoMisiones.id = 'ajustes-misiones';
  const leyendaMisiones = document.createElement('legend'); leyendaMisiones.textContent = 'Misiones de exploración';
  const listaMisiones = document.createElement('div'); listaMisiones.className = 'lista-misiones';
  const detalleMision = document.createElement('p'); detalleMision.id = 'mision-detalle';
  const btnAbandonarMision = mkBoton('mision-abandonar', 'Abandonar misión', 'Deja la misión en curso sin penalización'); btnAbandonarMision.hidden = true;
  // Ciclo STEAM: predecir → observar → explicar (formulario de predicción y tarjeta de reflexión)
  const formPred = document.createElement('div'); formPred.id = 'mision-prediccion'; formPred.hidden = true;
  const pEnun = document.createElement('p'); pEnun.id = 'prediccion-enunciado'; const pForm = document.createElement('small'); pForm.id = 'prediccion-formula';
  const etiquetaPred = document.createElement('label'); etiquetaPred.htmlFor = 'prediccion-valor'; etiquetaPred.textContent = 'Tu estimación (atm)';
  const inputPred = document.createElement('input'); inputPred.id = 'prediccion-valor'; inputPred.type = 'text'; inputPred.inputMode = 'decimal'; inputPred.autocomplete = 'off'; inputPred.placeholder = 'p. ej. 19,5';
  const errPred = document.createElement('small'); errPred.id = 'prediccion-error'; errPred.setAttribute('role', 'alert');
  const btnPredOk = mkBoton('prediccion-aceptar', 'Predecir y aceptar misión', 'Guarda tu estimación y empieza la misión');
  const btnPredOmitir = mkBoton('prediccion-omitir', 'Aceptar sin predecir', 'Empieza la misión sin estimar la presión');
  const btnPredCancelar = mkBoton('prediccion-cancelar', 'Cancelar', 'Vuelve a la lista de misiones');
  formPred.append(pEnun, pForm, etiquetaPred, inputPred, errPred, btnPredOk, btnPredOmitir, btnPredCancelar);
  const reflexion = document.createElement('div'); reflexion.id = 'mision-reflexion'; reflexion.hidden = true; reflexion.setAttribute('role', 'status');
  grupoMisiones.append(leyendaMisiones, listaMisiones, detalleMision, formPred, btnAbandonarMision, reflexion);
  panelAjustesPiloto.append(grupoMisiones);
  // `app` se declara más abajo: nada de esto se ejecuta durante la construcción, solo por eventos.
  const contextoMisiones = () => ({ profTitanicM: Math.max(0, -sitioTitanic.fondoY), profDisenoM: app.manual?.stats?.profundidadDisenoM ?? 0 });
  const misionesActivas = () => !!(app.manual && !app.intro);
  const pintarMisiones = () => {
    const hechas = cargarMisiones(almacenMisiones).completadas, ok = misionesActivas();
    listaMisiones.replaceChildren();
    for (const def of crearMisiones(contextoMisiones())) {
      const fila = document.createElement('div'); fila.className = 'mision';
      const b = document.createElement('button'); b.type = 'button'; b.dataset.mision = def.id;
      b.textContent = `${hechas[def.id] ? '✔ ' : ''}${def.titulo}`; b.disabled = !ok || !def.disponible;
      b.setAttribute('aria-pressed', String(misionProg?.mision.id === def.id && misionProg.estado === 'activa'));
      b.title = def.disponible ? def.resumen : `Requiere: ${def.requisito}`;
      b.addEventListener('click', () => elegirMision(def));
      b.addEventListener('focus', () => { detalleMision.textContent = `${def.resumen} Aprendes: ${def.competencia}`; });
      b.addEventListener('mouseenter', () => { detalleMision.textContent = `${def.resumen} Aprendes: ${def.competencia}`; });
      fila.append(b);
      if (!def.disponible) { const r = document.createElement('small'); r.textContent = `Bloqueada. Requiere: ${def.requisito}`; fila.append(r); }
      else if (hechas[def.id]) { const r = document.createElement('small'); r.textContent = `Cumplida ${hechas[def.id].veces} ${hechas[def.id].veces === 1 ? 'vez' : 'veces'}`; fila.append(r); }
      listaMisiones.append(fila);
    }
    if (!ok) detalleMision.textContent = 'Las misiones se aceptan durante el pilotaje manual.';
    else if (!detalleMision.textContent || /pilotaje manual\.$/.test(detalleMision.textContent)) detalleMision.textContent = 'Elige una misión para ver qué se pide y qué aprenderás.';
    btnAbandonarMision.hidden = !(misionProg && misionProg.estado === 'activa');
  };
  const abandonarMision = (aviso = false) => {
    cerrarFormPred();
    const habia = misionProg && misionProg.estado === 'activa'; misionProg = null; estadoMision.hidden = true; estadoMision.textContent = '';
    if (habia && aviso) app.aviso('Misión abandonada');
    pintarMisiones();
  };
  const ctxSteam = () => { const w = app.manual.world, env = app.manual.env; return { presionAbsAtm: (h) => presionAbsolutaPa(w, env, h) / 101325, rhoSuperficie: densidadAgua(w, env, 0), g: w.gravedad, patmAtm: w.presionAtmosfericaPa / 101325 }; };
  let defPendiente = null;
  const cerrarFormPred = () => { defPendiente = null; formPred.hidden = true; errPred.textContent = ''; inputPred.value = ''; };
  /** Si la misión pide bajar a una profundidad, primero se pide predecir la presión; si no, empieza directamente. */
  const elegirMision = (def) => {
    if (!app.manual || app.intro || !def?.disponible) return;
    let pred = null; try { pred = crearPrediccion(def, ctxSteam()); } catch { pred = null; }
    if (!pred) { iniciarMision(def.id); return; }
    defPendiente = def; pEnun.textContent = pred.enunciado; pForm.textContent = pred.formula; errPred.textContent = ''; inputPred.value = ''; reflexion.hidden = true; formPred.hidden = false; inputPred.focus();
  };
  const iniciarMision = (id, valorAtm = null) => {
    const m = app.manual; if (!m || app.intro) return;
    const def = crearMisiones(contextoMisiones()).find((x) => x.id === id); if (!def?.disponible) return;
    misionProg = new ProgresoMision(def, m.phys.snapshot().t);
    if (valorAtm !== null) { try { const pred = crearPrediccion(def, ctxSteam()); if (pred) misionProg.prediccion = { pred, valorAtm, evaluada: false }; } catch { /* sin predicción */ } }
    cerrarFormPred(); reflexion.hidden = true;
    app.aviso(`Misión aceptada: ${def.titulo}`); pintarMisiones();
  };
  btnPredOk.addEventListener('click', () => {
    const v = leerValorAtm(inputPred.value); if (v === null) { errPred.textContent = 'Escribe un número mayor que 0 (puedes usar coma decimal).'; inputPred.focus(); return; }
    if (defPendiente) iniciarMision(defPendiente.id, v);
  });
  inputPred.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') btnPredOk.click(); }); // no pilotar al escribir
  btnPredOmitir.addEventListener('click', () => { if (defPendiente) iniciarMision(defPendiente.id); });
  btnPredCancelar.addEventListener('click', cerrarFormPred);
  /** Al llegar a la profundidad objetivo se compara la estimación con lo que mide la simulación y se explica la diferencia. */
  const evaluarCicloSteam = (p, sn, sinLlegar = false) => {
    const pr = p.prediccion; if (!pr || pr.evaluada || !(sinLlegar || sn.depthM >= pr.pred.h)) return;
    pr.evaluada = true; const ev = evaluarPrediccion(pr.pred, pr.valorAtm, sinLlegar ? null : sn.pressureAtm); if (!ev) return;
    reflexion.replaceChildren(); const t = document.createElement('strong'); t.textContent = ev.exito ? '📏 Predicción: ¡buen cálculo!' : '📏 Predicción: revisemos la diferencia'; reflexion.append(t);
    for (const l of ev.lineas) { const q = document.createElement('p'); q.textContent = l; reflexion.append(q); } reflexion.hidden = false;
    const r = resumenIntento(pr.pred, ev);
    app.registrarBitacora?.('prediccion-mision', r); // los contadores de aciertos/fallos de matemáticas salen del evento estandarizado (si no es modo espejo)
    if (!app.soloLectura) bus.emit('matematicas_intento', { proyecto_id, ...r });
  };
  btnAbandonarMision.addEventListener('click', () => abandonarMision(true));
  /** Se llama en cada fotograma del pilotaje: evalúa los objetivos, actualiza el seguimiento y cierra la misión. */
  const actualizarMision = (m) => {
    const p = misionProg; if (!p) return;
    if (p.estado === 'activa') {
      const sn = m.phys.snapshot(), pos = view.root.position, popa = titanic.popaMundo;
      evaluarCicloSteam(p, sn);
      p.actualizar({ t: sn.t, depthM: sn.depthM, soc: sn.soc, powered: sn.powered, colapsado: sn.colapsado, profDisenoM: m.stats.profundidadDisenoM,
        dist: { titanic: titanic.distancia(pos), popa: Math.hypot(pos.x - popa.x, pos.z - popa.z) } });
    }
    let guia = null; const o = p.objetivoActual;
    if (p.estado === 'activa' && o?.tipo === 'cerca') {
      const objetivo = o.poi === 'popa' ? titanic.popaMundo : titanic.centroMundo;
      const g = guiaHaciaPunto(view.root.position, objetivo, Math.atan2(view.adelante.x, view.adelante.z)), medida = p.valores[p.actual];
      // la distancia mostrada es la misma que decide el objetivo (al eje del casco hundido); el rumbo apunta al centro
      guia = { nombre: o.poi === 'popa' ? 'Popa' : 'Titanic', ...g, distM: Number.isFinite(medida) ? medida : g.distM };
    }
    const texto = textoSeguimiento(p, guia).join('\n');
    estadoMision.hidden = false; estadoMision.dataset.estado = p.estado;
    if (estadoMision.textContent !== texto) estadoMision.textContent = texto;
    if (p.estado !== 'activa' && !p.cerrada) {
      p.cerrada = true;
      const datos = { misionId: p.mision.id, titulo: p.mision.titulo, duracionS: p.duracionS, profundidadMaxM: p.profMaxM, motivo: p.motivoFallo };
      if (p.estado === 'completada') {
        if (!app.soloLectura) registrarMisionCompletada(almacenMisiones, p.mision.id);
        app.aviso(`🎯 Misión cumplida: ${p.mision.titulo}`); app.registrarBitacora?.('mision-completada', datos);
        telemetry.event('mision-completada', { proyecto_id, ...datos }); // sin exito/acierto: no altera los contadores de evaluación
      } else { evaluarCicloSteam(p, m.phys.snapshot(), true); app.aviso(`Misión fallida: ${p.motivoFallo}. Puedes intentarlo de nuevo.`); app.registrarBitacora?.('mision-fallida', datos); telemetry.event('mision-fallida', { proyecto_id, ...datos }); }
      pintarMisiones();
      setTimeout(() => { if (misionProg === p) { misionProg = null; estadoMision.hidden = true; estadoMision.textContent = ''; pintarMisiones(); } }, 9000);
    }
  };
  // ---- Descubrimientos del pecio: se desbloquean al acercarse de verdad a cada elemento (solo pilotaje manual) ----
  const almacenDesc = localStorageSeguro(); const descSesion = new Set(); let tDesc = 0;
  const grupoDesc = document.createElement('fieldset'); grupoDesc.id = 'ajustes-descubrimientos';
  const leyendaDesc = document.createElement('legend'); const listaDesc = document.createElement('div'); listaDesc.className = 'lista-misiones';
  const fichaDesc = document.createElement('p'); fichaDesc.id = 'descubrimiento-ficha'; fichaDesc.textContent = 'Acércate a los restos del pecio para descubrirlos.';
  grupoDesc.append(leyendaDesc, listaDesc, fichaDesc); panelAjustesPiloto.append(grupoDesc);
  const idsVistos = () => new Set([...Object.keys(cargarDescubrimientos(almacenDesc).vistos), ...descSesion]);
  const pintarDescubrimientos = () => {
    const vistos = idsVistos(); leyendaDesc.textContent = `Descubrimientos (${vistos.size}/${DESCUBRIMIENTOS.length})`; listaDesc.replaceChildren();
    for (const d of DESCUBRIMIENTOS) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.descubrimiento = d.id; const visto = vistos.has(d.id);
      b.textContent = visto ? `🔎 ${d.nombre}` : '❔ Sin descubrir'; b.setAttribute('aria-pressed', 'false');
      b.title = visto ? d.nombre : `Pista: ${d.pista}`;
      b.addEventListener('click', () => { fichaDesc.textContent = visto ? `${d.nombre}. ${d.ficha}` : `Pista: ${d.pista}`; });
      listaDesc.append(b);
    }
  };
  const actualizarDescubrimientos = (m) => {
    const ahora = performance.now(); if (ahora - tDesc < 500) return; tDesc = ahora;
    const pos = view.root.position, pi = titanic.puntosInteres(), cerca = (q) => q ? { distM: Math.hypot(pos.x - q.x, pos.z - q.z), dyM: pos.y - q.y } : null;
    let calderas = null; for (const w of pi.calderas) { const c = cerca(w); if (c && (!calderas || c.distM < calderas.distM)) calderas = c; }
    const nuevos = detectarNuevos({ proa: { distM: titanic.distancia(pos), dyM: Math.max(0, Math.abs(pos.y - (titanic.centroMundo.y + 8)) - 12) },
      mastil: cerca(pi.mastil), helice: cerca(pi.helice), timon: cerca(pi.timon), calderas, restos: cerca(pi.restos) }, idsVistos());
    for (const id of nuevos) {
      const d = DESCUBRIMIENTOS.find((x) => x.id === id);
      descSesion.add(id); if (!app.soloLectura) registrarDescubrimiento(almacenDesc, id);
      app.aviso(`🔎 Descubrimiento: ${d.nombre}`); fichaDesc.textContent = `${d.nombre}. ${d.ficha}`;
      const datosD = { id, nombre: d.nombre, profundidadM: m.phys.snapshot().depthM };
      app.registrarBitacora?.('descubrimiento', datosD); telemetry.event('descubrimiento', { proyecto_id, ...datosD });
    }
    if (nuevos.length) pintarDescubrimientos();
  };
  pintarDescubrimientos();
  const proyecto_id = datos.manifest.proyecto_id || 'submarino-exploracion-3d';
  const alumnoId = obtenerAlumnoId();
  const soloLectura = esModoSoloLectura();
  const catalog = new PartsCatalog(datos.parts, datos.materials, datos.partTypes);
  const assembly = new Assembly(catalog, datos.rules, proyecto_id);
  const telemetry = new Telemetry({ ...datos.manifest.telemetry, proyecto_id, camara: cam.modo });
  const evaluacion = new Evaluacion(telemetry, { proyecto_id, manifest: datos.manifest, pesos: pesosDesdeRubrica(datos.rubrica) }); // E3 objetivos del manifest · F3 pesos de la rúbrica oficial
  precargar(['alerta', 'bateria', 'velocidad', 'profundidad', 'presion', 'motor']);

  const el = { main: document.getElementById('main'), panel: document.getElementById('panel'), stage: document.getElementById('stage'), controlStatus: document.getElementById('control-status'), nav: document.getElementById('nav'),
    pasos: document.getElementById('pasos'), toasts: document.getElementById('toasts'), ayuda: document.getElementById('ayuda') };

  // Controles de visualización: el menú puede plegarse y la prueba puede ocupar toda la pantalla.
  const appRoot = document.getElementById('app');
  const btnSidebar = document.getElementById('btn-sidebar');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const controlesInmersivos = document.getElementById('controles-inmersivos');
  const btnMenuInmersivo = document.getElementById('btn-menu-inmersivo');
  const btnCerrarMenuInmersivo = document.getElementById('btn-cerrar-menu-inmersivo');
  const btnSalirInmersivo = document.getElementById('btn-salir-inmersivo');
  const sidebar = document.getElementById('sidebar');
  // Recupera la preferencia de navegación sin impedir que el usuario la cambie.
  // En pantallas pequeñas el menú es un cajón que tapa el contenido: sin preferencia guardada arranca cerrado.
  const pantallaPequena = () => { try { return matchMedia('(max-width: 900px)').matches; } catch { return false; } };
  const aplicarMenu = (oculto) => {
    appRoot.classList.toggle('sidebar-oculto', oculto);
    btnSidebar?.setAttribute('aria-expanded', String(!oculto));
    if (btnSidebar) { btnSidebar.title = oculto ? 'Mostrar menú lateral' : 'Ocultar menú lateral'; btnSidebar.setAttribute('aria-label', btnSidebar.title); btnSidebar.querySelector('span').textContent = oculto ? 'Mostrar menú' : 'Ocultar menú'; }
  };
  let menuGuardado = null;
  try { menuGuardado = localStorage.getItem('nautilus.sidebar-oculto'); } catch { /* almacenamiento opcional */ }
  aplicarMenu(menuGuardado === null ? pantallaPequena() : menuGuardado === '1');
  /** Tras navegar en una pantalla pequeña el cajón se cierra (sin cambiar la preferencia guardada). */
  const cerrarMenuSiEsCajon = () => { if (pantallaPequena() && !appRoot.classList.contains('sidebar-oculto')) { aplicarMenu(true); requestAnimationFrame(() => { sm.resize(); hud.resize(); }); } };
  const actualizarFullscreen = () => {
    const activo = document.fullscreenElement === appRoot;
    appRoot.classList.toggle('modo-pantalla-completa', activo);
    appRoot.classList.remove('menu-inmersivo-abierto');
    if (controlesInmersivos) controlesInmersivos.hidden = !activo;
    if (btnMenuInmersivo) btnMenuInmersivo.setAttribute('aria-expanded', 'false');
    if (sidebar) sidebar.setAttribute('aria-hidden', String(activo));
    if (btnFullscreen) {
      btnFullscreen.setAttribute('aria-pressed', String(activo));
      btnFullscreen.title = activo ? 'Salir de pantalla completa' : 'Activar pantalla completa';
      btnFullscreen.querySelector('span').textContent = activo ? 'Salir de pantalla completa' : 'Pantalla completa';
    }
    // El navegador termina de aplicar el nuevo viewport después de fullscreenchange.
    // Redimensionamos en el siguiente frame para que Babylon use el tamaño real del canvas.
    requestAnimationFrame(() => {
      sm.resize();
      hud.resize();
      requestAnimationFrame(() => { sm.resize(); hud.resize(); });
    });
  };
  btnSidebar?.addEventListener('click', () => {
    const oculto = appRoot.classList.toggle('sidebar-oculto');
    btnSidebar.setAttribute('aria-expanded', String(!oculto));
    btnSidebar.title = oculto ? 'Mostrar menú lateral' : 'Ocultar menú lateral';
    btnSidebar.setAttribute('aria-label', btnSidebar.title);
    btnSidebar.querySelector('span').textContent = oculto ? 'Mostrar menú' : 'Ocultar menú';
    try { localStorage.setItem('nautilus.sidebar-oculto', oculto ? '1' : '0'); } catch { /* almacenamiento opcional */ }
    requestAnimationFrame(() => { sm.resize(); hud.resize(); });
  });
  const cambiarPantallaCompleta = async (activar) => {
    try {
      if (activar && !document.fullscreenElement) await appRoot.requestFullscreen();
      else if (!activar && document.fullscreenElement) await document.exitFullscreen();
    } catch (error) {
      console.warn('No se pudo cambiar a pantalla completa:', error);
      app.aviso?.('El navegador no permitió cambiar a pantalla completa');
    }
  };
  btnFullscreen?.addEventListener('click', () => cambiarPantallaCompleta(!document.fullscreenElement));
  btnSalirInmersivo?.addEventListener('click', () => cambiarPantallaCompleta(false));
  const alternarMenuInmersivo = (forzar) => {
    const abierto = typeof forzar === 'boolean' ? forzar : !appRoot.classList.contains('menu-inmersivo-abierto');
    appRoot.classList.toggle('menu-inmersivo-abierto', abierto);
    btnMenuInmersivo?.setAttribute('aria-expanded', String(abierto));
    if (btnMenuInmersivo) btnMenuInmersivo.title = abierto ? 'Ocultar navegación' : 'Mostrar navegación';
    if (sidebar) sidebar.setAttribute('aria-hidden', String(!abierto));
    requestAnimationFrame(() => { sm.resize(); hud.resize(); });
  };
  btnMenuInmersivo?.addEventListener('click', () => {
    alternarMenuInmersivo();
  });
  // En pantallas pequeñas el menú es un cajón que tapa el botón ☰: debe poder cerrarse desde dentro,
  // tocando fuera o con Escape, sin cambiar la preferencia guardada.
  const cajonAbierto = () => pantallaPequena() && !document.fullscreenElement && !appRoot.classList.contains('sidebar-oculto');
  const cerrarCajon = () => { aplicarMenu(true); requestAnimationFrame(() => { sm.resize(); hud.resize(); }); btnSidebar?.focus(); };
  btnCerrarMenuInmersivo?.addEventListener('click', () => { if (cajonAbierto()) cerrarCajon(); else alternarMenuInmersivo(false); });
  appRoot.addEventListener('click', (e) => { if (e.target === appRoot && cajonAbierto()) cerrarCajon(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && cajonAbierto()) cerrarCajon(); });
  document.addEventListener('fullscreenchange', actualizarFullscreen);

  if (soloLectura) {
    document.getElementById('app')?.classList.add('modo-solo-lectura');
    const banner = h('div', { id: 'banner-profesor', class: 'banner-profesor', role: 'status', 'aria-live': 'polite' },
      h('span', { class: 'banner-profesor-badge' }, 'ESPEJO DOCENTE · SOLO LECTURA'),
      h('span', {}, `Inspeccionando el diseño del alumno: `),
      h('strong', {}, alumnoId),
      h('span', { class: 'tenue pequeno' }, ` · Proyecto: ${proyecto_id} · Las modificaciones y el guardado están deshabilitados.`));
    document.getElementById('contenido')?.prepend(banner);
    const foot = document.querySelector('.nx-sidebar-foot');
    if (foot) foot.innerHTML = `<span class="nx-online"></span> MODO PROFESOR · ALUMNO ${alumnoId}`;
  }

  const obtenerSnapshot = () => ({
    ...assembly.toJSON('autoguardado', proyecto_id),
    proyecto_id,
    ...(alumnoId ? { alumno_id: alumnoId } : {}),
    ajustes: { proyecto_id, ...settings },
    estado: { escenarioId: app.estado.escenarioId, cond: app.estado.cond },
    ts: new Date().toISOString()
  });

  const app = {
    datos, proyecto_id, proyectoId: proyecto_id, alumnoId, soloLectura, modoProfesor: soloLectura,
    bus, t, sm, loader, view, cam, ocean, seabed, particles, fx, visuals, plants, fauna, implosion, hud, controls, catalog, assembly, telemetry, evaluacion,
    generarPuntajes: (opts) => evaluacion.generarPuntajes(opts),
    slog: SLog,
    panel: el.panel, settings, estado: { escenarioId: 'inmersion', cond: {} }, resultado: null, manual: null, modo: null, router: null, autoguardado: null,
    obtenerSnapshot,
    worldEfectivo: () => ({ ...datos.physics, gravedad: settings.gravedad, modoSimplificado: settings.modoSimplificado }),
    stats() { return assembly.stats(app.worldEfectivo(), entornoDe({ temperaturaC: 15 }, settings)); },
    go: (id) => app.router.ir(id),
    /** Enlace directo a un capítulo de un libro ('piezas' | 'materiales' | 'ciencia') desde otras pantallas. */
    abrirLibro(libro, pagina) { app.libroDestino = { libro, pagina }; app.router.ir('libros'); },
    aviso(msg, tipo = 'info') { const n = h('div', { class: `toast ${tipo}` }, msg); el.toasts.append(n); setTimeout(() => n.remove(), 3800); },
    async refrescarVista() { implosion.reset(); await view.actualizar(assembly, app.stats()); for (const n of view.nodos.values()) n.meshes.forEach((m) => visuals.agregarSombra(m)); },
    guardarAjustes(b) {
      settings = b ? { ...AJUSTES_BASE, ...b } : { ...AJUSTES_BASE }; app.settings = settings;
      if (!app.soloLectura) {
        try { localStorage.setItem('submarino.ajustes', JSON.stringify({ proyecto_id, ...settings })); } catch { /* ignorar */ }
        app.autoguardado?.notificarCambio?.();
      }
      sm.scene.forceWireframe = settings.mostrarMalla;
    },
    mostrarEscena(visible, modo) {
      el.main.classList.toggle('con-escena', visible);
      actualizarBtnCasco();
      if (visible) { app.modoEscena(modo ?? 'taller'); requestAnimationFrame(() => { sm.resize(); hud.resize(); }); }
    },
    modoEscena(modo) {
      app.modo = modo;
      const agua = modo === 'agua';
      ocean.superficie.setEnabled(agua); seabed.setEnabled(agua); plants.setEnabled(agua); fauna.setEnabled(agua && visuals.nivel < 3); plataforma.setEnabled(agua); if (!agua) extras.setEnabled(false);
      if (agua) particles.iniciar(); else particles.detener();
      fondoOn = plantasOn = null;
      if (!agua) {
        sm.scene.fogDensity = 0; sm.scene.clearColor.set(0.03, 0.09, 0.16, 1); sm.ambient.intensity = 0.9; sm.sun.intensity = 0.9;
        view.ponerEn(0); if (!app.manual) cam.setModo('taller');
      }
    },
    vistaPrevia(profundidadM) {
      view.ponerEn(profundidadM); cam.setModo('orbita');
      sm.arc.target.set(0, -profundidadM, 0); cam.targetSuave = sm.arc.target.clone(); sm.arc.radius = 10; sm.arc.alpha = -Math.PI / 3; sm.arc.beta = 1.3;
    },
    async cargarEjemplo() {
      const r = await fetch(datos.manifest.data.exampleDesign);
      await app.cargarDiseno(await r.json());
    },
    async cargarDiseno(json, { silencioso = false } = {}) {
      const errs = assembly.load(json);
      if (errs.length) app.aviso(errs.join(' '), 'error');
      else if (!silencioso) app.aviso(t('app.cargado', 'Diseño cargado'));
      await app.refrescarVista();
      if (!app.soloLectura) app.autoguardado?.notificarCambio?.();
    },
    async cargar(opciones = {}) {
      const res = await cargar({ proyecto_id, alumno_id: opciones.alumno_id ?? alumnoId, ...opciones });
      if (res.ok && res.snapshot?.piezas && Object.keys(res.snapshot.piezas).length > 0) {
        await app.cargarDiseno(res.snapshot, { silencioso: Boolean(opciones.silencioso) });
        if (res.soloLectura && !opciones.silencioso) {
          app.aviso(`Diseño del alumno ${res.alumno_id} cargado en modo solo lectura`);
        }
        return res;
      }
      if (app.soloLectura) {
        const r = await fetch(datos.manifest.data.exampleDesign);
        const ej = await r.json();
        await app.cargarDiseno({ ...ej, proyecto_id, alumno_id: alumnoId }, { silencioso: true });
      }
      return res;
    },
    async _enviar(kind, nombre, data) {
      if (app.soloLectura && kind === 'diseno') {
        app.aviso('Modo solo lectura del profesor: no se puede sobrescribir el diseño del alumno.', 'error');
        return { ok: false, bloqueado: true, proyecto_id };
      }
      const dataConProyecto = { proyecto_id, ...(alumnoId ? { alumno_id: alumnoId } : {}), ...data };
      const blob = new Blob([JSON.stringify(dataConProyecto, null, 2)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `${kind}-${nombre}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      try {
        const r = await fetch('/api/designs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proyecto_id, alumno_id: alumnoId, soloLectura: app.soloLectura, kind, name: nombre, data: dataConProyecto })
        });
        const j = await r.json();
        if (kind === 'diseno' && !app.soloLectura) {
          await guardar(dataConProyecto, { proyecto_id, alumno_id: alumnoId, soloLectura: app.soloLectura, origen: 'manual' });
        }
        app.aviso(`Guardado en ${j.file}`);
        return j;
      } catch (e) {
        SLog.warn('Main', 'No se pudo guardar en el servidor local', e.message);
        return { ok: false, proyecto_id };
      }
    },
    guardarDiseno() {
      const n = `submarino-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
      return app._enviar('diseno', n, assembly.toJSON(n, proyecto_id));
    },
    guardarReporte(r) {
      const n = `${r.escenario.id}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
      return app._enviar('reporte', n, { proyecto_id, escenario: r.escenario.id, condiciones: r.cond, resumen: r.resumen, dictamen: r.dictamen, eventos: r.eventos, diseno: assembly.toJSON(n, proyecto_id), estadisticas: { masaSecaKg: r.stats.masaSecaKg, profundidadDisenoM: r.stats.profundidadDisenoM, profundidadColapsoM: r.stats.profundidadColapsoM } });
    },
    /** Guarda el resumen de la expedición en curso (una sola vez por salida; sin datos personales). */
    guardarExpedicionActual({ interrumpida = false } = {}) {
      const m = app.manual; if (!m?.resumen || app.soloLectura) return;
      const lista = guardarExpedicion(localStorageSeguro(), m.resumen.finalizar({ interrumpida }));
      if (lista && !interrumpida) { bus.emit('expedicion-guardada', { total: lista.length }); app.registrarBitacora('expedicion', lista.at(-1)); }
    },
    /** Bitácora de aprendizaje: registra solo hitos (ver BitacoraAprendizaje). No registra en modo espejo docente. */
    registrarBitacora(evento, detalle) {
      if (app.soloLectura) return null;
      try { return agregarEntrada(localStorageSeguro(), entradaDesdeEvento(evento, detalle)); } catch { return null; }
    },
    agregarNotaBitacora(texto) { return app.soloLectura ? null : agregarEntrada(localStorageSeguro(), entradaNota(texto)); },
    leerBitacora() { return cargarBitacora(localStorageSeguro()); },
    borrarBitacora() { return borrarBitacora(localStorageSeguro()); },
    historialExpediciones() { return cargarExpediciones(localStorageSeguro()); },
    borrarHistorialExpediciones() { return borrarExpediciones(localStorageSeguro()); },
    iniciarManual(cond, { conIntro = true } = {}) {
      { const malas = alertasDeUbicacion(assembly); if (malas.length) setTimeout(() => app.aviso(`⚠ ${malas[0].mensaje}${malas.length > 1 ? ` (y ${malas.length - 1} aviso(s) más en el diagnóstico del taller)` : ''}`, 'error'), 1800); } // piezas mal colocadas
      const clima = CLIMAS.find((c) => c[0] === settings.clima)?.[2] ?? 0;
      const env = entornoDe({ ...cond, corrienteMs: clima }, settings);
      const world = app.worldEfectivo(), stats = assembly.stats(world, env);
      // Manejo ágil en el pilotaje manual (las pruebas automáticas y su evaluación usan los valores originales):
      // más empuje y autoridad de timón, bomba de lastre más rápida y giro asistido por empuje diferencial.
      const statsPiloto = { ...stats, empujeMaxN: stats.empujeMaxN * 2.2, areaAletasM2: stats.areaAletasM2 * 2.5, bombaM3s: stats.bombaM3s * 4 };
      app.manual = { phys: new PhysicsModule(world, env, statsPiloto, { startDepthM: caladoEquilibrio(stats), fill: 0 }), stats, cond, world, env, danos: new Set(), golpeT: -99, resumen: new ResumenExpedicion() };
      app.manual.phys.asistenciaGiro = (stats.inercia?.yaw ?? 1000) * 0.35;
      app.manual.phys.puntosContacto = view.puntosContacto(); // silueta completa para chocar con el fondo
      view.setFocosDanados(false); app.manual.phys.extZ = view.extensionZ();
      controls.attach(); el.controlStatus.classList.remove('oculto'); app.modoEscena('agua'); cam.setModo('seguimiento'); cam.targetSuave = view.root.position.clone();
      telemetry.event('piloto-manual-inicio', { temperaturaC: env.temperaturaC });
      hud.resize();
      if (conIntro) { // botadura con la grúa: la física espera hasta que el submarino flota
        app.intro = true; el.controlStatus.classList.add('oculto');
        intro.start(app.manual.phys.pos[2], () => {
          app.intro = false; if (!app.manual) return;
          el.controlStatus.classList.remove('oculto'); cam.setModo('seguimiento'); cam.targetSuave = view.root.position.clone();
          app.aviso('¡Submarino a flote! Tienes el control: W/S empuje · A/D timón · E/Q lastre');
          if (!tutorial.mostradoEstaVez) { tutorial.mostradoEstaVez = true; setTimeout(() => { if (app.manual && !tutorial.activo) tutorial.iniciar(); }, 1200); } // cada vez que se abre el simulador
        });
      }
    },
    detenerManual() { if (!app.manual) return; app.guardarExpedicionActual(); if (dron.activo) dron._guardar(); intro.cancelar(); app.intro = false; salpicadura.reset(); implosion.reset(); view.setCascoAlpha(1); view.setDentro(false); lucesOn = true; view.setLuces(true); pintarLuces(); mando.hidden = true; controls.detach(); app.manual = null; abandonarMision(); el.controlStatus.classList.add('oculto'); hud.limpiar(); telemetry.event('piloto-manual-fin'); telemetry.flush(); if (app.modo === 'agua') app.vistaPrevia(app.estado.cond[app.estado.escenarioId]?.profundidadM ?? 0); }
  };
  app.guardarAjustes(settings);
  Object.assign(app, { introGrua: intro, plataforma, salpicadura, vida, dron, titanic }); // depuración desde la consola

  // D1-D4: Eventos estandarizados de telemetría y evaluación
  const registrarEventoEstandarizado = (evento, detail) => {
    // event() ya suma aciertos/fallos según exito/acierto. Antes se llamaba a registrarAcierto(detail) sin `evento`:
    // el intento correcto no quedaba en el buffer (evaluacion.js no lo veía) y el contador subía dos veces.
    telemetry.event(evento, { proyecto_id, ...detail });
    app.registrarBitacora(evento, detail);

    if (app.soloLectura) return;
    fetch('/api/avance-rutas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto_id, evento, ...detail })
    }).catch((e) => SLog.warn('STEAM', `No se pudo persistir el evento ${evento}`, e.message));
  };

  bus.on('objeto_colocado', (detail) => registrarEventoEstandarizado('objeto_colocado', detail));
  bus.on('object_colocado', (detail) => registrarEventoEstandarizado('objeto_colocado', detail));
  bus.on('matematicas_intento', (detail) => registrarEventoEstandarizado('matematicas_intento', detail));
  bus.on('ciencia_intento', (detail) => registrarEventoEstandarizado('ciencia_intento', detail));
  bus.on('programa_ejecutado', (detail) => registrarEventoEstandarizado('programa_ejecutado', detail));
  bus.on('biomimetica_completada', (detail) => registrarEventoEstandarizado('biomimetica_completada', detail));
  bus.on('camara-siguiente', () => {
    if (app.manual && !app.intro) {
      const c = cam.siguiente();
      telemetry.setCamara(c);
      app.aviso(`Cámara: ${c}`);
    }
  });
  for (const ev of ['pointerdown', 'wheel']) sm.canvas.addEventListener(ev, () => cam.cancelarTransicion(), { passive: true });
  const notificarActividad = () => telemetry.registrarActividad();
  addEventListener('pointerdown', notificarActividad, { passive: true });
  addEventListener('keydown', notificarActividad, { passive: true });
  addEventListener('wheel', notificarActividad, { passive: true });
  bus.on('reiniciar', () => { if (app.manual) { const { cond } = app.manual; app.detenerManual(); app.iniciarManual(cond, { conIntro: false }); app.aviso('Exploración reiniciada'); } });
  bus.on('soltar-pesos', () => app.manual?.phys.releaseWeights());
  bus.on('ayuda', () => el.ayuda.classList.toggle('oculto'));
  const pintarAyuda = () => {
    const personalizadas = ACCIONES.filter((a) => teclas[a.id] !== a.defecto);
    limpiar(el.ayuda).append(h('strong', {}, t('ayuda.titulo', 'Controles')), ...TECLAS.map(([k, d]) => h('div', {}, h('kbd', {}, k), ' ', d)),
      ...(personalizadas.length ? [h('div', {}, h('strong', {}, 'Tus teclas: '), personalizadas.map((a) => `${a.etiqueta} = ${nombreTecla(teclas[a.id])}`).join(' · '))] : []));
  };
  pintarAyuda(); bus.on('teclas-cambiadas', pintarAyuda);

  // --- navegación y pasos ---
  for (const [grupo, items] of NAV) {
    el.nav.append(h('div', { class: 'nx-nav-label' }, grupo));
    for (const [id, nombre] of items) {
      const texto = t(`nav.${id}`, nombre);
      const a = h('a', { href: `#/${id}`, dataset: { ruta: id }, title: texto, 'aria-label': texto }, h('span', {}, texto));
      a.insertAdjacentHTML('afterbegin', iconoNav(id));
      el.nav.append(a);
    }
  }
  [[1, 'Ensamblaje'], [2, 'Pruebas'], [3, 'Resultados']].forEach(([n, nombre]) => el.pasos.append(h('div', { class: 'paso', title: `Paso ${n}: ${t(`paso.${n}`, nombre)}`, dataset: { n } }, h('span', { class: 'paso-num' }, n), h('span', {}, t(`paso.${n}`, nombre)))));

  app.router = new Router({
    inicio: HomeScreen(app), ensamblaje: AssemblyScreen(app), pruebas: TrialsScreen(app), estres: StressScreen(app), resultados: ResultsScreen(app), libros: BooksScreen(app), configuracion: SettingsScreen(app),
    biblioteca: LibraryScreen(app), ruta: RouteScreen(app), proyecto: ProjectScreen(app), bitacora: BitacoraScreen(app)
  }, {
    alCambiar(id) {
      cerrarMenuSiEsCajon();
      el.nav.querySelectorAll('a').forEach((a) => {
        const activo = a.dataset.ruta === id || (id === 'estres' && a.dataset.ruta === 'pruebas');
        a.classList.toggle('active', activo); if (activo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      const [sup, titulo] = TITULOS[id] ?? TITULOS.inicio;
      document.getElementById('app').dataset.ruta = id;
      document.getElementById('barra-sup').textContent = sup; document.getElementById('barra-titulo').textContent = titulo;
      document.title = `${titulo} · NAUTILUS`;
      el.panel.scrollTop = 0;
      const n = PASO[id] ?? 0;
      el.pasos.classList.toggle('oculto', n === 0);
      el.pasos.querySelectorAll('.paso').forEach((p) => { const k = Number(p.dataset.n); p.classList.toggle('activo', k === n); p.classList.toggle('hecho', k < n); });
      if (id === 'ensamblaje') telemetry.setDimensionSTEAM('E');
      else if (id === 'pruebas' || id === 'estres') telemetry.setDimensionSTEAM('T');
      else if (id === 'libros') telemetry.setDimensionSTEAM('S');
      else if (id === 'biblioteca') telemetry.setDimensionSTEAM('INTRO');
      else if (id === 'ruta') telemetry.setDimensionSTEAM('M');
    }
  });

  // --- choques contra el lecho y las rocas ---
  const mundoFondo = { alturaFondo: (x, z) => seabed.alturaColision(x, z), elipsoides: [...seabed.colisiones, ...plataforma.colisiones, ...extras.colisiones, ...titanic.colisiones], techoY: -seabed.fondoM + 110 };
  const UMBRAL_FUERTE = 1.0; // m/s: a partir de aquí el golpe daña un componente
  const DANIABLES = [['propulsion', 'el propulsor'], ['aletas', 'las aletas'], ['sonar', 'el sonar'], ['focos', 'los focos'], ['lastre', 'la bomba de lastre']];
  const dañar = (m, tipo) => {
    const s = m.stats, sp = m.phys?.s;
    if (tipo === 'propulsion') { s.empujeMaxN *= 0.5; if (sp && sp !== s) sp.empujeMaxN *= 0.5; }
    else if (tipo === 'aletas') { s.areaAletasM2 *= 0.4; if (sp && sp !== s) sp.areaAletasM2 *= 0.4; }
    else if (tipo === 'sonar') { s.alcanceSonarM *= 0.35; if (sp && sp !== s) sp.alcanceSonarM *= 0.35; }
    else if (tipo === 'focos') view.setFocosDanados(true);
    else if (tipo === 'lastre') m.phys.ballast.bombaM3s *= 0.5;
    m.danos.add(tipo);
  };
  const alChocar = (m, v) => {
    if (m.phys.t - m.golpeT < 2.5) return; // un mismo golpe no cuenta varias veces
    m.golpeT = m.phys.t; m.resumen?.evento('impacto');
    const stage = document.getElementById('stage'); stage?.classList.remove('choque'); void stage?.offsetWidth; stage?.classList.add('choque');
    if (v < UMBRAL_FUERTE) { app.aviso(`Roce con el fondo (${v.toFixed(1)} m/s)`); return; }
    const candidatos = DANIABLES.filter(([t]) => assembly.get(t) && !m.danos.has(t));
    const [tipo, nombre] = candidatos.length ? candidatos[Math.floor(Math.random() * candidatos.length)] : [null, null];
    if (tipo) dañar(m, tipo);
    view.parpadear(5);
    app.aviso(tipo ? `¡Choque a ${v.toFixed(1)} m/s! Daño en ${nombre}` : `¡Choque a ${v.toFixed(1)} m/s!`, 'error');
    telemetry.registrarFallo({ evento: 'choque', velocidadMs: +v.toFixed(2), danio: tipo });
  };

  // --- bucle de simulación (paso fijo) ---
  const loop = new Loop({
    fixedStep: datos.physics.pasoFijoS, maxDt: datos.physics.dtMaxS,
    step(dt) {
      const m = app.manual; if (!m || app.intro) return;
      const manual = controls.read(dt);
      let orden = manual;
      if (asistente.activo) {
        const r = asistente.aplicar(dt, m.phys.snapshot(), manual); orden = r.input;
        if (r.soltados.length) { pintarAsistente(); app.aviso(`Asistente desactivado (${r.soltados.join(' y ')}): tienes el control manual`); }
      }
      const snap = m.phys.step(dt, orden);
      m.resumen?.registrar(snap, m.phys.distanceM); if (asistente.activo && m.resumen) m.resumen.usoAsistente = true;
      const golpe = resolverContacto(m.phys, mundoFondo, dt); if (golpe?.impacto > 0.5) alChocar(m, golpe.impacto);
      const pos = m.phys.pos || [0, 0, -snap.depthM];
      const px = Array.isArray(pos) ? pos[0] : (pos.x ?? 0);
      const py = Array.isArray(pos) ? pos[2] : (pos.y ?? -snap.depthM);
      const pz = Array.isArray(pos) ? pos[1] : (pos.z ?? 0);
      telemetry.record({
        t: +snap.t.toFixed(2),
        depthM: +snap.depthM.toFixed(2),
        speedMs: +snap.speedMs.toFixed(3),
        headingDeg: +snap.headingDeg.toFixed(1),
        pitchDeg: +snap.pitchDeg.toFixed(2),
        rollDeg: +snap.rollDeg.toFixed(2),
        thrustN: +snap.thrustN.toFixed(0),
        ballastFill: +snap.ballastFill.toFixed(3),
        pressureAtm: +snap.pressureAtm.toFixed(2),
        soc: +snap.soc.toFixed(4),
        powerW: +snap.powerW.toFixed(0),
        x: Number((px ?? 0).toFixed(2)),
        y: Number((py ?? -snap.depthM).toFixed(2)),
        z: Number((pz ?? 0).toFixed(2)),
        camara: cam.modo || 'taller',
        dimension_steam: 'T'
      });
      for (const ev of m.phys.events.splice(0)) {
        m.resumen?.evento(ev.tipo === 'falla-energia' ? 'energia-agotada' : ev.tipo);
        if (ev.tipo === 'colapso' || ev.tipo === 'energia-agotada') telemetry.registrarFallo(ev);
        else telemetry.event(ev.tipo, ev);
      }
      if (m.phys.colapsado) implosion.play();
    },
    update(dtReal) {
      const m = app.manual;
      // reloj y luz de los shaders procedurales (cáusticas, absorción, oleaje)
      const camY = sm.scene.activeCamera?.globalPosition.y ?? 0, agua = app.modo === 'agua';
      Reloj.t += dtReal; Reloj.oleaje = (OLEAJE[settings.clima] ?? 0.9) * clima.estado.oleaje;
      { const sd = sm.sun.direction; Reloj.sol[0] = -sd.x; Reloj.sol[1] = -sd.y; Reloj.sol[2] = -sd.z; Reloj.sol[3] = clima.estado.sol; }
      Reloj.caustica = agua ? 1.25 : 0; Reloj.absorcion = agua && camY < -0.3 ? 0.011 : 0;
      plataforma.update(dtReal, camY, clima.estado.oscuridad, clima.estado.viento); salpicadura.update(dtReal);
      { const verC = agua; if (btnClima.hidden === verC) btnClima.hidden = !verC; const verT = !!m && !app.intro; if (btnTutorial.hidden === verT) btnTutorial.hidden = !verT; if (!m && tutorial.activo) tutorial.terminar(); tutorial.update(dtReal); }
      extras.update(dtReal, view.root, -camY, m && !app.intro ? m.phys.snapshot().speedMs : 0);
      // plataforma: en lo profundo y lejos no debe asomar su estructura entre la niebla
      if (agua) { const cp2 = sm.scene.activeCamera.globalPosition, dP = Math.hypot(cp2.x - plataforma.centro.x, cp2.z - plataforma.centro.z), verP = plataforma.activa ? (camY > -78 || dP < 122) : (camY > -62 || dP < 100); if (plataforma.activa !== verP) plataforma.setEnabled(verP); }
      // Titanic: visible si la niebla deja verlo desde la cámara
      if (agua) { const nT = (sm.scene.fogDensity * Math.max(0, Math.hypot(camY - sitioTitanic.fondoY, 0) - 20)) ** 2, visT = camY < -2 && (titanic.activo ? nT < 11 : nT < 7.5); if (titanic.activo !== visT) titanic.setEnabled(visT); }
      else if (titanic.activo) titanic.setEnabled(false);
      escaneados.update(dtReal, { fondo: fondoOn === true, titanic: titanic.activo, agua });
      if (agua) seabed.capaPorProfundidad(-camY);
      // dron ROV: botón para soltarlo junto al pecio, su cámara y sus datos
      dron.update(dtReal);
      if (m && !app.intro) {
        actualizarMision(m); actualizarDescubrimientos(m);
        const distT = titanic.distancia(view.root.position), cerca = distT < 90 && view.root.position.y < -120;
        const conDron = !!dronInstalado();
        if (cerca && !avisoTitanic) { avisoTitanic = true; app.aviso(conDron ? '¡Estás junto al Titanic! Pulsa T (o el botón) para soltar el dron ROV y explorarlo' : '¡Estás junto al Titanic! Instala el Mini NAUTILUS ROV en el taller para explorarlo con el dron'); }
        const verBtn = dron.activo || (cerca && conDron); if (btnDron.hidden === verBtn) btnDron.hidden = !verBtn;
        { const tb = dron.activo ? (dron.estado === 'volviendo' ? '📥 El dron regresa al submarino…' : '📥 Regresar dron (R)') : '🛰️ Soltar mini NAUTILUS ROV (T)'; if (btnDron.textContent !== tb) btnDron.textContent = tb; }
        btnDron.classList.toggle('activo', dron.activo);
        if (dron.activo) {
          const p = dron.root.position, dSub = BABYLON.Vector3.Distance(p, view.root.position), rumbo = ((dron.yaw * 180 / Math.PI) % 360 + 360) % 360;
          const txt = `<span>PROF <b>${(-p.y).toFixed(1)} m</b></span><span>RUMBO <b>${String(Math.round(rumbo)).padStart(3, '0')}°</b></span><span>CABLE <b>${Math.round(dSub)} / 160 m</b></span><span>AL PECIO <b>${Math.round(titanic.distancia(p))} m</b></span><span>BATERÍA <b>${Math.round(dron.bateria * 100)} %</b></span>`;
          const datos = document.getElementById('hd-datos'); if (datos && datos._t !== txt) { datos._t = txt; datos.innerHTML = txt; }
          const modo = document.getElementById('hd-modo'); if (modo) modo.textContent = dron.modoCam === 'abordo' ? '· A BORDO' : '· PERSECUCIÓN';
        }
      } else if (!btnDron.hidden) btnDron.hidden = true;
      if (agua) { // la nieve marina se apaga con la profundidad (solo brilla donde llega la luz)
        const lz = Math.exp(-Math.max(0, -camY) / 35), c1 = particles.ps.color1, c2 = particles.ps.color2;
        c1.r = c1.g = c1.b = 0.25 + 0.65 * lz; c1.a = 0.25 + 0.3 * lz; c2.r = c2.g = c2.b = 0.2 + 0.55 * lz; c2.a = 0.15 + 0.15 * lz;
      }
      // zona de profundidad (educativo): epipelágica / mesopelágica, luz solar restante
      const verZona = !!m && !app.intro && agua;
      if (zonaProf.hidden === verZona) zonaProf.hidden = !verZona;
      if (verZona) {
        const d = Math.max(0, -view.root.position.y), luzPct = Math.round(Math.exp(-d / 35) * 100);
        const zona = d < 1 ? 'SUPERFICIE' : d < 200 ? 'ZONA EPIPELÁGICA · zona fótica' : 'ZONA MESOPELÁGICA · zona del crepúsculo';
        const txt = `${zona}<b>${d.toFixed(0)} m · luz solar ${luzPct} %</b>`;
        if (zonaProf._t !== txt) { zonaProf._t = txt; zonaProf.innerHTML = txt; }
      }
      const snapVivo = m && !app.intro ? m.phys.snapshot() : null;
      vida.update(dtReal, snapVivo ?? (m ? { throttle: 0, powered: true, depthM: -view.root.position.y } : null), agua, { fondoY: agua ? seabed.heightAt(view.root.position.x, view.root.position.z) : null });
      // audio ambiente (mar, motores, crujidos del casco)
      sonido.update(dtReal, { agua, prof: -camY, empuje: dron.activo ? dron.empuje : snapVivo?.throttle ?? 0, sonar: false, pilotando: !!snapVivo }); // sin ping ni onda del sonar
      const verSonido = !!m; if (btnSonido.hidden === verSonido) btnSonido.hidden = !verSonido;
      if (m && app.intro) {
        intro.update(dtReal);
        actualizarAgua(-camY); visuals.actualizar(-camY, dtReal); plants.update(dtReal); fauna.update(dtReal, sm.scene.activeCamera.globalPosition, view.root.position);
        view.actualizarLuces(Math.min(dtReal, 0.5));
        clima.update(dtReal, sm.scene.activeCamera.globalPosition, app.modo === 'agua');
        return;
      }
      if (m) {
        view.aplicarPose(m.phys.pos, m.phys.R);
        { // solo aspecto: en superficie el casco se mece y cabecea con el oleaje (la física no cambia)
          // el submarino sigue la ola REAL que tiene debajo (las mismas ondas que dibuja el mar): sube, baja, cabecea y escora
          const prSub = -view.root.position.y, p0 = view.root.position;
          if (prSub < 4) {
            const k = Math.min(1, Math.max(0, (4 - Math.max(0, prSub)) / 3)); // en superficie del todo; se apaga al sumergirse
            const fx = view.adelante.x, fz = view.adelante.z, nf = Math.hypot(fx, fz) || 1, ax = fx / nf, az = fz / nf, bx = az, bz = -ax;
            const ez = (view._ezCache ??= view.extensionZ() ?? [-1.6, 1.6]), st = Math.max(0.8, (ez[1] - ez[0]) * 0.4), sr = 0.7;
            const hP = alturaOla(p0.x + ax * st, p0.z + az * st), hS = alturaOla(p0.x - ax * st, p0.z - az * st);
            const hR = alturaOla(p0.x + bx * sr, p0.z + bz * sr), hL = alturaOla(p0.x - bx * sr, p0.z - bz * sr), hC = alturaOla(p0.x, p0.z);
            const objY = (hP + hS + hR + hL + 2 * hC) / 6, objPitch = -Math.atan2(hP - hS, 2 * st) * 0.85, objRoll = Math.atan2(hR - hL, 2 * sr) * 0.6;
            const ola = (app._ola ??= { y: 0, pitch: 0, roll: 0 }), s = Math.min(1, dtReal * 4); // inercia: el casco no sigue cada rizo al instante
            ola.y += (objY - ola.y) * s; ola.pitch += (objPitch - ola.pitch) * s; ola.roll += (objRoll - ola.roll) * s;
            view.root.position.y += ola.y * k;
            view.root.rotationQuaternion.multiplyInPlace(BABYLON.Quaternion.RotationYawPitchRoll(0, ola.pitch * k, ola.roll * k));
          } else if (app._ola) app._ola.y = app._ola.pitch = app._ola.roll = 0;
        }
        const snap = snapVivo ?? m.phys.snapshot(), cs = controls.estado();
        const htmlPanel = `<div class="cs-title"><span>PILOTO MANUAL · WASD</span><span>${snap.powered ? 'ENERGÍA OK' : 'SIN ENERGÍA'}</span></div><div class="cs-grid"><div>Velocidad<br><span class="cs-value">${snap.speedMs.toFixed(2)} m/s</span></div><div>Profundidad<br><span class="cs-value">${snap.depthM.toFixed(1)} m</span></div><div>Empuje<br><span class="cs-value">${Math.round(snap.throttle * 100)}%</span></div><div>Rumbo<br><span class="cs-value">${Math.round(snap.headingDeg)}°</span></div><div>Batería<br><span class="cs-value">${Math.round(snap.soc * 100)}%</span></div><div>Timón<br><span class="cs-value">${cs.rudder < 0 ? 'IZQ.' : cs.rudder > 0 ? 'DER.' : 'CENTRO'}</span></div></div><div class="cs-keys">Teclas activas: ${cs.teclas.length ? cs.teclas.map(k => `<kbd>${k}</kbd>`).join(' ') : 'ninguna'} · W acelera, S reduce empuje</div>`;
        if (el.controlStatus._html !== htmlPanel) { el.controlStatus._html = htmlPanel; el.controlStatus.innerHTML = htmlPanel; }
        if (view.dentro) { // en la cabina: caminar y girar con el teclado (la persona no pilota mientras camina)
          const k = controls.keys, g = (...c) => c.some((x) => k.has(x)), dt = Math.min(dtReal, 0.1);
          if (view.caminando) {
            const f = (g('KeyW') ? 1 : 0) - (g('KeyS') ? 1 : 0), l = (g('KeyD') ? 1 : 0) - (g('KeyA') ? 1 : 0);
            if (f || l) view.mover(f, l, dt);
            view.girar(((g('ArrowRight') ? 1 : 0) - (g('ArrowLeft') ? 1 : 0)) * 1.8 * dt, ((g('ArrowUp') ? 1 : 0) - (g('ArrowDown') ? 1 : 0)) * 1.4 * dt);
          }
        }
        view.actualizarLuces(Math.min(dtReal, 0.5));
        cam.update(dtReal, view.root.position, view.dentro ? view.direccionMirada() : view.adelante, view.arriba, view.posCabina());
        actualizarAgua(-sm.scene.activeCamera.globalPosition.y); visuals.actualizar(-sm.scene.activeCamera.globalPosition.y, dtReal); plants.update(dtReal); fauna.update(dtReal, sm.scene.activeCamera.globalPosition, view.root.position); implosion.update(dtReal); sincronizarCabina(-sm.scene.activeCamera.globalPosition.y);
        { // Zonas ocupadas por botones/seguimiento DOM: el HUD de canvas se aparta de ellas (cache ~250 ms).
          const t = performance.now();
          if (!hud._tReservas || t - hud._tReservas > 250) {
            hud._tReservas = t;
            const st = document.getElementById('stage')?.getBoundingClientRect();
            hud.reservas = st ? ['btn-hud', 'btn-ajustes-piloto', 'btn-pausa', 'zona-prof', 'estado-mision'].map((id) => document.getElementById(id)).filter((e) => e && !e.hidden && e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left - st.left, y: r.top - st.top, w: r.width, h: r.height }; }) : [];
          }
        }
        hud.dibujar(snap, m.stats, { mostrarDatos: settings.mostrarDatos, sonar: { posB: view.root.position, headingRad: Math.atan2(view.adelante.x, view.adelante.z), fondoY: view.root.position.y, alturaFondo: (x, z) => seabed.heightAt(x, z), marcadores: marcadoresRadar } });
      } else if (app.modo === 'agua') { actualizarAgua(-sm.scene.activeCamera.globalPosition.y); visuals.actualizar(-sm.scene.activeCamera.globalPosition.y, dtReal); plants.update(dtReal); fauna.update(dtReal, sm.scene.activeCamera.globalPosition, view.root.position); }
      else visuals.actualizar(0, dtReal, false);
      clima.update(dtReal, sm.scene.activeCamera.globalPosition, app.modo === 'agua');
    }
  });
  loop.alCambiarPausa = (en) => {
    btnPausa.setAttribute('aria-pressed', String(en)); btnPausa.textContent = en ? '▶ Reanudar' : '⏸ Pausa';
    avisoPausa.hidden = !en;
    if (en) btnReanudar.focus();
    telemetry.event(en ? 'simulacion-pausada' : 'simulacion-reanudada'); // el avance de telemetría también se detiene
    app.aviso?.(en ? 'Simulación en pausa' : 'Simulación reanudada');
  };
  addEventListener('pagehide', () => { if (app.manual && !app.intro) app.guardarExpedicionActual({ interrumpida: true }); });
  sm.run((dt) => loop.tick(dt));

  /**
   * Compila por adelantado (tras la pantalla de carga) los shaders de todo lo que aparece después: plataforma,
   * salpicadura, fondo, arrecife y fauna. Sin esto, la primera vez que algo entraba en cámara el navegador se
   * congelaba compilando (los "tirones" al empezar la botadura y al bajar).
   */
  async function precalentarShaders() {
    try {
      progreso(70, 'Compilando shaders (solo la primera vez)…');
      seabed.setEnabled(true); plants.setEnabled(true); fauna.setEnabled(true); fauna.setBentos(true); plataforma.setEnabled(true); extras.setEnabled(true); titanic.setEnabled(true); ocean.superficie.setEnabled(true);
      salpicadura.precalentar(); visuals.registrarBrillos();
      const tareas = [], vistos = new Set();
      for (const m of sm.scene.meshes) {
        const mt = m.material; if (!mt || m.getClassName?.() === 'InstancedMesh' || !m.getTotalVertices?.()) continue;
        const inst = !!(m.hasInstances || m.hasThinInstances); // las thin instances usan su propia variante del shader
        const k = `${mt.uniqueId}|${inst ? 1 : 0}|${m.receiveShadows ? 1 : 0}|${m.lightSources?.length ?? 0}`; if (vistos.has(k)) continue; vistos.add(k);
        if (mt.forceCompilationAsync) tareas.push(mt.forceCompilationAsync(m, { useInstances: inst }).catch(() => {}));
      }
      let hechas = 0; tareas.forEach((t) => t.then(() => progreso(70 + 28 * (++hechas / tareas.length))));
      await Promise.race([Promise.all(tareas), new Promise((r) => setTimeout(r, 10000))]);
      for (let i = 0; i < 3; i++) { sm.scene.render(); await new Promise((r) => setTimeout(r, 30)); } // setTimeout: funciona aunque la pestaña no esté visible
      // Recorrido de calentamiento: se dibuja la escena desde la superficie hasta el Titanic, mirando a varios lados,
      // para que TODOS los shaders (fondo, rocas, corales, pecio, sombras, brillo) estén listos antes de jugar.
      const camPrev = sm.scene.activeCamera, cc = new BABYLON.UniversalCamera('calentar', new BABYLON.Vector3(0, 5, 0), sm.scene);
      cc.maxZ = 12000; cc.minZ = 0.1; sm.scene.activeCamera = cc;
      const puntos = perfilId() === 'baja'
        ? [[0, 6, 0], [0, -45, 0], [sitioTitanic.x + 40, sitioTitanic.fondoY + 25, sitioTitanic.z + 40]]
        : [[0, 6, 0], [0, -8, 0], [0, -45, 0], [20, -120, 20], [sitioTitanic.x + 40, sitioTitanic.fondoY + 25, sitioTitanic.z + 40], [-40, 20, 60]];
      const angulos = perfilId() === 'baja' ? [0, 3.2] : [0, 1.6, 3.2, 4.8];
      for (const [x, y, z] of puntos) for (const ang of angulos) {
        cc.position.set(x, y, z); cc.setTarget(new BABYLON.Vector3(x + Math.sin(ang) * 30, y - 6, z + Math.cos(ang) * 30));
        ocean.update(-y); sm.scene.render(); await new Promise((r) => setTimeout(r, 0));
      }
      sm.scene.activeCamera = camPrev; cc.dispose();
    } catch (e) { SLog.warn('Main', 'Precalentado de shaders incompleto', e?.message); }
    finally {
      salpicadura.reset(); plataforma.setEnabled(app.modo === 'agua');
      const agua = app.modo === 'agua'; seabed.setEnabled(agua); plants.setEnabled(agua); fauna.setEnabled(agua && visuals.nivel < 3); fauna.setBentos(false); extras.setEnabled(false); titanic.setEnabled(false); ocean.superficie.setEnabled(agua);
      fondoOn = plantasOn = null;
    }
  }

  // Agrupa los cambios de tamaño en un único frame para evitar medidas intermedias
  // durante fullscreen, apertura de paneles, rotación o resize de ventana.
  let resizePendiente = false;
  const solicitarResize = () => {
    if (resizePendiente) return;
    resizePendiente = true;
    requestAnimationFrame(() => {
      resizePendiente = false;
      if (!el.stage.isConnected) return;
      sm.resize();
      hud.resize();
    });
  };
  const observerStage = new ResizeObserver(solicitarResize);
  observerStage.observe(el.stage);
  addEventListener('resize', solicitarResize, { passive: true });
  addEventListener('orientationchange', solicitarResize, { passive: true });
  window.visualViewport?.addEventListener('resize', solicitarResize, { passive: true });

  // C1, C2, C3, C4, C5: Persistencia automática, restauración inicial, sendBeacon al cerrar y espejo docente (?alumno=ID).
  progreso(60, 'Ensamblando el submarino…');
  await app.cargar({ silencioso: true });
  await precalentarShaders();
  progreso(100, 'Listo');
  app.autoguardado = iniciarAutoguardado(obtenerSnapshot, { proyecto_id, alumno_id: alumnoId, soloLectura, bus });

  const alCerrarPestana = () => {
    if (!app.soloLectura) {
      enviarBeaconSnapshot(obtenerSnapshot, { proyecto_id, alumno_id: alumnoId, soloLectura });
    }
    telemetry.flushBeacon();
  };
  addEventListener('pagehide', alCerrarPestana);
  addEventListener('beforeunload', alCerrarPestana);
  setInterval(() => { if (!document.hidden) telemetry.flush(); }, 5000);

  app.cam = cam;
  app.mision = { iniciar: iniciarMision, abandonar: abandonarMision, get progreso() { return misionProg; } };
  globalThis.__submarino = app; // para depuración desde la consola
  await app.router.resolver();
  clearInterval(globalThis.__cgTips); cargando.classList.add('oculto');
  SLog.info('Main', 'Aplicación lista');
}

boot().catch((e) => {
  SLog.error('Main', 'Fallo de arranque', e.message);
  const c = document.getElementById('cargando');
  if (!c) return;
  const m = mensajeFalloArranque(e);
  c.classList.remove('oculto'); c.classList.add('error'); c.setAttribute('role', 'alert');
  const caja = document.createElement('div'); caja.className = 'cg-error';
  const h2 = document.createElement('h2'); h2.textContent = m.titulo;
  const p = document.createElement('p'); p.textContent = m.detalle;
  const ul = document.createElement('ul'); for (const paso of m.pasos) { const li = document.createElement('li'); li.textContent = paso; ul.append(li); }
  const det = document.createElement('details'); const sm = document.createElement('summary'); sm.textContent = 'Detalle técnico'; const code = document.createElement('code'); code.textContent = m.tecnico; det.append(sm, code);
  caja.append(h2, p, ul);
  if (m.reintentar) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Reintentar'; b.addEventListener('click', () => location.reload()); caja.append(b); }
  caja.append(det);
  c.replaceChildren(caja);
});
