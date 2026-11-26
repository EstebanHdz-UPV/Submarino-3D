import { perfil } from '../../core/Calidad.js';
// Cielo: cúpula con degradado azul, nubes suaves y disco solar. Solo se ve cuando la cámara está sobre el agua.
export class Cielo {
  constructor(scene) {
    const B = BABYLON;
    this.scene = scene;
    this.domo = B.MeshBuilder.CreateSphere('cielo', { diameter: 3600, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene);
    this.domo.infiniteDistance = true; this.domo.isPickable = false; this.domo.renderingGroupId = 0; this.domo.alwaysSelectAsActiveMesh = true;
    this.domo.applyFog = false;
    // Sol: disco brillante con halo, en la dirección real de la luz solar de la escena.
    const halo = new B.DynamicTexture('sol-halo', { width: 256, height: 256 }, scene, true), h = halo.getContext();
    const rg = h.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,252,235,1)'); rg.addColorStop(0.07, 'rgba(255,250,225,1)'); rg.addColorStop(0.12, 'rgba(255,240,200,0.55)'); rg.addColorStop(0.4, 'rgba(255,225,170,0.14)'); rg.addColorStop(1, 'rgba(255,220,160,0)');
    h.fillStyle = rg; h.fillRect(0, 0, 256, 256); halo.update(); halo.hasAlpha = true;
    const sm = new B.StandardMaterial('mat-sol', scene);
    sm.disableLighting = true; sm.emissiveColor = new B.Color3(1, 0.96, 0.85); sm.opacityTexture = halo; sm.alphaMode = B.Engine.ALPHA_ADD; sm.fogEnabled = false; sm.disableDepthWrite = true; sm.backFaceCulling = false;
    this.sol = B.MeshBuilder.CreatePlane('sol', { size: 1100 }, scene);
    this.sol.material = sm; this.sol.billboardMode = B.Mesh.BILLBOARDMODE_ALL; this.sol.isPickable = false; this.sol.applyFog = false; this.sol.renderingGroupId = 0;
    // Cielo real: HDRI escaneado (Poly Haven, CC0). Solo si falla se genera el degradado procedural (ahorra ~8 MB VRAM y CPU al arrancar).
    try {
      const hdr = new B.EquiRectangularCubeTexture('assets/textures/escaneadas/kloofendal_48d_partly_cloudy_puresky_2k.jpg', scene, perfil().cielo);
      hdr.coordinatesMode = B.Texture.SKYBOX_MODE; hdr.level = 0.75;
      const sky = new B.StandardMaterial('mat-cielo-hdri', scene);
      sky.reflectionTexture = hdr; sky.disableLighting = true; sky.diffuseColor = B.Color3.Black(); sky.specularColor = B.Color3.Black();
      sky.backFaceCulling = false; sky.fogEnabled = false; sky.disableDepthWrite = true;
      this.domo.material = sky; this.hdri = hdr;
      this.sol.material.alpha = 0; // sin disco pintado: el sol es el del HDRI (el destello de lente sigue)
    } catch {
      const W = 1024, H = 512;
      const tex = new B.DynamicTexture('cielo-tex', { width: W, height: H }, scene, true);
      const c = tex.getContext();
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0.00, '#06307a'); g.addColorStop(0.20, '#0d4bb0'); g.addColorStop(0.34, '#1f6fd8'); g.addColorStop(0.43, '#4f9aea');
      g.addColorStop(0.48, '#6fb0ea'); g.addColorStop(0.505, '#a6cfee'); g.addColorStop(0.512, '#3a7aa0'); g.addColorStop(0.56, '#0e4a66'); g.addColorStop(1.00, '#052a3e');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      tex.update();
      const mat = new B.StandardMaterial('mat-cielo', scene);
      mat.disableLighting = true; mat.emissiveTexture = tex; mat._tex = tex; mat.emissiveTexture.level = 1.05; mat.diffuseColor = B.Color3.Black(); mat.specularColor = B.Color3.Black();
      mat.backFaceCulling = false; mat.fogEnabled = false; mat.disableDepthWrite = true;
      this.domo.material = mat;
    }
    // Destello de lente al mirar hacia el sol (solo sobre el agua; omitido en perfil bajo).
    if (perfil().glow) try {
      const img = (fn, n = 128) => { const cv = document.createElement('canvas'); cv.width = cv.height = n; fn(cv.getContext('2d'), n); return cv.toDataURL(); };
      const radial = (paradas) => img((c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, col] of paradas) g.addColorStop(o, col); c.fillStyle = g; c.fillRect(0, 0, n, n); });
      const halo = radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,240,210,0.6)'], [1, 'rgba(255,220,180,0)']]);
      const aro = radial([[0, 'rgba(255,255,255,0)'], [0.7, 'rgba(255,255,255,0)'], [0.8, 'rgba(255,255,255,0.35)'], [0.9, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']]);
      const disco = radial([[0, 'rgba(255,255,255,0.35)'], [0.85, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]);
      const fl = new B.LensFlareSystem('destello-sol', this.sol, scene);
      fl.meshesSelectionPredicate = () => false; // sin oclusión por rayos (ahorra trabajo cada fotograma)
      new B.LensFlare(0.42, 0, new B.Color3(1, 0.95, 0.85), halo, fl);
      new B.LensFlare(0.12, 0.35, new B.Color3(0.6, 0.85, 1), disco, fl);
      new B.LensFlare(0.06, 0.55, new B.Color3(1, 0.7, 0.4), disco, fl);
      new B.LensFlare(0.24, 0.8, new B.Color3(0.5, 0.9, 0.7), aro, fl);
      new B.LensFlare(0.09, 1.1, new B.Color3(0.8, 0.6, 1), disco, fl);
      this.destellos = fl;
    } catch { this.destellos = null; }
    this.setEnabled(false);
  }
  setEnabled(b) { this.domo.setEnabled(b); this.sol.setEnabled(b); if (this.destellos) this.destellos.isEnabled = b; }
  /** Coloca el sol relativo a la cámara activa, en sentido contrario a la dirección de la luz. */
  seguirCamara(camPos, sunDir) {
    const d = sunDir.normalizeToNew().scale(-1);
    this.sol.position.copyFrom(camPos).addInPlace(d.scale(1500));
  }
}
