// Silueta 3D translúcida de la pieza que se está colocando. Solo visual: no es seleccionable, no tiene
// metadatos de ensamblaje y se parenta al submarino para compartir su marco local (metros).
import { ESTADOS_COLOCACION } from '../submarine/PlacementPreview.js';

export class FantasmaColocacion {
  constructor(app) { this.app = app; this.malla = null; this.mat = null; }
  _asegurar() {
    const B = BABYLON, sc = this.app.view?.sm?.scene, raiz = this.app.view?.root; if (!sc || !raiz) return null;
    if (this.malla && !this.malla.isDisposed() && this.malla.parent === raiz) return this.malla;
    this.dispose();
    const m = B.MeshBuilder.CreateBox('fantasma-colocacion', { size: 1 }, sc);
    const mat = new B.StandardMaterial('fantasma-colocacion-mat', sc);
    mat.disableLighting = true; mat.alpha = 0.4; mat.backFaceCulling = false;
    m.material = mat; m.isPickable = false; m.parent = raiz; m.renderingGroupId = 1; m.setEnabled(false);
    m.enableEdgesRendering(); m.edgesWidth = 4;
    this.malla = m; this.mat = mat; return m;
  }
  /** @param {{x,y,z}} posM posición local (m) · @param {{x,y,z}} half semiextensiones (m) · @param {string} estado */
  mostrar(posM, half, estado) {
    const m = this._asegurar(); if (!m) return;
    const c = (ESTADOS_COLOCACION[estado] ?? ESTADOS_COLOCACION.neutro).color, B = BABYLON;
    m.position.set(posM.x, posM.y, posM.z); m.scaling.set(Math.max(0.02, half.x * 2), Math.max(0.02, half.y * 2), Math.max(0.02, half.z * 2));
    this.mat.emissiveColor = new B.Color3(c.r, c.g, c.b); m.edgesColor = new B.Color4(c.r, c.g, c.b, 1);
    m.setEnabled(true);
  }
  ocultar() { if (this.malla && !this.malla.isDisposed()) this.malla.setEnabled(false); }
  get visible() { return !!this.malla && !this.malla.isDisposed() && this.malla.isEnabled(); }
  dispose() { try { this.malla?.dispose(); this.mat?.dispose(); } catch { /* ya liberado */ } this.malla = null; this.mat = null; }
}
