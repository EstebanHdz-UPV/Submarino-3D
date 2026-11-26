// Realismo visual: iluminación basada en imagen (IBL), tonemapping cinematográfico, bloom, brillo de luces,
// sombras y haces de luz solar bajo el agua. Solo afecta al aspecto; no toca la física ni los datos.
import { SLog } from '../../core/SLog.js';
import { perfil } from '../../core/Calidad.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** Haces de luz solar: columnas finas con bordes suaves que siempre miran a la cámara (no nubes). */
class RayosDeLuz {
  constructor(scene) {
    const B = BABYLON;
    this.root = new B.TransformNode('rayos-luz', scene);
    const tex = new B.DynamicTexture('rayo-perfil', { width: 128, height: 256 }, scene, true);
    const c = tex.getContext(), g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 256);
    c.globalCompositeOperation = 'destination-in';
    const v = c.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.7, 'rgba(0,0,0,0.45)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = v; c.fillRect(0, 0, 128, 256); tex.update(); tex.hasAlpha = true;
    const mat = new B.StandardMaterial('mat-rayos', scene);
    mat.disableLighting = true; mat.emissiveColor = new B.Color3(0.5, 0.85, 0.9);
    mat.opacityTexture = tex; mat.backFaceCulling = false; mat.alpha = 0.06; mat.alphaMode = B.Engine.ALPHA_ADD; mat.fogEnabled = false;
    this.mat = mat; this.hojas = [];
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { // pocos haces: cada uno es un plano grande transparente (mucho coste de relleno)
      const ancho = 3 + rnd() * 9;
      const p = B.MeshBuilder.CreatePlane(`rayo-${i}`, { width: ancho, height: 110 }, scene);
      p.parent = this.root; p.isPickable = false; p.material = mat; p.billboardMode = B.Mesh.BILLBOARDMODE_Y;
      p.position.set((rnd() - 0.5) * 120, -45, (rnd() - 0.5) * 120);
      p.rotation.z = (rnd() - 0.5) * 0.35; this.hojas.push({ p, fase: rnd() * 6.28 });
    }
    this.root.setEnabled(false);
  }
}

export class Visuals {
  constructor(sm) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.t = 0;
    // 1) Entorno: reflejos y luz ambiental realistas (panorama submarino local).
    try {
      this.env = new B.EquiRectangularCubeTexture('assets/textures/entorno_agua.png', scene, 256);
      scene.environmentTexture = this.env; scene.environmentIntensity = 1.0;
    } catch (e) { SLog.warn('Visuals', 'Sin textura de entorno; se usa la luz de la escena', e?.message); }
    // 2) Post-proceso: antialiasing, bloom, tonemapping ACES, viñeta y grano de película muy sutil.
    try {
      const pipe = new B.DefaultRenderingPipeline('realismo', true, scene, [sm.arc, sm.proa]);
      // Antialiasing real (MSAA x4) en el render intermedio: sin él los bordes salen "dentados" (pixelados).
      pipe.samples = sm.engine.webGLVersion >= 2 ? perfil().msaa : 1; pipe.fxaaEnabled = pipe.samples < 2;
      if (sm.engine.getHardwareScalingLevel() > 1.01) { pipe.sharpenEnabled = true; pipe.sharpen.edgeAmount = 0.3; pipe.sharpen.colorAmount = 1; } // escala fija + nitidez: sin pixelado
      pipe.bloomEnabled = perfil().bloom !== false; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.38; pipe.bloomKernel = 48; pipe.bloomScale = 0.5;
      pipe.sharpenEnabled = false; // el filtro de nitidez acentuaba los dientes de sierra
      pipe.imageProcessingEnabled = true;
      const ip = pipe.imageProcessing;
      ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
      ip.exposure = 1.65; ip.contrast = 1.12; ip.vignetteEnabled = true; ip.vignetteWeight = 1.5; ip.vignetteStretch = 0.4;
      ip.vignetteColor = new B.Color4(0, 0.03, 0.06, 0);
      // gradación de color cinematográfica: sombras frías, luces cálidas, algo más de saturación
      const curvas = new B.ColorCurves();
      curvas.globalSaturation = 18; curvas.shadowsHue = 200; curvas.shadowsDensity = 22; curvas.shadowsSaturation = 30;
      curvas.highlightsHue = 35; curvas.highlightsDensity = 14; curvas.highlightsSaturation = 20;
      ip.colorCurvesEnabled = true; ip.colorCurves = curvas;
      pipe.grainEnabled = false; // el grano de película se veía como ruido/pixelado
      pipe.chromaticAberrationEnabled = false;
      this.pipe = pipe;
    } catch (e) { SLog.warn('Visuals', 'Post-proceso no disponible', e?.message); }
    // 2b) Distorsión bajo el agua: refracción ondulante muy sutil y desenfoque de los bordes (solo si el perfil lo activa, y se adjunta solo con efecto > 0).
    this._distUnida = false;
    if (perfil().distorsion !== false) try {
      B.Effect.ShadersStore.distorsionAguaFragmentShader = `
        precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform float tiempo; uniform float agua; uniform float lluvia;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // gotas que resbalan por la lente: cuadrícula con gotas a distinta velocidad, con estela
        vec2 gotas(vec2 uv, float t, float esc){
          vec2 g = uv * vec2(9.0, 4.5) * esc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
          float n = hs(id); if (n < 0.45) return vec2(0.0);
          float y = fract(t * (0.04 + 0.08 * n) + n * 7.0);
          vec2 p = vec2((hs(id + 3.1) - 0.5) * 0.6, 0.45 - y * 0.9);
          vec2 dv = (f - p) * vec2(1.0, 1.3); float d = length(dv);
          float gota = smoothstep(0.14, 0.09, d);
          float estela = smoothstep(0.05, 0.0, abs(f.x - p.x)) * smoothstep(p.y, p.y + 0.4, f.y) * 0.35;
          return dv * gota * 1.6 + vec2(0.0, -estela * 0.02);
        }
        void main(void){
          vec2 uv = vUV;
          if (lluvia > 0.01) { vec2 g = gotas(uv, tiempo, 1.0) + gotas(uv + 0.37, tiempo * 1.3, 1.7) * 0.6; uv += g * 0.05 * lluvia; }
          vec2 d = vec2(sin(uv.y*22.0 + tiempo*1.7) + sin(uv.y*9.0 - tiempo*1.1), cos(uv.x*18.0 + tiempo*1.3) + sin(uv.x*7.0 + tiempo*0.9)) * 0.0011 * agua;
          vec2 c = uv - 0.5; float borde = dot(c, c);
          vec3 col = texture2D(textureSampler, uv + d).rgb;
          vec3 bl = (texture2D(textureSampler, uv + d + c*0.012).rgb + texture2D(textureSampler, uv + d - c*0.012).rgb) * 0.5;
          col = mix(col, bl, clamp(borde * 2.2, 0.0, 1.0) * agua);
          gl_FragColor = vec4(col, 1.0);
        }`;
      this.distorsion = new B.PostProcess('distorsion-agua', 'distorsionAgua', ['tiempo', 'agua', 'lluvia'], null, 1.0, null, B.Texture.BILINEAR_SAMPLINGMODE, sm.engine);
      this.distorsion.onApply = (ef) => { ef.setFloat('tiempo', this.t); ef.setFloat('agua', this._agua ?? 0); ef.setFloat('lluvia', this._lluviaLente ?? 0); };
      this._agua = 0;
    } catch (e) { SLog.warn('Visuals', 'Post-proceso no disponible', e?.message); }
    // 3) Brillo de lámparas, pantallas y luces de navegación (solo materiales emisivos).
    // Solo brillan las mallas emisivas que se registran (LED, luces de navegación, ventanas): antes se redibujaba toda la escena.
    if (perfil().glow) try { this.glow = new B.GlowLayer('brillo', scene, { mainTextureRatio: 0.35, mainTextureSamples: 1, blurKernelSize: 32 }); this.glow.intensity = 0.65; this.glow.addIncludedOnlyMesh(B.MeshBuilder.CreateBox('brillo-ancla', { size: 0.001 }, scene)); }
    catch (e) { SLog.warn('Visuals', 'Brillo no disponible', e?.message); }
    // 4) Sombras suaves del sol sobre y dentro del submarino (según el perfil: sin sombras, simples o en cascada).
    const P = perfil();
    if (P.sombras) try {
      // Sombras en cascada (CSM): 3 mapas de 2048 px repartidos desde la cámara hasta 260 m, con PCF de calidad alta
      // y endurecimiento por contacto: nítidas junto al objeto y suaves a lo lejos (como en un motor de juego actual).
      let sg;
      try {
        if (!P.csm) throw new Error('sin cascadas');
        sg = new B.CascadedShadowGenerator(P.sombras, sm.sun);
        sg.numCascades = 3; sg.lambda = 0.82; sg.shadowMaxZ = 260; sg.stabilizeCascades = true; sg.cascadeBlendPercentage = 0.12;
        sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_HIGH;
        sg.bias = 0.0012; sg.normalBias = 0.018; sg.darkness = 0.32; sg.depthClamp = true;
        this.sombrasCSM = true;
      } catch {
        sg = new B.ShadowGenerator(P.sombras, sm.sun);
        sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_HIGH;
        sg.bias = 0.0006; sg.normalBias = 0.02; sg.darkness = 0.3;
        sm.sun.autoUpdateExtends = true; sm.sun.autoCalcShadowZBounds = true;
      }
      this.sombras = sg;
    } catch (e) { SLog.warn('Visuals', 'Sombras no disponibles', e?.message); }
    // 0) Límite de luces simultáneas según perfil: reduce el tamaño y coste de compilación de shaders PBR en equipos modestos.
    const maxLuces = P.maxLuces ?? 8;
    scene.materials.forEach((m) => { if ('maxSimultaneousLights' in m) m.maxSimultaneousLights = maxLuces; });
    scene.onNewMaterialAddedObservable.add((m) => { if ('maxSimultaneousLights' in m) m.maxSimultaneousLights = maxLuces; });
    // 5) Rayos de sol bajo la superficie (omitidos en perfil bajo para evitar overdraw transparente).
    this.rayos = P.rayosAgua !== false ? new RayosDeLuz(scene) : null;
    this.nivel = 0; this._lento = 0; this._espera = 6; this.onNivel = null;
  }

  /**
   * Calidad automática. Si los FPS bajan de 40 durante 2 s se quitan EFECTOS (no nitidez), por pasos:
   * 1) resolución de pantalla nativa → 1:1 y MSAA x2, sin sombras, brillo ni distorsión;
   * 2) sin bloom, menos partículas, detalle procedural simplificado;  3) menos fauna y escala 1,2 (último recurso).
   */
  _calidad() {
    const eng = this.sm.engine ?? this.sm.scene.getEngine(), fps = eng.getFps(), dt = Math.min(2, (eng.getDeltaTime?.() ?? 16) / 1000);
    if (document.hidden || dt > 0.25) return; // pestaña en segundo plano o pausa: esos FPS no reflejan el equipo
    if (this._espera > 0) { this._espera -= dt; return; }
    this._lento = fps < 40 ? this._lento + dt : Math.max(0, this._lento - dt * 0.5);
    if (this._lento < 2 || this.nivel >= 3) return;
    this._lento = 0; this._espera = 2.5; this.aplicarNivel(this.nivel + 1);
    SLog.warn('Visuals', `Equipo lento (${Math.round(fps)} fps): calidad ajustada al nivel ${this.nivel}`);
  }
  /**
   * Resolución dinámica: busca ~50 FPS moviendo la escala de render en pasos pequeños (de la base hasta 1,6).
   * Al bajar la resolución se activan FXAA y un filtro de nitidez suave, así la imagen no se ve pixelada.
   */
  _resolucionDinamica() {
    const eng = this.sm.engine, dt = (eng.getDeltaTime?.() ?? 16) / 1000;
    if (document.hidden || dt > 0.25) return;
    this._dr ??= { t: 0, base: eng.getHardwareScalingLevel(), max: 1.6 };
    const d = this._dr; d.t += dt; if (d.t < 1) return; d.t = 0;
    const fps = eng.getFps(), esc = eng.getHardwareScalingLevel();
    let nueva = esc;
    if (fps < 42) nueva = Math.min(d.max, esc + (fps < 28 ? 0.15 : 0.08));
    else if (fps > 57 && esc > d.base) nueva = Math.max(d.base, esc - 0.05);
    if (Math.abs(nueva - esc) < 0.001) return;
    eng.setHardwareScalingLevel(nueva);
    const ip = this.pipe; if (ip) { const reescala = nueva > 1.02; ip.fxaaEnabled = reescala || ip.samples < 2; ip.sharpenEnabled = reescala; if (reescala) { ip.sharpen.edgeAmount = 0.22 + 0.25 * (nueva - 1); ip.sharpen.colorAmount = 1; } }
  }
  aplicarNivel(n) {
    const eng = this.sm.engine, ip = this.pipe; this.nivel = n;
    if (n >= 1) {
      if (ip) { ip.samples = Math.min(ip.samples, 2); } // la resolución la gestiona la resolución dinámica
      this.sm.sun.shadowEnabled = false; if (this.glow) this.glow.isEnabled = false;
      if (this.distorsion) for (const c of [this.sm.arc, this.sm.proa]) c.detachPostProcess(this.distorsion);
    }
    if (n >= 2) { if (ip) { ip.bloomEnabled = false; ip.samples = 1; ip.fxaaEnabled = true; } this.onNivel?.(2); }
    if (n >= 3) { this.onNivel?.(3); }
  }

  /** Rayos de sol volumétricos (god rays) entre nubes, plataforma y submarino; solo sobre el agua con sol. */
  rayosSol(cielo, excluir) {
    const B = BABYLON, scene = this.sm.scene;
    if (!perfil().rayos) return;
    try {
      const fuente = B.MeshBuilder.CreateSphere('sol-rayos', { diameter: 55, segments: 16 }, scene); // también hace de disco solar
      const m = new B.StandardMaterial('mat-sol-rayos', scene); m.disableLighting = true; m.emissiveColor = new B.Color3(1, 0.95, 0.85); fuente.material = m; fuente.isPickable = false;
      fuente.applyFog = false;
      const vls = new B.VolumetricLightScatteringPostProcess('rayos-sol', 0.5, this.sm.arc, fuente, 70, B.Texture.BILINEAR_SAMPLINGMODE, this.sm.engine, false);
      vls.exposure = 0.22; vls.decay = 0.965; vls.weight = 0.6; vls.density = 0.9;
      vls.excludedMeshes = [...excluir];
      this.vls = vls; this.fuenteSol = fuente; this._vlsUnido = true;
    } catch (e) { SLog.warn('Visuals', 'Rayos de sol no disponibles', e?.message); }
  }

  /** Registra las mallas emisivas de la escena en la capa de brillo (solo ellas brillan). */
  registrarBrillos() {
    if (!this.glow) return;
    for (const m of this.sm.scene.meshes) {
      const mt = m.material; if (!mt || m.getClassName?.() === 'InstancedMesh') continue;
      const emisivo = (mt.disableLighting && mt.emissiveColor && (mt.emissiveColor.r + mt.emissiveColor.g + mt.emissiveColor.b) > 0.3) || /led|baliza|luz-|habitable|ventanas/i.test(mt.name);
      if (emisivo && !this.glow.hasMesh?.(m) && !/cielo|sol|rayo|cono|fuego|humo/i.test(m.name)) this.glow.addIncludedOnlyMesh(m);
    }
  }

  /** Una malla proyecta y recibe sombras (piezas del submarino). */
  agregarSombra(mesh) {
    if (!this.sombras || !mesh?.getTotalVertices || !mesh.getTotalVertices()) return;
    if (!this.sombras.getShadowMap().renderList.includes(mesh)) this.sombras.addShadowCaster(mesh);
    mesh.receiveShadows = true;
  }
  quitarSombra(mesh) { this.sombras?.removeShadowCaster(mesh); }

  /** Ajusta la imagen según la profundidad de la cámara (m, negativa = sobre el agua). */
  actualizar(profM, dt = 1 / 60, agua = true) {
    const { scene } = this.sm;
    this.t += dt;
    // calidad y resolución FIJAS durante el juego (las elige el perfil al cargar): nada de saltos de FPS ni de imagen
    // sombras del sol solo donde el sol todavía alumbra (ahorra un pase de render completo en lo profundo)
    const sombra = !agua || profM < 45, mapa = this.sombras?.getShadowMap?.(); if (mapa && this._sombraViva !== sombra) { this._sombraViva = sombra; mapa.refreshRate = sombra ? 1 : 0; }
    const luz = Math.exp(-Math.max(0, profM) / 35);               // 1 en superficie → 0 en lo profundo
    scene.environmentIntensity = agua ? 0.03 + 1.3 * luz : 0.9; // taller: luz de estudio contenida (el carenado blanco no se "quema")
    if (this.pipe) {
      this.pipe.bloomWeight = 0.25 + 0.2 * luz;
      this.pipe.bloomThreshold = !agua ? 1.1 : profM < 0 ? 1.3 : 0.9; // sobre el agua el cielo claro no debe 'sangrar' sobre el mar
      this.pipe.imageProcessing.exposure = !agua ? 1.15 : profM < 0 ? 1.3 : 1.55 + 0.15 * (1 - luz); // en lo profundo se "abre el diafragma"
    }
    this._agua = agua && profM > 0.2 && !this.dentro ? 1 : 0; // dentro de la cabina no hay ondulación del agua
    // clima: gotas en la lente, rayos de sol, exposición y color según el tiempo
    const ce = this.clima?.estado, sobreAgua = agua && profM < -0.3;
    this._lluviaLente = sobreAgua && ce && !this.dentro ? ce.lluvia : 0;
    if (this.distorsion) {
      const quiereDist = this.nivel < 1 && (this._agua > 0.01 || this._lluviaLente > 0.01);
      if (quiereDist !== this._distUnida) {
        for (const c of [this.sm.arc, this.sm.proa]) { if (quiereDist) c.attachPostProcess(this.distorsion); else c.detachPostProcess(this.distorsion); }
        this._distUnida = quiereDist;
      }
    }
    if (this.vls) {
      const cam = this.sm.scene.activeCamera, quiere = sobreAgua && cam === this.sm.arc && this.nivel < 2 && (ce ? ce.sol > 0.35 : true);
      if (quiere !== this._vlsUnido) { if (quiere) this.sm.arc.attachPostProcess(this.vls); else this.sm.arc.detachPostProcess(this.vls); this._vlsUnido = quiere; }
      if (quiere) { const d = this.sm.sun.direction.scale(-1).normalize(); this.fuenteSol.position.copyFrom(cam.globalPosition.add(d.scale(1300))); this.vls.exposure = 0.22 * (ce ? ce.sol * (1 - ce.nubes * 0.5) : 1); }
    }
    if (this.pipe && ce && agua) {
      const ip = this.pipe.imageProcessing, osc = ce.oscuridad;
      if (profM < 0) ip.exposure *= 1 - 0.28 * osc;
      ip.vignetteWeight = 1.5 + osc * 1.5;
      if (ip.colorCurves) { ip.colorCurves.globalSaturation = 18 - 38 * osc; ip.colorCurves.highlightsHue = ce.tinte[2] < 0.6 ? 25 : 35; ip.colorCurves.highlightsDensity = ce.tinte[2] < 0.6 ? 45 : 14; }
    }
    if (this.glow) this.glow.intensity = 0.55 + 0.7 * (1 - luz);   // las luces propias destacan más en lo oscuro
    if (this.rayos) {
      const rayos = agua && this.nivel < 2 && profM > -1 ? clamp01(1 - profM / 90) : 0; // solo bajo la superficie
      this.rayos.root.setEnabled(rayos > 0.02 && this.sm.scene.activeCamera != null);
      if (rayos > 0.02) {
        const cam = scene.activeCamera.globalPosition;
        this.rayos.root.position.set(cam.x, Math.min(-1, cam.y + 55), cam.z);
        this.rayos.mat.alpha = 0.1 * rayos * rayos * (0.85 + 0.15 * Math.sin(this.t * 0.7));
        this.rayos.hojas.forEach((h) => { h.p.rotation.z = 0.15 * Math.sin(h.fase + this.t * 0.15); });
      }
    }
  }
}
