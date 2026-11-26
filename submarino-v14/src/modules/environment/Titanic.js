// Pecio del RMS Titanic (solo visual + choque aproximado): la sección de proa tal como se ve hoy en el fondo,
// hundida unos 12 m en el sedimento, con el casco negro devorado por las "rustículas", la barandilla de proa,
// las anclas, el mástil de proa caído sobre la cubierta, el hueco de la gran escalera y el de la chimenea nº 1,
// los pescantes de los botes, la rotura de la popa con planchas retorcidas; la popa colapsada aparte y un campo
// de restos con calderas. Ejes locales: +z = proa, +x = estribor, +y = arriba (metros).
import { aplicarDetalle, TIPO } from '../render/Realismo.js';
import { aplicarEscaneada } from '../render/Escaneadas.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const TAU = Math.PI * 2;

export class Titanic {
  /** sitio: { x, z, rumbo (rad), fondoY } en coordenadas del mundo. */
  constructor(sm, seabed, sitio) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.seabed = seabed; this.activo = false; this.colisiones = [];
    let seed = 1912; this.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.root = new B.TransformNode('titanic', scene);
    this.sitio = sitio;
    this.root.position.set(sitio.x, sitio.fondoY, sitio.z); this.root.rotation.y = sitio.rumbo;
    this.root.rotation.z = 0.035; this.root.rotation.x = -0.012; // ligera escora, como el pecio real
    const pbr = (n, col, det, extra = {}) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = new B.Color3(...col); m.metallic = 0.2; m.roughness = 0.8; m.backFaceCulling = false; m.twoSidedLighting = true; Object.assign(m, extra); aplicarDetalle(m, det); return m; };
    this.M = {
      casco: pbr('titanic-casco', [0.05, 0.05, 0.05], { tipo: TIPO.titanic, params: [-4, 13, -11, 0] }),
      oxido: pbr('titanic-oxido', [0.36, 0.17, 0.07], { tipo: TIPO.generico, params: [0, 1.4, 1, 0] }),
      blanco: pbr('titanic-superestructura', [0.42, 0.36, 0.3], { tipo: TIPO.generico, params: [0, 1.1, 1, 0] }),
      madera: pbr('titanic-cubierta', [0.17, 0.13, 0.1], { tipo: TIPO.generico, params: [0, 0.6, 1, 0] }),
      hueco: (() => { const m = new B.PBRMaterial('titanic-hueco', scene); m.albedoColor = new B.Color3(0.004, 0.004, 0.004); m.roughness = 1; m.metallic = 0; return m; })(),
      bronce: pbr('titanic-bronce', [0.35, 0.3, 0.18], { tipo: TIPO.bronce }),
      rusticula: pbr('titanic-rusticula', [0.5, 0.2, 0.06], { tipo: TIPO.generico, params: [0, 1.5, 1, 0] }, { roughness: 1 })
    };
    // óxido y pintura vieja escaneados (Poly Haven, CC0) bajo el detalle procedural
    aplicarEscaneada(this.M.casco, 'oxido', 0.25, { nivelRelieve: 1.1, orm: false }); this.M.casco.albedoColor = new B.Color3(1, 1, 1);
    aplicarEscaneada(this.M.oxido, 'oxido', 1, { nivelRelieve: 1.2 }); this.M.oxido.albedoColor = new B.Color3(0.85, 0.8, 0.75);
    aplicarEscaneada(this.M.rusticula, 'oxido', 1, { nivelRelieve: 1.4 });
    aplicarEscaneada(this.M.blanco, 'pinturaVieja', 1, { nivelRelieve: 1 }); this.M.blanco.albedoColor = new B.Color3(0.75, 0.68, 0.6);
    // cubierta de tablones de madera envejecidos (escaneados), con tablas de ~2 m a lo largo del barco
    aplicarEscaneada(this.M.madera, 'tablones', 1, { nivelRelieve: 1.3 }); this.M.madera.albedoColor = new B.Color3(0.55, 0.5, 0.45);
    for (const t of [this.M.madera.albedoTexture, this.M.madera.bumpTexture, this.M.madera.metallicTexture]) { t.uScale = 60; t.vScale = 12; }
    this.L = 140; this.alturaCubierta = 13;
    this._casco(); this._cubierta(); this._superestructura(); this._barandilla(); this._anclas(); this._mastil();
    this._portillas(); this._rusticulas(); this._rotura(); this._popa(); this._restos(); this._lodo();
    this.root.getChildMeshes().forEach((m) => { m.isPickable = false; m.freezeWorldMatrix?.(); });
    this.setEnabled(false);
  }

  /** Lodo abisal amontonado alrededor del casco (el pecio está hundido en el sedimento), con bordes que se funden con el fondo. */
  _lodo() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2, W = 46, Lg = this.L + 70, n = 70;
    const g = B.MeshBuilder.CreateGround('titanic-lodo', { width: W * 2, height: Lg, subdivisions: n, updatable: true }, scene);
    g.parent = this.root;
    const pos = g.getVerticesData(B.VertexBuffer.PositionKind), col = [];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], z = pos[i + 2], w = this._mundo(V(x, 0, z));
      const borde = Math.max(0, Math.abs(x) - (z > -L && z < L ? this._manga(Math.min(z, L - 1)) : 0));
      const montón = Math.exp(-borde / 5) * (z > -L - 10 && z < L + 4 ? 2.2 : 0.6);
      pos[i + 1] = this.seabed.heightAt(w.x, w.z) - this.sitio.fondoY + 0.12 + montón;
      const e = Math.max(Math.abs(x) / W, Math.abs(z) / (Lg / 2)), a = 1 - Math.min(1, Math.max(0, (e - 0.6) / 0.4));
      col.push(1, 1, 1, a * a * (3 - 2 * a));
    }
    g.updateVerticesData(B.VertexBuffer.PositionKind, pos); g.setVerticesData(B.VertexBuffer.ColorKind, col, false, 4);
    const nr = []; B.VertexData.ComputeNormals(pos, g.getIndices(), nr); g.updateVerticesData(B.VertexBuffer.NormalKind, nr);
    g.hasVertexAlpha = true;
    const m = new B.PBRMaterial('titanic-lodo', scene); aplicarEscaneada(m, 'lodo', 14, { nivelRelieve: 1.4 }); m.albedoColor = new B.Color3(0.6, 0.55, 0.5);
    m.transparencyMode = B.Material.MATERIAL_ALPHABLEND; m.useVertexColors = false; m.environmentIntensity = 0.5;
    g.material = m; g.receiveShadows = true;
  }

  _manga(z) {
    const L = this.L / 2;
    if (z > L - 32) { const k = (z - (L - 32)) / 32; return 14 * Math.sqrt(Math.max(0.0, 1 - k * k * 0.97)) + 0.15; } // proa afilada
    return 14;
  }
  _cubiertaY(z) { const L = this.L / 2; return this.alturaCubierta + Math.max(0, (z - (L - 45)) / 45) * 2.2; } // arrufo hacia la proa

  _casco() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2, paths = [];
    for (let i = 0; i <= 56; i++) {
      const z = -L + (i / 56) * this.L, a = this._manga(z), top = this._cubiertaY(z) - (z < -L + 6 ? this.rnd() * 5 : 0), pts = [];
      for (let j = 0; j <= 20; j++) {
        const ang = (j / 20) * Math.PI, xs = Math.cos(ang) * a, prof = Math.pow(Math.sin(ang), 0.35);
        pts.push(V(xs, top - prof * (top + 12), z));
      }
      paths.push(pts);
    }
    const casco = B.MeshBuilder.CreateRibbon('titanic-casco', { pathArray: paths, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    { // UV en metros (z a lo largo, y en altura): la textura escaneada no se estira a lo largo de 140 m
      const pos = casco.getVerticesData(B.VertexBuffer.PositionKind), uv = new Float32Array(pos.length / 3 * 2);
      for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = pos[i + 2] + pos[i] * 0.3; uv[j + 1] = pos[i + 1]; }
      casco.setVerticesData(B.VertexBuffer.UVKind, uv);
    }
    casco.material = this.M.casco; casco.parent = this.root;
    const roda = B.MeshBuilder.CreateCylinder('titanic-roda', { diameter: 0.5, height: 26, tessellation: 8 }, scene);
    roda.position.set(0, this._cubiertaY(L) - 13, L - 0.1); roda.material = this.M.casco; roda.parent = this.root;
    for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 40; i++) { const z = -L + 4 + (i / 40) * (this.L - 4.2); pts.push(V(s * this._manga(z), this._cubiertaY(z) + 0.25, z)); }
      const regala = B.MeshBuilder.CreateTube('titanic-regala', { path: pts, radius: 0.3, tessellation: 6 }, scene); regala.material = this.M.oxido; regala.parent = this.root;
    }
    // choque sólido: elipsoides solapados cada 4 m (casco) y una segunda capa para cubiertas y casetas
    for (let z = -L + 2; z <= L - 1; z += 4) {
      const p = this._mundo(V(0, this._cubiertaY(z) * 0.45, z));
      this.colisiones.push({ x: p.x, y: p.y, z: p.z, ax: this._manga(z) + 0.6, ay: this._cubiertaY(z) * 0.62 + 2, az: 4.6, rot: this.sitio.rumbo });
    }
    for (let z = -64; z <= 24; z += 4) {
      const p = this._mundo(V(0, this.alturaCubierta + 5, z));
      this.colisiones.push({ x: p.x, y: p.y, z: p.z, ax: 12.5, ay: 6, az: 4.6, rot: this.sitio.rumbo });
    }
    { const p = this._mundo(V(0.6, this._cubiertaY(40) + 2.5, 24)); this.colisiones.push({ x: p.x, y: p.y, z: p.z, ax: 2, ay: 3, az: 17, rot: this.sitio.rumbo }); } // mástil caído
  }

  _cubierta() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2, izq = [], der = [];
    for (let i = 0; i <= 40; i++) { const z = -L + 3 + (i / 40) * (this.L - 3.3), y = this._cubiertaY(z), a = this._manga(z) - 0.2; izq.push(V(-a, y, z)); der.push(V(a, y, z)); }
    const cub = B.MeshBuilder.CreateRibbon('titanic-cubierta', { pathArray: [izq, der], sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    cub.material = this.M.madera; cub.parent = this.root;
    const cy = (z) => this._cubiertaY(z);
    for (const [z, w, d] of [[48, 6, 5], [34, 7, 6]]) { const e = B.MeshBuilder.CreateBox('titanic-escotilla', { width: w, height: 1.0, depth: d }, scene); e.position.set(0, cy(z) + 0.5, z); e.material = this.M.oxido; e.parent = this.root; }
    for (const [x, z] of [[-3, 58], [3, 58], [0, 62], [-5, 53], [5, 53]]) { const c = B.MeshBuilder.CreateCylinder('titanic-cabrestante', { diameterTop: 1.0, diameterBottom: 1.5, height: 1.4, tessellation: 16 }, scene); c.position.set(x, cy(z) + 0.7, z); c.material = this.M.oxido; c.parent = this.root; }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const b = B.MeshBuilder.CreateCylinder('titanic-bita', { diameter: 0.6, height: 1, tessellation: 10 }, scene); b.position.set(s * (this._manga(40 + i * 4) - 1.5), cy(40 + i * 4) + 0.5, 40 + i * 4); b.material = this.M.oxido; b.parent = this.root; }
    const escalera = B.MeshBuilder.CreateBox('titanic-hueco-escalera', { width: 7, height: 0.4, depth: 9 }, scene); escalera.position.set(0, cy(-14) + 9.0, -14); escalera.material = this.M.hueco; escalera.parent = this.root;
    const chim = B.MeshBuilder.CreateCylinder('titanic-hueco-chimenea', { diameter: 7.5, height: 0.6, tessellation: 24 }, scene); chim.scaling.z = 1.45; chim.position.set(0, cy(-2) + 9.1, -2); chim.material = this.M.hueco; chim.parent = this.root;
    const borde = B.MeshBuilder.CreateTorus('titanic-brocal-chimenea', { diameter: 7.8, thickness: 0.5, tessellation: 32 }, scene); borde.scaling.z = 1.45; borde.position.copyFrom(chim.position); borde.position.y += 0.3; borde.material = this.M.oxido; borde.parent = this.root;
  }

  _superestructura() {
    const B = BABYLON, scene = this.sm.scene, M = this.M, y0 = this.alturaCubierta;
    const niveles = [[0, -66, 26, 24, 3.0], [3.0, -66, 22, 22, 3.0], [6.0, -64, 18, 20, 3.0]];
    const ventana = B.MeshBuilder.CreatePlane('titanic-ventana', { width: 1.0, height: 1.1, sideOrientation: B.Mesh.DOUBLESIDE }, scene); ventana.material = M.hueco; ventana.isVisible = false; ventana.parent = this.root;
    for (const [dy, z0, z1, ancho, alto] of niveles) {
      const largo = z1 - z0, caja = B.MeshBuilder.CreateBox('titanic-caseta', { width: ancho, height: alto, depth: largo }, scene);
      caja.position.set(0, y0 + dy + alto / 2, (z0 + z1) / 2); caja.material = M.blanco; caja.parent = this.root;
      for (const s of [-1, 1]) for (let z = z0 + 2; z < z1 - 1; z += 2.4) {
        if (this.rnd() < 0.12) continue;
        const v = ventana.createInstance('ventana'); v.parent = this.root; v.position.set(s * (ancho / 2 + 0.03), y0 + dy + alto * 0.55, z); v.rotation.y = s * Math.PI / 2;
      }
    }
    const tele = B.MeshBuilder.CreateCylinder('titanic-telemotor', { diameterTop: 0.5, diameterBottom: 0.8, height: 1.4, tessellation: 12 }, scene); tele.position.set(0, y0 + 9.7, 22); tele.material = M.bronce; tele.parent = this.root;
    for (const s of [-1, 1]) for (let z = -58; z < 18; z += 9) {
      for (const dz of [-1.6, 1.6]) {
        const p = []; for (let k = 0; k <= 6; k++) { const t = k / 6; p.push(V(s * (9.5 + Math.sin(t * 1.6) * 1.8), y0 + 9 + t * 3.5 - t * t * 1.2, z + dz)); }
        const d = B.MeshBuilder.CreateTube('titanic-pescante', { path: p, radius: 0.16, tessellation: 6 }, scene); d.material = M.oxido; d.parent = this.root;
      }
    }
    const cand = B.MeshBuilder.CreateCylinder('titanic-candelero-botes', { diameter: 0.08, height: 1.1, tessellation: 5 }, scene); cand.material = M.oxido; cand.isVisible = false; cand.parent = this.root;
    for (const s of [-1, 1]) for (let z = -60; z < 20; z += 1.4) { if (this.rnd() < 0.35) continue; const b = cand.createInstance('candelero'); b.parent = this.root; b.position.set(s * 11, y0 + 9.55, z); b.rotation.z = (this.rnd() - 0.5) * 0.5; }
  }

  /** La barandilla de proa, el lugar más reconocible del pecio. */
  _barandilla() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2;
    const poste = B.MeshBuilder.CreateCylinder('titanic-poste', { diameter: 0.09, height: 1.1, tessellation: 6 }, scene); poste.material = this.M.oxido; poste.isVisible = false; poste.parent = this.root;
    const rail = (s, alto) => { const pts = []; for (let i = 0; i <= 30; i++) { const z = 28 + (i / 30) * (L - 28 - 0.3); pts.push(V(s * (this._manga(z) - 0.35), this._cubiertaY(z) + alto, z)); } return pts; };
    for (const s of [-1, 1]) {
      for (const alto of [0.55, 1.1]) { const t = B.MeshBuilder.CreateTube('titanic-pasamanos', { path: rail(s, alto), radius: 0.05, tessellation: 5 }, scene); t.material = this.M.oxido; t.parent = this.root; }
      for (let i = 0; i <= 24; i++) { const z = 28 + (i / 24) * (L - 28.4), p = poste.createInstance('titanic-poste'); p.parent = this.root; p.position.set(s * (this._manga(z) - 0.35), this._cubiertaY(z) + 0.55, z); }
    }
  }

  _anclas() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2;
    for (const s of [-1, 1]) {
      const z = L - 12, x = s * (this._manga(z) + 0.4), y = this._cubiertaY(z) - 5;
      const cana = B.MeshBuilder.CreateBox('titanic-ancla-cana', { width: 0.7, height: 4.5, depth: 0.7 }, scene); cana.position.set(x, y, z); cana.material = this.M.oxido; cana.parent = this.root;
      const brazos = B.MeshBuilder.CreateTorus('titanic-ancla-brazos', { diameter: 3.4, thickness: 0.55, tessellation: 20, arc: 0.5 }, scene);
      brazos.rotation.set(Math.PI / 2, s * Math.PI / 2, Math.PI); brazos.position.set(x, y - 2.2, z); brazos.material = this.M.oxido; brazos.parent = this.root;
      const escoben = B.MeshBuilder.CreateTorus('titanic-escoben', { diameter: 1.4, thickness: 0.3, tessellation: 16 }, scene); escoben.rotation.z = Math.PI / 2; escoben.position.set(x - s * 0.2, y + 2.6, z); escoben.material = this.M.oxido; escoben.parent = this.root;
    }
    const esl = B.MeshBuilder.CreateTorus('titanic-eslabon', { diameter: 0.55, thickness: 0.12, tessellation: 10 }, scene); esl.material = this.M.oxido; esl.isVisible = false; esl.parent = this.root;
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const t = i / 25, z = 61 - t * 9, x = s * (3 + (1 - t) * 3); const e = esl.createInstance('titanic-cadena'); e.parent = this.root; e.position.set(x, this._cubiertaY(z) + 0.15, z); e.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.atan2(s * 3, 9), 0); }
  }

  /** El mástil de proa se desplomó hacia atrás sobre la cubierta; conserva la cofa (puesto del vigía). */
  _mastil() {
    const B = BABYLON, scene = this.sm.scene, base = V(0, this._cubiertaY(40) + 0.5, 40);
    const m = B.MeshBuilder.CreateCylinder('titanic-mastil', { diameterTop: 0.6, diameterBottom: 1.1, height: 32, tessellation: 14 }, scene);
    m.material = this.M.oxido; m.parent = this.root; m.position = base.add(V(0.6, 2.2, -15.5)); m.rotation.x = -(Math.PI / 2 - 0.08); m.rotation.z = 0.04;
    const cofa = B.MeshBuilder.CreateCylinder('titanic-cofa', { diameter: 2.0, height: 1.6, tessellation: 16, cap: B.Mesh.NO_CAP }, scene);
    cofa.parent = m; cofa.position.y = 4; cofa.material = this.M.oxido;
  }

  _portillas() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2;
    const base = B.MeshBuilder.CreateTorus('titanic-portilla', { diameter: 0.45, thickness: 0.09, tessellation: 12 }, scene); base.rotation.z = Math.PI / 2; base.bakeCurrentTransformIntoVertices(); base.material = this.M.bronce; base.isVisible = false; base.parent = this.root;
    const vid = B.MeshBuilder.CreateCylinder('titanic-portilla-hueco', { diameter: 0.4, height: 0.05, tessellation: 12 }, scene); vid.rotation.z = Math.PI / 2; vid.bakeCurrentTransformIntoVertices(); vid.material = this.M.hueco; vid.isVisible = false; vid.parent = this.root;
    for (const s of [-1, 1]) for (const y of [7.5, 10.5]) for (let z = -L + 6; z < L - 14; z += 1.6) {
      if (this.rnd() < 0.08) continue;
      const x = s * (this._manga(z) + 0.03);
      const a = base.createInstance('portilla'); a.parent = this.root; a.position.set(x, y, z);
      const b = vid.createInstance('portilla-h'); b.parent = this.root; b.position.set(x, y, z);
    }
  }

  /** Rustículas: estalactitas de óxido que cuelgan de bordes y barandillas. */
  _rusticulas() {
    const B = BABYLON, scene = this.sm.scene, L = this.L / 2;
    const r = B.MeshBuilder.CreateCylinder('titanic-rusticula', { diameterTop: 0.22, diameterBottom: 0.0, height: 1, tessellation: 6 }, scene); r.material = this.M.rusticula; r.isVisible = false; r.parent = this.root;
    for (let i = 0; i < 520; i++) {
      const z = -L + 3 + this.rnd() * (this.L - 8), s = this.rnd() < 0.5 ? -1 : 1, en = this.rnd();
      const h = 0.4 + this.rnd() * 2.2, inst = r.createInstance('rusticula'); inst.parent = this.root;
      if (en < 0.55) inst.position.set(s * (this._manga(z) + 0.15), this._cubiertaY(z) - h / 2, z);
      else if (en < 0.8) inst.position.set(s * (this._manga(z) + 0.1), (this.rnd() < 0.5 ? 7.2 : 10.2) - h / 2, z);
      else inst.position.set((this.rnd() - 0.5) * 20, this.alturaCubierta + 9 - h / 2, -60 + this.rnd() * 75);
      inst.scaling.set(0.6 + this.rnd(), h, 0.6 + this.rnd());
    }
  }

  /** Extremo roto: planchas retorcidas y vigas que asoman donde el barco se partió. */
  _rotura() {
    const B = BABYLON, scene = this.sm.scene, z0 = -this.L / 2;
    for (let i = 0; i < 26; i++) {
      const p = B.MeshBuilder.CreateBox('titanic-plancha-rota', { width: 2 + this.rnd() * 5, height: 0.12, depth: 1.5 + this.rnd() * 4 }, scene);
      p.position.set((this.rnd() - 0.5) * 26, this.rnd() * 14 - 4, z0 - this.rnd() * 3); p.rotation.set(this.rnd() * 3, this.rnd() * 3, this.rnd() * 3);
      p.material = i % 3 ? this.M.casco : this.M.oxido; p.parent = this.root;
    }
    for (let i = 0; i < 10; i++) { const v = B.MeshBuilder.CreateBox('titanic-viga', { width: 0.4, height: 0.4, depth: 6 + this.rnd() * 6 }, scene); v.position.set((this.rnd() - 0.5) * 22, this.rnd() * 12 - 2, z0 - 1); v.rotation.set((this.rnd() - 0.5), (this.rnd() - 0.5) * 2, (this.rnd() - 0.5)); v.material = this.M.oxido; v.parent = this.root; }
  }

  /** Popa: separada de la proa, colapsada sobre sí misma, con la hélice central asomando del sedimento. */
  _popa() {
    const B = BABYLON, scene = this.sm.scene;
    const nodo = new B.TransformNode('titanic-popa', scene); nodo.parent = this.root; nodo.position.set(12, 0, -this.L / 2 - 95); nodo.rotation.y = 2.6;
    const mundo = this._mundo(nodo.position); nodo.position.y = this.seabed.heightAt(mundo.x, mundo.z) - this.sitio.fondoY - 2;
    for (let i = 0; i < 22; i++) {
      const c = B.MeshBuilder.CreateBox('titanic-popa-trozo', { width: 6 + this.rnd() * 14, height: 1.5 + this.rnd() * 6, depth: 4 + this.rnd() * 10 }, scene);
      c.position.set((this.rnd() - 0.5) * 22, this.rnd() * 6, (this.rnd() - 0.5) * 30); c.rotation.set((this.rnd() - 0.5) * 0.8, this.rnd() * 3, (this.rnd() - 0.5) * 0.8);
      c.material = i % 4 === 0 ? this.M.oxido : i % 4 === 1 ? this.M.blanco : this.M.casco; c.parent = nodo;
    }
    const buje = B.MeshBuilder.CreateCylinder('titanic-buje', { diameter: 1.8, height: 1.6, tessellation: 16 }, scene); buje.rotation.x = Math.PI / 2; buje.position.set(0, 4, 18); buje.material = this.M.bronce; buje.parent = nodo;
    for (let k = 0; k < 4; k++) { const pala = B.MeshBuilder.CreateBox('titanic-pala', { width: 1.6, height: 4.2, depth: 0.25 }, scene); pala.parent = buje; pala.rotation.set(0, k * TAU / 4, 0.35); pala.position.set(Math.cos(k * TAU / 4) * 2.1, 0, Math.sin(k * TAU / 4) * 2.1); pala.material = this.M.bronce; }
    const timon = B.MeshBuilder.CreateBox('titanic-timon', { width: 0.7, height: 10, depth: 5 }, scene); timon.position.set(0, 3, 21); timon.rotation.y = 0.5; timon.material = this.M.oxido; timon.parent = nodo;
    const p = this._mundo(nodo.position); this.colisiones.push({ x: p.x, y: p.y + 4, z: p.z, ax: 16, ay: 8, az: 18, rot: this.sitio.rumbo + 2.6 });
    this.popa = nodo; this.bujeMalla = buje; this.timonMalla = timon;
  }

  /** Campo de restos: calderas, planchas, carbón, bañeras, sillas, vajilla y zapatos. */
  _restos() {
    const B = BABYLON, scene = this.sm.scene, M = this.M;
    const enFondo = (x, z) => { const w = this._mundo(V(x, 0, z)); return this.seabed.heightAt(w.x, w.z) - this.sitio.fondoY; };
    for (let i = 0; i < 5; i++) {
      const x = -10 + this.rnd() * 30, z = -this.L / 2 - 20 - this.rnd() * 60, c = B.MeshBuilder.CreateCylinder('titanic-caldera', { diameter: 4.8, height: 6, tessellation: 24 }, scene);
      c.rotation.set(Math.PI / 2, this.rnd() * 3, 0); c.position.set(x, enFondo(x, z) + 1.8, z); c.material = M.oxido; c.parent = this.root;
      const t = B.MeshBuilder.CreateTorus('titanic-caldera-aro', { diameter: 4.9, thickness: 0.25, tessellation: 24 }, scene); t.parent = c; t.position.y = 2.6; t.material = M.casco;
      const w = this._mundo(c.position); this.colisiones.push({ x: w.x, y: w.y, z: w.z, ax: 3, ay: 2.6, az: 3.4, rot: 0 });
      (this.calderas ??= []).push(w);
    }
    const pieza = (n, crear, mat, cuantos, alto) => { const b = crear(); b.material = mat; b.isVisible = false; b.parent = this.root;
      for (let i = 0; i < cuantos; i++) { const x = (this.rnd() - 0.5) * 70, z = -this.L / 2 + 10 - this.rnd() * 120, inst = b.createInstance(n); inst.parent = this.root; inst.position.set(x, enFondo(x, z) + alto, z); inst.rotation.set((this.rnd() - 0.5) * 0.6, this.rnd() * TAU, (this.rnd() - 0.5) * 0.6); inst.scaling.setAll(0.6 + this.rnd() * 0.9); } };
    pieza('titanic-chapa', () => B.MeshBuilder.CreateBox('chapa', { width: 3, height: 0.1, depth: 2 }, scene), M.casco, 70, 0.1);
    pieza('titanic-carbon', () => B.MeshBuilder.CreateIcoSphere('carbon', { radius: 0.25, subdivisions: 1 }, scene), M.hueco, 160, 0.1);
    pieza('titanic-banera', () => { const s = B.MeshBuilder.CreateSphere('banera', { diameterX: 1.6, diameterY: 0.6, diameterZ: 0.75, segments: 8, slice: 0.5, sideOrientation: B.Mesh.DOUBLESIDE }, scene); s.rotation.x = Math.PI; s.bakeCurrentTransformIntoVertices(); return s; }, M.blanco, 6, 0.3);
    pieza('titanic-silla', () => B.MeshBuilder.CreateBox('silla', { width: 0.5, height: 0.9, depth: 0.5 }, scene), M.madera, 24, 0.4);
    pieza('titanic-vajilla', () => B.MeshBuilder.CreateCylinder('plato', { diameter: 0.28, height: 0.03, tessellation: 12 }, scene), M.blanco, 140, 0.03);
    pieza('titanic-zapato', () => B.MeshBuilder.CreateSphere('zapato', { diameterX: 0.12, diameterY: 0.1, diameterZ: 0.3, segments: 6 }, scene), M.madera, 30, 0.05);
  }

  _mundo(local) { this.root.computeWorldMatrix(true); return BABYLON.Vector3.TransformCoordinates(local, this.root.getWorldMatrix()); }
  get centroMundo() { return this._mundo(V(0, 0, 0)); }
  get popaMundo() { return this.popa ? this.popa.getAbsolutePosition() : this._mundo(V(0, 0, -this.L / 2 - 95)); }
  /** Puntos de interés reales del modelo (posiciones de mundo) para los descubrimientos. Solo lectura. */
  puntosInteres() {
    const abs = (m) => { m?.computeWorldMatrix?.(true); return m ? m.getAbsolutePosition().clone() : null; };
    return {
      mastil: this._mundo(V(0.6, this._cubiertaY(40) + 2.5, 24)),
      helice: abs(this.bujeMalla), timon: abs(this.timonMalla),
      calderas: (this.calderas ?? []).map((w) => w.clone()),
      restos: this._mundo(V(0, 0, -this.L / 2 - 50))
    };
  }
  /** Distancia horizontal (m) de un punto al eje de la proa hundida. */
  distancia(p) {
    if (!this._eje) this._eje = [this._mundo(V(0, 0, -this.L / 2)), this._mundo(V(0, 0, this.L / 2))];
    const [a, b] = this._eje, abx = b.x - a.x, abz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz)));
    return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
  }
  setEnabled(b) { this.activo = b; this.root.setEnabled(b); }
}
