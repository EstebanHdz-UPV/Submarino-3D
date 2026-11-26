import { Cielo } from './Cielo.js';
import { aplicarDetalle, TIPO, ANIM, Reloj } from '../render/Realismo.js';
import { perfil } from '../../core/Calidad.js';
// Agua: color, niebla y atenuación de luz con la profundidad; superficie del mar con oleaje.
const lerp = (a, b, t) => a + (b - a) * t;

/** Malla de mar con vértices más densos cerca del centro (detalle de olas junto a la cámara, barato a lo lejos). */
function mallaMar(scene, n = 300, semi = 8000) {
  const B = BABYLON, pos = [], ind = [], nor = [], uv = [];
  const f = (u) => Math.sign(u) * (0.022 * Math.abs(u) + 0.978 * Math.abs(u) ** 3.6) * semi; // ~1,2 m junto a la cámara, horizonte a 8 km
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, x = f(u), z = f(v);
    pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 25, z / 25);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ind.push(a, c, b, b, c, d); }
  const m = new B.Mesh('superficie', scene), vd = new B.VertexData();
  vd.positions = pos; vd.indices = ind; vd.normals = nor; vd.uvs = uv; vd.applyToMesh(m);
  m.alwaysSelectAsActiveMesh = true; // el desplazamiento de las olas no cambia la caja envolvente
  return m;
}

export class OceanModule {
  constructor(sm) {
    const B = BABYLON;
    this.sm = sm;
    this.superficie = mallaMar(sm.scene, perfil().mar);
    // Superficie PBR: mapa de normales de olas local, reflejo del entorno y transparencia suave.
    const mat = new B.PBRMaterial('mat-superficie', sm.scene);
    const normales = new B.Texture('assets/textures/agua_normal.png', sm.scene);
    normales.wrapU = normales.wrapV = B.Texture.WRAP_ADDRESSMODE; normales.uScale = normales.vScale = 3;
    mat.bumpTexture = normales; mat.bumpTexture.level = 0.35; mat.invertNormalMapX = mat.invertNormalMapY = false;
    mat.albedoColor = new B.Color3(0.004, 0.04, 0.12); mat.metallic = 0.0; mat.roughness = 0.06;
    mat.emissiveColor = new B.Color3(0.004, 0.028, 0.085); mat.alpha = 0.34; mat.backFaceCulling = false;
    mat.environmentIntensity = 0.45; mat.indexOfRefraction = 1.33;
    aplicarDetalle(mat, { tipo: TIPO.mar, anim: ANIM.olas, caustica: false, animParams: [0, 0, 1, 0] });
    this.normalesAgua = normales;
    this.superficie.material = mat; this.superficie.isPickable = false; this.t = 0;
    this.cielo = new Cielo(sm.scene);
    // Reflejo del cielo real sobre el agua: una sonda cúbica captura la cúpula y el sol (una sola vez).
    try {
      this.sonda = new B.ReflectionProbe('sonda-cielo', 256, sm.scene, true);
      this.sonda.renderList.push(this.cielo.domo, this.cielo.sol);
      this.sonda.cubeTexture.refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      mat.reflectionTexture = this.sonda.cubeTexture; this._sondaLista = false;
    } catch { this.sonda = null; }
    this.shallow = [0.02, 0.17, 0.36]; this.deep = [0.0, 0.006, 0.03]; // superficie turquesa → abismo casi negro
  }
  /**
   * Reflejos reales sobre el mar (espejo plano): el cielo, las nubes, la plataforma y el submarino se reflejan
   * distorsionados por las olas. Solo se calcula con la cámara sobre el agua.
   */
  activarReflejos(mallas) {
    const B = BABYLON, scene = this.sm.scene;
    if (!perfil().reflejos) { this.espejo = null; return; } // perfil bajo: solo el reflejo del cielo
    try {
      const esp = new B.MirrorTexture('espejo-mar', { ratio: perfil().reflejos }, scene, true);
      esp.mirrorPlane = new B.Plane(0, -1, 0, 0); esp.level = 1; esp.adaptiveBlurKernel = 10; esp.refreshRate = 1; // cada cuadro: alternar cuadros pesados y ligeros se nota como tirones
      this._listaEspejo = mallas; esp.renderList = mallas; this.espejo = esp;
      this.superficie.material.reflectionTexture = esp;
    } catch { this.espejo = null; }
  }
  setReflejos(mallas) { this._listaEspejo = mallas; if (this.espejo && this.espejo.renderList.length) this.espejo.renderList = mallas; }
  /** Intensidad relativa de la luz del sol a una profundidad (m): I = exp(-k·z). */
  static luz(depthM) { return Math.exp(-Math.max(0, depthM) / 35); }
  /** Ajusta color, niebla y luces según la profundidad de la cámara (m, positiva hacia abajo). */
  update(camDepthM) {
    const { scene } = this.sm;
    this.t += 1 / 60; this.normalesAgua.uOffset = this.t * 0.012; this.normalesAgua.vOffset = this.t * 0.008;
    // la malla del mar acompaña a la cámara (pasos de 8 m: las olas se calculan en coordenadas del mundo)
    const cp = scene.activeCamera?.globalPosition;
    if (cp) this.superficie.position.set(Math.round(cp.x / 8) * 8, 0, Math.round(cp.z / 8) * 8);
    Reloj.superficieY = 0;
    const sobre = camDepthM < 0.5 && this.superficie.isEnabled();
    this.cielo.setEnabled(sobre);
    if (this.espejo) { const lista = camDepthM < 0 ? this._listaEspejo : []; if (this.espejo.renderList !== lista) this.espejo.renderList = lista; } // bajo el agua no hay reflejo que calcular
    if (sobre && this.sonda && !this._sondaLista) { this._sondaLista = true; this.sonda.cubeTexture.resetRefreshCounter(); } // captura el cielo ya visible
    // arriba: refleja el cielo (Fresnel del PBR); abajo, la ventana de Snell la dibuja el shader y el reflejo se atenúa
    this.superficie.material.environmentIntensity = camDepthM < 0 ? (this.espejo ? 0.85 : this.sonda ? 1.0 : 0.13) : 0.08;
    this.superficie.material.alpha = camDepthM < 0 ? 0.94 : 0.34; // desde arriba el mar abierto es casi opaco (azul profundo)
    if (sobre) this.cielo.seguirCamara(scene.activeCamera.globalPosition, this.sm.sun.direction);
    if (camDepthM < 0) { // sobre el agua: el mar lejano se funde con el horizonte del cielo
      scene.clearColor.set(0.5, 0.7, 0.85, 1); scene.fogColor.set(0.55, 0.72, 0.85); scene.fogDensity = 0.0005;
      this.sm.ambient.intensity = 1.05; this.sm.sun.intensity = 1.9; return;
    }
    const t = 1 - Math.exp(-camDepthM / 55);
    const r = lerp(this.shallow[0], this.deep[0], t), g = lerp(this.shallow[1], this.deep[1], t), b = lerp(this.shallow[2], this.deep[2], t);
    scene.clearColor.set(r, g, b, 1); scene.fogColor.set(r, g, b);
    scene.fogDensity = lerp(0.009, 0.034, t);
    const luz = OceanModule.luz(camDepthM);
    this.sm.ambient.intensity = 0.03 + 1.0 * luz; // en lo profundo solo se ve lo que alumbran los focos
    this.sm.sun.intensity = 1.4 * luz;
  }
}
