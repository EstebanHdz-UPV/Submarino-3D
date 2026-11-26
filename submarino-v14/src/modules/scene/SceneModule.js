// Escena base de Babylon.js: motor, cámaras, luces y niebla. Usa el global BABYLON (vendor/babylon/babylon.js).
import { SLog } from '../../core/SLog.js';
import { perfil } from '../../core/Calidad.js';

export class SceneModule {
  constructor(canvas) {
    const B = BABYLON;
    this.canvas = canvas;
    // Resolución nativa de la pantalla (pantallas con escala 125–150 %), con tope 1,5 para no disparar el coste.
    this.engine = new B.Engine(canvas, true, { antialias: true, stencil: false, powerPreference: 'high-performance' }, true);
    const P = perfil(), dpr = Math.max(1, globalThis.devicePixelRatio || 1);
    // baja: render a menor resolución (1,35) · media: 1:1 · alta: hasta 1,25x en pantallas HiDPI · ultra: nativa completa
    this.engine.setHardwareScalingLevel(P.escala > 0 ? P.escala : P.escala === 0 ? 1 / Math.min(1.25, dpr) : 1 / dpr);
    this.scene = new B.Scene(this.engine);
    this.scene.skipPointerMovePicking = true; // nadie usa 'pasar el ratón por encima': evita un raycast contra miles de mallas por movimiento
    this.scene.skipFrustumClipping = false;
    this.scene.clearColor = new B.Color4(0.04, 0.2, 0.3, 1);
    this.scene.fogMode = B.Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.02;
    this.scene.fogColor = new B.Color3(0.04, 0.2, 0.3);
    this.ambient = new B.HemisphericLight('ambiente', new B.Vector3(0, 1, 0), this.scene);
    this.ambient.groundColor = new B.Color3(0.05, 0.1, 0.15);
    // Dirección del sol alineada con el sol del cielo HDRI (elevación 47,8°; calculada con Blender y verificada en pantalla)
    this.sun = new B.DirectionalLight('sol', new B.Vector3(-0.45, -0.741, -0.498), this.scene);
    this.arc = new B.ArcRotateCamera('camara', -Math.PI / 2, 1.2, 9, B.Vector3.Zero(), this.scene);
    this.arc.minZ = 0.1; this.arc.maxZ = 12000; this.arc.lowerRadiusLimit = 2; this.arc.upperRadiusLimit = 60;
    this.arc.wheelPrecision = 20; this.arc.panningSensibility = 0;
    this.proa = new B.UniversalCamera('proa', B.Vector3.Zero(), this.scene);
    this.proa.minZ = 0.05; this.proa.maxZ = 12000; this.proa.fov = 1.0;
    this.scene.activeCamera = this.arc;
    SLog.info('Scene', `Babylon.js ${B.Engine.Version} inicializado`, { webgl: this.engine.webGLVersion });
  }
  get camera() { return this.scene.activeCamera; }
  resize() { this.engine.resize(); }
  /** Bucle de render. onFrame(dtSegundos) se llama antes de cada fotograma. */
  run(onFrame) {
    this.engine.runRenderLoop(() => { onFrame(Math.min(0.1, this.engine.getDeltaTime() / 1000)); this.scene.render(); });
  }
}
