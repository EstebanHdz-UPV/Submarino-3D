// Vida marina (solo visual): bancos de peces de cinco especies, tiburones, mantarrayas y medusas con tentáculos.
// Cada animal tiene un cuerpo con forma anatómica (perfil fusiforme, aletas, cola bifurcada) y su piel
// (escamas, contrasombreado, ojos, franjas, fotóforos) y su natación ondulante se calculan en la GPU.
// Los animales viven en un volumen que acompaña a la cámara: siempre hay vida alrededor con bajo coste.
import { aplicarDetalle, TIPO, ANIM } from '../render/Realismo.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Malla plana (aleta) a partir de un contorno en el plano indicado; doble cara. */
function aleta(scene, nombre, puntos) {
  const B = BABYLON, pos = [], ind = [], nor = [];
  const c = puntos.reduce((a, p) => a.add(p), V(0, 0, 0)).scale(1 / puntos.length);
  pos.push(c.x, c.y, c.z); for (const p of puntos) pos.push(p.x, p.y, p.z);
  for (let i = 1; i < puntos.length; i++) ind.push(0, i, i + 1);
  B.VertexData.ComputeNormals(pos, ind, nor);
  const vd = new B.VertexData(); vd.positions = pos; vd.indices = ind; vd.normals = nor; vd.uvs = new Array((pos.length / 3) * 2).fill(0);
  const m = new B.Mesh(nombre, scene); vd.applyToMesh(m); return m;
}

/** Cuerpo de pez por secciones elípticas a lo largo de z (nariz en +0.5). */
function cuerpo(scene, nombre, { alto = 0.32, ancho = 0.5, nariz = 0.5, pedunculo = -0.34, punta = 0.3, perfil }) {
  const B = BABYLON, anillos = [], NS = 26, NR = 18;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, z = nariz + (pedunculo - nariz) * s;
    const f = perfil ? perfil(s) : (s < punta ? Math.sqrt(s / punta) : 1 - ((s - punta) / (1 - punta)) ** 1.7 * 0.86);
    const h = Math.max(0.004, alto * 0.5 * f), w = Math.max(0.003, h * ancho);
    const anillo = [];
    for (let k = 0; k <= NR; k++) { const a = (k / NR) * TAU; anillo.push(V(Math.cos(a) * w, Math.sin(a) * h - 0.012 * f, z)); }
    anillos.push(anillo);
  }
  return B.MeshBuilder.CreateRibbon(nombre, { pathArray: anillos, closePath: false, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
}

function pez(scene, nombre, op = {}) {
  const B = BABYLON, H = op.alto ?? 0.32;
  const partes = [cuerpo(scene, `${nombre}-cuerpo`, op)];
  const zp = op.pedunculo ?? -0.34, hp = H * 0.07;
  // cola bifurcada
  const lob = op.lobulo ?? 0.22, larga = op.colaLargo ?? 0.2, asim = op.asimetria ?? 1;
  partes.push(aleta(scene, `${nombre}-cola`, [V(0, hp, zp + 0.02), V(0, lob * asim, zp - larga), V(0, 0.01, zp - larga * 0.55), V(0, -lob / asim, zp - larga * 0.95), V(0, -hp, zp + 0.02)]));
  // dorsal
  const dh = op.dorsal ?? H * 0.42, dz = op.dorsalZ ?? 0.08;
  partes.push(aleta(scene, `${nombre}-dorsal`, [V(0, H * 0.42, dz + 0.16), V(0, H * 0.45 + dh, dz - 0.05), V(0, H * 0.4 + dh * 0.25, dz - 0.16), V(0, H * 0.38, dz - 0.2)]));
  // anal y pélvica
  partes.push(aleta(scene, `${nombre}-anal`, [V(0, -H * 0.3, -0.05), V(0, -H * 0.3 - dh * 0.45, -0.17), V(0, -H * 0.22, -0.24)]));
  // pectorales
  const pz = op.pectoralZ ?? 0.2, pl = op.pectoral ?? 0.16;
  for (const s of [-1, 1]) partes.push(aleta(scene, `${nombre}-pect-${s}`, [V(s * H * 0.12, -H * 0.08, pz), V(s * (H * 0.12 + pl * 0.8), -H * 0.08 - pl * (op.pectoralCaida ?? 0.35), pz - pl), V(s * H * 0.14, -H * 0.04, pz - pl * 0.55)]));
  if (op.pico) { // espada del pez espada / marlín
    const p = B.MeshBuilder.CreateCylinder(`${nombre}-pico`, { height: op.pico, diameterTop: 0.004, diameterBottom: H * 0.13, tessellation: 8 }, scene);
    p.rotation.x = Math.PI / 2; p.position.set(0, 0.0, 0.47 + op.pico / 2); p.bakeCurrentTransformIntoVertices(); partes.push(p);
  }
  const m = B.Mesh.MergeMeshes(partes, true, true, undefined, false, false);
  m.name = nombre; return m;
}

function manta(scene, nombre) {
  const B = BABYLON, NU = 28, NV = 14, sup = [], inf = [];
  for (let i = 0; i <= NU; i++) {
    const u = (i / NU) * 2 - 1, au = Math.abs(u);
    const largo = 0.5 * Math.pow(1 - au, 0.75) + 0.02, adel = 0.12 * (1 - au) - 0.18 * au * au; // alas barridas hacia atrás
    const ps = [], pi = [];
    for (let j = 0; j <= NV; j++) {
      const v = (j / NV) * 2 - 1, z = adel + v * largo, grosor = 0.07 * (1 - au * au) * (1 - v * v) + 0.002;
      ps.push(V(u * 0.5, grosor, z)); pi.push(V(u * 0.5, -grosor * 0.6, z));
    }
    sup.push(ps); inf.push(pi);
  }
  const a = B.MeshBuilder.CreateRibbon(`${nombre}-dorso`, { pathArray: sup }, scene);
  const b = B.MeshBuilder.CreateRibbon(`${nombre}-vientre`, { pathArray: inf, sideOrientation: B.Mesh.BACKSIDE }, scene);
  const cola = B.MeshBuilder.CreateTube(`${nombre}-cola`, { path: [V(0, 0, -0.35), V(0, 0.01, -0.7), V(0, 0.02, -1.05)], radius: 0.008, tessellation: 6 }, scene);
  const cef = [-1, 1].map((s) => aleta(scene, `${nombre}-cef-${s}`, [V(s * 0.07, 0.01, 0.38), V(s * 0.1, -0.02, 0.52), V(s * 0.13, -0.05, 0.4)]));
  const m = B.Mesh.MergeMeshes([a, b, cola, ...cef], true, true, undefined, false, false);
  m.name = nombre; return m;
}

function medusa(scene, nombre) {
  const B = BABYLON;
  const forma = [V(0.001, 0.46, 0), V(0.18, 0.43, 0), V(0.33, 0.34, 0), V(0.44, 0.2, 0), V(0.5, 0.05, 0), V(0.52, -0.02, 0), V(0.46, -0.04, 0), V(0.4, 0.02, 0)];
  const campana = B.MeshBuilder.CreateLathe(`${nombre}-campana`, { shape: forma, tessellation: 40, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
  const partes = [campana];
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 16; k++) { // tentáculos finos desde el borde
    const a = (k / 16) * TAU, r = 0.48, L = 1.6 + rnd() * 1.4;
    const path = Array.from({ length: 12 }, (_, i) => { const t = i / 11; return V(Math.cos(a) * r * (1 - t * 0.25), -0.03 - t * L, Math.sin(a) * r * (1 - t * 0.25)); });
    partes.push(B.MeshBuilder.CreateTube(`${nombre}-t${k}`, { path, radius: 0.008, tessellation: 4 }, scene));
  }
  for (let k = 0; k < 4; k++) { // brazos orales con volantes
    const a = (k / 4) * TAU + 0.4;
    const path = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return V(Math.cos(a) * 0.08 + Math.cos(a + t * 5) * 0.06 * t, -0.02 - t * 1.1, Math.sin(a) * 0.08 + Math.sin(a + t * 5) * 0.06 * t); });
    partes.push(B.MeshBuilder.CreateTube(`${nombre}-b${k}`, { path, radiusFunction: (i) => 0.045 * (1 - i / 16) + 0.01, tessellation: 7 }, scene));
  }
  const m = B.Mesh.MergeMeshes(partes, true, true, undefined, false, false);
  m.name = nombre; return m;
}

/** Cetáceo (delfín/ballena): cuerpo fusiforme, aleta dorsal, pectorales y aleta caudal HORIZONTAL. */
function cetaceo(scene, nombre, { alto = 0.2, ancho = 0.95, pect = 0.14, dorsal = 0.08, pico = 0, aleta: ac = 0.16 } = {}) {
  const perfil = (s) => (s < 0.06 && pico > 0 ? 0.25 + s / 0.06 * 0.3 : s < 0.3 ? Math.pow(Math.min(1, s / 0.3), 0.6) : 1 - ((s - 0.3) / 0.7) ** 1.4 * 0.9);
  const partes = [cuerpo(scene, `${nombre}-c`, { alto, ancho, nariz: 0.5, pedunculo: -0.4, perfil })];
  const zc = -0.4;
  for (const s of [-1, 1]) partes.push(aleta(scene, `${nombre}-cola${s}`, [V(0, 0, zc + 0.03), V(s * ac, 0, zc - ac * 0.55), V(s * ac * 0.85, 0, zc - ac * 0.85), V(s * 0.02, 0, zc - ac * 0.4)]));
  partes.push(aleta(scene, `${nombre}-dorsal`, [V(0, alto * 0.45, 0.02), V(0, alto * 0.45 + dorsal, -0.07), V(0, alto * 0.42, -0.12)]));
  for (const s of [-1, 1]) partes.push(aleta(scene, `${nombre}-pect${s}`, [V(s * alto * 0.4, -alto * 0.2, 0.22), V(s * (alto * 0.4 + pect), -alto * 0.32 - pect * 0.3, 0.22 - pect * 0.7), V(s * alto * 0.42, -alto * 0.18, 0.13)]));
  const m = BABYLON.Mesh.MergeMeshes(partes, true, true, undefined, false, false); m.name = nombre; return m;
}

function tortuga(scene) {
  const B = BABYLON, p = [];
  const cap = B.MeshBuilder.CreateSphere('t-cap', { diameterX: 0.84, diameterY: 0.3, diameterZ: 1.0, segments: 20 }, scene); cap.position.y = 0.02; p.push(cap);
  const cab = B.MeshBuilder.CreateSphere('t-cab', { diameterX: 0.2, diameterY: 0.16, diameterZ: 0.26, segments: 12 }, scene); cab.position.set(0, 0.02, 0.58); p.push(cab);
  const ala = (s, z, largo, ancho, ang) => { const a = B.MeshBuilder.CreateSphere('t-ala', { diameterX: largo, diameterY: 0.04, diameterZ: ancho, segments: 10 }, scene); a.position.set(s * (0.42 + largo * 0.42), -0.01, z); a.rotation.y = s * ang; p.push(a); };
  for (const s of [-1, 1]) { ala(s, 0.25, 0.62, 0.2, 0.45); ala(s, -0.38, 0.26, 0.15, -0.5); }
  const cola = B.MeshBuilder.CreateCylinder('t-cola', { height: 0.14, diameterTop: 0.0, diameterBottom: 0.07, tessellation: 8 }, scene); cola.rotation.x = -Math.PI / 2; cola.position.z = -0.55; p.push(cola);
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'tortuga'; return m;
}

function calamar(scene) {
  const B = BABYLON, p = [];
  const manto = B.MeshBuilder.CreateLathe('cal-manto', { shape: [V(0.001, 0.62, 0), V(0.06, 0.55, 0), V(0.1, 0.35, 0), V(0.11, 0.05, 0), V(0.1, -0.05, 0)], tessellation: 20 }, scene);
  manto.rotation.x = Math.PI / 2; manto.bakeCurrentTransformIntoVertices(); p.push(manto);
  for (const s of [-1, 1]) p.push(aleta(scene, 'cal-aleta', [V(0, 0, 0.62), V(s * 0.2, 0, 0.42), V(0, 0, 0.3)]));
  const cab = B.MeshBuilder.CreateSphere('cal-cab', { diameterX: 0.17, diameterY: 0.15, diameterZ: 0.16, segments: 10 }, scene); cab.position.z = -0.1; p.push(cab);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU, largo = k < 2 ? 0.75 : 0.42, path = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; path.push(V(Math.cos(a) * 0.05 * (1 - t * 0.4), Math.sin(a) * 0.05 * (1 - t * 0.4), -0.16 - t * largo)); }
    p.push(B.MeshBuilder.CreateTube('cal-brazo', { path, radiusFunction: (i) => 0.014 * (1 - i / 10) + 0.003, tessellation: 5 }, scene));
  }
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'calamar'; return m;
}

function rape(scene) {
  const B = BABYLON, p = [];
  p.push(B.MeshBuilder.CreateSphere('r-cuerpo', { diameterX: 0.55, diameterY: 0.5, diameterZ: 0.62, segments: 16 }, scene));
  const boca = B.MeshBuilder.CreateSphere('r-boca', { diameterX: 0.42, diameterY: 0.12, diameterZ: 0.2, segments: 10 }, scene); boca.position.set(0, -0.06, 0.28); p.push(boca);
  p.push(B.MeshBuilder.CreateTube('r-cana', { path: [V(0, 0.22, 0.12), V(0, 0.42, 0.18), V(0, 0.47, 0.32), V(0, 0.4, 0.42)], radius: 0.012, tessellation: 5 }, scene));
  const luz = B.MeshBuilder.CreateSphere('r-senuelo', { diameter: 0.07, segments: 8 }, scene); luz.position.set(0, 0.39, 0.44); p.push(luz);
  p.push(aleta(scene, 'r-cola', [V(0, 0.08, -0.28), V(0, 0.16, -0.48), V(0, -0.14, -0.48), V(0, -0.06, -0.28)]));
  for (let i = 0; i < 9; i++) { const d = B.MeshBuilder.CreateCylinder('r-diente', { height: 0.06, diameterTop: 0, diameterBottom: 0.015, tessellation: 4 }, scene); d.position.set((i - 4) * 0.04, -0.02, 0.36 - Math.abs(i - 4) * 0.015); p.push(d); }
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'rape'; return m;
}

function estrella(scene) {
  const B = BABYLON, pos = [0, 0.035, 0], ind = [], n = 10;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = i % 2 ? 0.16 : 0.5; pos.push(Math.cos(a) * r, i % 2 ? 0.02 : 0.004, Math.sin(a) * r); }
  for (let i = 1; i <= n; i++) ind.push(0, i, (i % n) + 1);
  const nor = []; B.VertexData.ComputeNormals(pos, ind, nor);
  const vd = new B.VertexData(); vd.positions = pos; vd.indices = ind; vd.normals = nor; vd.uvs = new Array((pos.length / 3) * 2).fill(0);
  const m = new B.Mesh('estrella', scene); vd.applyToMesh(m); return m;
}
function erizo(scene) {
  const B = BABYLON, p = [B.MeshBuilder.CreateSphere('e-c', { diameter: 0.4, segments: 10 }, scene)];
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 36; i++) {
    const u = rnd() * TAU, v = Math.acos(rnd() * 1.6 - 0.6), dir = V(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
    const e = B.MeshBuilder.CreateCylinder('e-p', { height: 0.42, diameterTop: 0, diameterBottom: 0.018, tessellation: 4 }, scene);
    e.position = dir.scale(0.36); e.rotationQuaternion = B.Quaternion.FromUnitVectorsToRef(B.Axis.Y, dir, new B.Quaternion()); p.push(e);
  }
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'erizo'; return m;
}
function anemona(scene) {
  const B = BABYLON, col = B.MeshBuilder.CreateCylinder('a-col', { height: 0.3, diameterTop: 0.3, diameterBottom: 0.22, tessellation: 14 }, scene);
  col.position.y = 0.15; const p = [col];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU * 3.1, rr = 0.04 + (i / 26) * 0.11, h = 0.22 + (i % 3) * 0.05;
    const path = [V(Math.cos(a) * rr, 0.3, Math.sin(a) * rr), V(Math.cos(a) * rr * 1.5, 0.3 + h * 0.6, Math.sin(a) * rr * 1.5), V(Math.cos(a) * rr * 1.9, 0.3 + h, Math.sin(a) * rr * 1.9)];
    p.push(B.MeshBuilder.CreateTube('a-t', { path, radiusFunction: (j) => 0.016 * (1 - j / 3) + 0.004, tessellation: 5 }, scene));
  }
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'anemona'; return m;
}
function cangrejo(scene) {
  const B = BABYLON, c = B.MeshBuilder.CreateSphere('k-c', { diameterX: 0.5, diameterY: 0.16, diameterZ: 0.38, segments: 12 }, scene);
  c.position.y = 0.16; const p = [c];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const z = 0.1 - i * 0.07; p.push(B.MeshBuilder.CreateTube('k-pata', { path: [V(s * 0.2, 0.15, z), V(s * 0.38, 0.22, z * 1.2), V(s * 0.48, 0.0, z * 1.4)], radius: 0.016, tessellation: 4 }, scene)); }
    p.push(B.MeshBuilder.CreateTube('k-brazo', { path: [V(s * 0.16, 0.16, 0.16), V(s * 0.24, 0.2, 0.3), V(s * 0.16, 0.18, 0.4)], radius: 0.022, tessellation: 5 }, scene));
    const pinza = B.MeshBuilder.CreateSphere('k-pinza', { diameterX: 0.1, diameterY: 0.07, diameterZ: 0.16, segments: 8 }, scene); pinza.position.set(s * 0.14, 0.18, 0.46); p.push(pinza);
    const ojo = B.MeshBuilder.CreateSphere('k-ojo', { diameter: 0.04, segments: 6 }, scene); ojo.position.set(s * 0.06, 0.27, 0.17); p.push(ojo);
  }
  const m = B.Mesh.MergeMeshes(p, true, true, undefined, false, false); m.name = 'cangrejo'; return m;
}

export class Fauna {
  constructor(sm, seabed) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.seabed = seabed; this.t = 0; this.activo = false;
    let seed = 99; const rnd = this.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const material = (nombre, opts, extra = {}) => {
      const m = new B.PBRMaterial(`mat-${nombre}`, scene);
      m.albedoColor = new B.Color3(1, 1, 1); m.metallic = 0.1; m.roughness = 0.35; m.backFaceCulling = false; m.twoSidedLighting = true; m.environmentIntensity = 0.85;
      Object.assign(m, extra); aplicarDetalle(m, opts); return m;
    };
    const fuente = (mesh, mat) => { mesh.material = mat; mesh.isVisible = false; mesh.isPickable = false; return mesh; };

    // ---------- especies ----------
    const nado = (f, k, a) => ({ anim: ANIM.pez, animParams: [f, k, a, 0] });
    const tipos = [
      { nombre: 'fusilero', m: fuente(pez(scene, 'fusilero', { alto: 0.3, ancho: 0.48 }), material('fusilero', { tipo: TIPO.pez, colA: [0.06, 0.2, 0.55], colB: [0.86, 0.9, 0.95], colC: [1, 0.82, 0.1], params: [2, 0.38, 0, 0], ...nado(11, 7, 0.05) })), n: 48, tam: [0.35, 0.6], rap: 2.4, prof: [5, 60], coleo: 0.12 },
      { nombre: 'payaso', m: fuente(pez(scene, 'payaso', { alto: 0.42, ancho: 0.5, dorsal: 0.14, colaLargo: 0.16, lobulo: 0.16 }), material('payaso', { tipo: TIPO.pez, colA: [0.95, 0.36, 0.04], colB: [1, 0.55, 0.15], colC: [0.08, 0.03, 0.02], params: [1, 0.37, 0, 0], ...nado(9, 6, 0.05) })), n: 30, tam: [0.25, 0.4], rap: 1.4, prof: [2, 30], coleo: 0.18 },
      { nombre: 'atun', m: fuente(pez(scene, 'atun', { alto: 0.28, ancho: 0.62, punta: 0.38, lobulo: 0.3, colaLargo: 0.22, dorsal: 0.12, pectoral: 0.18, pectoralCaida: 0.1 }), material('atun', { tipo: TIPO.pez, colA: [0.06, 0.1, 0.2], colB: [0.82, 0.85, 0.88], colC: [0.95, 0.82, 0.2], params: [0, 0.4, 0, 0], ...nado(8, 5, 0.035) }, { metallic: 0.5 })), n: 26, tam: [1.0, 1.8], rap: 3.2, prof: [5, 150], coleo: 0.06 },
      { nombre: 'pargo', m: fuente(pez(scene, 'pargo', { alto: 0.38, ancho: 0.45, dorsal: 0.13 }), material('pargo', { tipo: TIPO.pez, colA: [0.72, 0.13, 0.1], colB: [0.96, 0.74, 0.68], colC: [0.4, 0.05, 0.05], params: [3, 0.37, 0, 0], ...nado(8, 6, 0.045) })), n: 24, tam: [0.5, 0.9], rap: 1.6, prof: [30, 250], coleo: 0.14 },
      { nombre: 'abisal', m: fuente(pez(scene, 'abisal', { alto: 0.26, ancho: 0.4, dorsal: 0.08, lobulo: 0.14 }), material('abisal', { tipo: TIPO.pez, colA: [0.03, 0.035, 0.05], colB: [0.09, 0.1, 0.13], colC: [0.2, 0.65, 1], params: [0, 0.38, 1, 0], ...nado(6, 5, 0.06) })), n: 22, tam: [0.6, 1.3], rap: 1.1, prof: [180, 500], coleo: 0.16 },
      { nombre: 'tiburon', m: fuente(pez(scene, 'tiburon', { alto: 0.18, ancho: 0.8, punta: 0.32, pedunculo: -0.3, lobulo: 0.2, colaLargo: 0.26, asimetria: 1.8, dorsal: 0.16, dorsalZ: 0.12, pectoral: 0.2, pectoralZ: 0.18, pectoralCaida: 0.45, perfil: (s) => (s < 0.32 ? Math.pow(s / 0.32, 0.55) : 1 - ((s - 0.32) / 0.68) ** 1.5 * 0.82) }), material('tiburon', { tipo: TIPO.tiburon, colA: [0.32, 0.37, 0.42], colB: [0.88, 0.88, 0.86], ...nado(3.2, 4, 0.06) })), n: 3, tam: [2.4, 3.8], rap: 1.3, prof: [10, 250], coleo: 0.05, solitario: true },
      { nombre: 'delfin', m: fuente(cetaceo(scene, 'delfin', { alto: 0.2, ancho: 0.9, pect: 0.12, dorsal: 0.1, pico: 1, aleta: 0.15 }), material('delfin', { tipo: TIPO.tiburon, colA: [0.36, 0.42, 0.48], colB: [0.86, 0.87, 0.88], anim: ANIM.cetaceo, animParams: [4.5, 4, 0.06, 0] })), n: 7, bancos: 2, tam: [2.1, 2.7], rap: 4.2, prof: [1.5, 30], coleo: 0 },
      { nombre: 'ballena', m: fuente(cetaceo(scene, 'ballena', { alto: 0.22, ancho: 0.95, pect: 0.32, dorsal: 0.03, aleta: 0.18 }), material('ballena', { tipo: TIPO.ballena, colA: [0.08, 0.09, 0.1], colB: [0.75, 0.76, 0.74], anim: ANIM.cetaceo, animParams: [1.1, 3, 0.05, 0] })), n: 1, tam: [12, 14], rap: 1.6, prof: [5, 80], coleo: 0, solitario: true },
      { nombre: 'tortuga', m: fuente(tortuga(scene), material('tortuga', { tipo: TIPO.tortuga, colA: [0.42, 0.3, 0.16], colB: [0.45, 0.4, 0.28], anim: ANIM.aletas, animParams: [1.7, 0, 0.55, 0.42] })), n: 5, tam: [0.9, 1.3], rap: 0.8, prof: [2, 60], coleo: 0, solitario: true },
      { nombre: 'calamar', m: fuente(calamar(scene), material('calamar', { tipo: TIPO.calamar, colA: [0.7, 0.18, 0.12], colB: [0.95, 0.75, 0.68], anim: ANIM.brazos, animParams: [0, 0, 0, 0] })), n: 12, bancos: 3, tam: [0.8, 1.6], rap: 1.4, prof: [150, 450], coleo: 0, chorro: true },
      { nombre: 'rape', m: fuente(rape(scene), material('rape', { tipo: TIPO.rape, colA: [0.12, 0.09, 0.07], colC: [0.35, 0.95, 1.0] })), n: 5, tam: [0.6, 1.0], rap: 0.35, prof: [200, 500], coleo: 0.04, solitario: true, fondo: true },
      // ---- arrecife y aguas someras
      { nombre: 'angel', m: fuente(pez(scene, 'angel', { alto: 0.72, ancho: 0.36, dorsal: 0.34, colaLargo: 0.1, lobulo: 0.13, pectoral: 0.12 }), material('angel', { tipo: TIPO.pez, colA: [0.04, 0.12, 0.55], colB: [0.08, 0.2, 0.62], colC: [1, 0.85, 0.12], params: [7, 0.36, 0, 0], ...nado(6, 5, 0.04) })), n: 16, tam: [0.28, 0.45], rap: 0.9, prof: [2, 45], coleo: 0.16 },
      { nombre: 'mariposa', m: fuente(pez(scene, 'mariposa', { alto: 0.62, ancho: 0.34, dorsal: 0.2, colaLargo: 0.12, lobulo: 0.12 }), material('mariposa', { tipo: TIPO.pez, colA: [1, 0.8, 0.08], colB: [0.98, 0.92, 0.7], colC: [0.03, 0.03, 0.03], params: [5, 0.36, 0, 0], ...nado(8, 6, 0.04) })), n: 20, tam: [0.18, 0.3], rap: 1.0, prof: [2, 35], coleo: 0.2 },
      { nombre: 'leon', m: fuente(pez(scene, 'leon', { alto: 0.36, ancho: 0.5, dorsal: 0.34, pectoral: 0.34, pectoralCaida: 0.75, colaLargo: 0.14, lobulo: 0.14 }), material('leon', { tipo: TIPO.pez, colA: [0.72, 0.16, 0.07], colB: [0.98, 0.9, 0.84], colC: [0.5, 0.12, 0.06], params: [4, 0.37, 0, 0], ...nado(4, 4, 0.03) })), n: 6, tam: [0.3, 0.45], rap: 0.4, prof: [3, 60], coleo: 0.08, solitario: true, fondo: true },
      { nombre: 'barracuda', m: fuente(pez(scene, 'barracuda', { alto: 0.15, ancho: 0.85, punta: 0.36, dorsal: 0.07, lobulo: 0.18, colaLargo: 0.16, pectoral: 0.1 }), material('barracuda', { tipo: TIPO.pez, colA: [0.32, 0.4, 0.46], colB: [0.86, 0.89, 0.91], colC: [0.08, 0.1, 0.13], params: [6, 0.42, 0, 0], ...nado(7, 5, 0.03) }, { metallic: 0.55, roughness: 0.22 })), n: 24, tam: [1.0, 1.5], rap: 2.0, prof: [5, 100], coleo: 0.05 },
      // ---- aguas medias
      { nombre: 'mero', m: fuente(pez(scene, 'mero', { alto: 0.42, ancho: 0.62, dorsal: 0.12, colaLargo: 0.12, lobulo: 0.1, pectoral: 0.18 }), material('mero', { tipo: TIPO.pez, colA: [0.34, 0.27, 0.19], colB: [0.68, 0.6, 0.48], colC: [0.13, 0.09, 0.06], params: [3, 0.37, 0, 0], ...nado(3, 4, 0.04) })), n: 6, tam: [1.2, 2.0], rap: 0.6, prof: [10, 160], coleo: 0.06, solitario: true, fondo: true },
      { nombre: 'pezluna', m: fuente(pez(scene, 'pezluna', { alto: 0.95, ancho: 0.3, dorsal: 0.5, colaLargo: 0.05, lobulo: 0.32, pectoral: 0.08, perfil: (s) => Math.sin(Math.min(1, s * 1.15) * Math.PI) ** 0.6 }), material('pezluna', { tipo: TIPO.pez, colA: [0.42, 0.45, 0.5], colB: [0.78, 0.8, 0.82], colC: [0.3, 0.33, 0.37], params: [3, 0.36, 0, 0], ...nado(1.5, 2, 0.02) })), n: 2, tam: [1.8, 2.6], rap: 0.5, prof: [8, 200], coleo: 0.02, solitario: true },
      { nombre: 'espada', m: fuente(pez(scene, 'espada', { alto: 0.2, ancho: 0.8, punta: 0.32, dorsal: 0.22, dorsalZ: 0.16, lobulo: 0.3, colaLargo: 0.24, pico: 0.55, pectoral: 0.16 }), material('espada', { tipo: TIPO.pez, colA: [0.14, 0.11, 0.24], colB: [0.76, 0.76, 0.82], colC: [0.1, 0.08, 0.15], params: [0, 0.4, 0, 0], ...nado(5, 4, 0.03) }, { metallic: 0.5 })), n: 2, tam: [2.2, 3.0], rap: 2.6, prof: [20, 300], coleo: 0.04, solitario: true },
      { nombre: 'pulpo', m: fuente(calamar(scene), material('pulpo', { tipo: TIPO.calamar, colA: [0.62, 0.24, 0.13], colB: [0.88, 0.58, 0.42], anim: ANIM.brazos, animParams: [0, 0, 0, 0] })), n: 6, tam: [0.6, 1.0], rap: 0.3, prof: [5, 300], coleo: 0, solitario: true, fondo: true, chorro: true },
      // ---- zona de penumbra y abismo
      { nombre: 'linterna', m: fuente(pez(scene, 'linterna', { alto: 0.24, ancho: 0.42, dorsal: 0.06, lobulo: 0.16 }), material('linterna', { tipo: TIPO.pez, colA: [0.05, 0.06, 0.08], colB: [0.3, 0.32, 0.36], colC: [0.2, 1.0, 0.75], params: [0, 0.38, 1, 0], ...nado(10, 6, 0.05) }, { metallic: 0.4 })), n: 42, bancos: 3, tam: [0.12, 0.2], rap: 1.5, prof: [150, 500], coleo: 0.15 },
      { nombre: 'manta', m: fuente(manta(scene, 'manta'), material('manta', { tipo: TIPO.manta, colA: [0.05, 0.06, 0.07], colB: [0.88, 0.88, 0.86], anim: ANIM.manta, animParams: [1.6, 0, 0.28, 0] })), n: 3, tam: [3, 4.6], rap: 1.0, prof: [5, 120], coleo: 0, solitario: true }
    ];
    this.peces = []; this.peces.liderGrupos = [];
    for (const tp of tipos) {
      const bancos = tp.bancos ?? (tp.solitario ? tp.n : Math.max(2, Math.round(tp.n / 14))), lideres = [];
      for (let b = 0; b < bancos; b++) lideres.push({ ang: rnd() * TAU, giro: (rnd() - 0.5) * 0.25, fase: rnd() * TAU, cx: (rnd() - 0.5) * 120, cz: (rnd() - 0.5) * 120, v: tp.rap * 0.8 });
      for (let i = 0; i < tp.n; i++) {
        const inst = this._movil(tp.m);
        const s = tp.tam[0] + rnd() * (tp.tam[1] - tp.tam[0]); inst.scaling.setAll(s); inst.isPickable = false;
        const lider = lideres[i % bancos], disp = tp.solitario ? 0 : 1;
        this.peces.push({ m: inst, lider, tp, dx: (rnd() - 0.5) * 7 * disp, dy: (rnd() - 0.5) * 3.5 * disp, dz: (rnd() - 0.5) * 7 * disp, fase: rnd() * TAU, v: tp.rap * (0.8 + rnd() * 0.4), s, pos: new B.Vector3(), ang: rnd() * TAU, init: false });
      }
      this.peces.liderGrupos.push(...lideres.map((l) => Object.assign(l, { v: tp.solitario ? tp.rap * 0.9 : 2 })));
    }
    this.fuentes = tipos.map((t) => t.m);

    // ---------- medusas ----------
    const med = fuente(medusa(scene, 'medusa'), material('medusa', { tipo: TIPO.medusa, colA: [0.55, 0.75, 1], colC: [0.35, 0.6, 1], anim: ANIM.medusa, animParams: [1.8, 0, 0, 0] }, { alpha: 0.6, roughness: 0.15, metallic: 0 }));
    med.material.transparencyMode = B.Material.MATERIAL_ALPHABLEND;
    med.material.subSurface.isTranslucencyEnabled = true;
    this.medusas = [];
    for (let i = 0; i < 18; i++) {
      const inst = this._movil(med);
      this.medusas.push({ m: inst, ox: (rnd() - 0.5) * 120, oz: (rnd() - 0.5) * 120, oy: rnd(), fase: rnd() * TAU, s: 0.5 + rnd() * 1.5, v: 0.25 + rnd() * 0.3 });
    }
    this.fuentes.push(med);

    // ---------- banco de sardinas (bola de cebo que gira en remolino) ----------
    const sard = fuente(pez(scene, 'sardina', { alto: 0.22, ancho: 0.5, dorsal: 0.06, lobulo: 0.2 }), material('sardina', { tipo: TIPO.pez, colA: [0.1, 0.22, 0.35], colB: [0.85, 0.88, 0.9], colC: [0.5, 0.6, 0.7], params: [0, 0.4, 0, 0], ...nado(14, 8, 0.05) }, { metallic: 0.6, roughness: 0.2 }));
    this.cebo = { c: new B.Vector3(25, -18, 30), ang: 0, peces: [] };
    for (let i = 0; i < 170; i++) {
      const inst = this._movil(sard); inst.scaling.setAll(0.22 + rnd() * 0.08);
      this.cebo.peces.push({ m: inst, r: 2.5 + rnd() * 3.5, h: (rnd() - 0.5) * 5, th: rnd() * TAU, w: (0.55 + rnd() * 0.35) * (rnd() < 0.85 ? 1 : -1), inc: (rnd() - 0.5) * 0.6 });
    }
    this.fuentes.push(sard);

    // ---------- bentos: estrellas de mar, erizos, anémonas y cangrejos sobre el arrecife ----------
    const sitio = () => { for (let t = 0; t < 40; t++) { const x = (rnd() - 0.5) * 560, z = (rnd() - 0.5) * 560; if (seabed.pendienteAt(x, z) < 0.6 && (rnd() < 0.2 || seabed.arrecifeAt(x, z) > 0.3)) return [x, z]; } return [(rnd() - 0.5) * 300, (rnd() - 0.5) * 300]; };
    const bentos = [
      { m: fuente(estrella(scene), material('estrella', { tipo: TIPO.bentos, colA: [0.7, 0.2, 0.08], colB: [0.98, 0.55, 0.2], params: [8, 0, 1, 0] })), n: 170, tam: [0.25, 0.55] },
      { m: fuente(erizo(scene), material('erizo', { tipo: TIPO.bentos, colA: [0.1, 0.04, 0.1], colB: [0.32, 0.1, 0.34], params: [2, 0, 1, 0] })), n: 150, tam: [0.25, 0.45] },
      { m: fuente(anemona(scene), material('anemona', { tipo: TIPO.bentos, colA: [0.55, 0.22, 0.28], colB: [1, 0.55, 0.78], params: [1.6, 1, 1, 0], anim: ANIM.tentaculos, animParams: [1.3, 0, 0.9, 0.3] })), n: 140, tam: [0.6, 1.3] }
    ];
    this.bentos = [];
    for (const bt of bentos) for (let i = 0; i < bt.n; i++) {
      const [x, z] = sitio(), inst = bt.m.createInstance(`${bt.m.name}-${i}`), sc = bt.tam[0] + rnd() * (bt.tam[1] - bt.tam[0]);
      inst.position.set(x, seabed.heightAt(x, z) + 0.02, z); inst.scaling.setAll(sc); inst.rotation.y = rnd() * TAU; inst.isPickable = false;
      inst.freezeWorldMatrix(); this.bentos.push(inst);
    }
    const kc = fuente(cangrejo(scene), material('cangrejo', { tipo: TIPO.bentos, colA: [0.55, 0.12, 0.05], colB: [0.9, 0.4, 0.15], params: [3, 0, 1, 0] }));
    this.cangrejos = [];
    for (let i = 0; i < 60; i++) {
      const [x, z] = sitio(), inst = this._movil(kc); inst.scaling.setAll(0.35 + rnd() * 0.35);
      this.cangrejos.push({ m: inst, x0: x, z0: z, x, z, dir: rnd() * TAU, fase: rnd() * TAU, pausa: rnd() * 3 });
    }
    this.fuentes.push(...bentos.map((b) => b.m), kc);
    this._prepararMoviles();
    this.bentosOn = false; this._bentos(false);
    this.setEnabled(false);
  }

  /**
   * Animal en movimiento: un objeto ligero (posición, giro, escala) en vez de una malla. Cada especie se dibuja con
   * thin instances y sus matrices se vuelcan juntas en cada cuadro: la CPU ya no revisa cientos de mallas sueltas.
   */
  _movil(src) {
    const B = BABYLON; this._moviles ??= new Map();
    let g = this._moviles.get(src); if (!g) this._moviles.set(src, g = { src, items: [] });
    const it = { position: new B.Vector3(), rotation: new B.Vector3(), scaling: new B.Vector3(1, 1, 1), _on: true, isPickable: false,
      setEnabled(b) { this._on = !!b; }, isEnabled() { return this._on; } };
    g.items.push(it); return it;
  }
  _prepararMoviles() {
    for (const g of this._moviles.values()) {
      g.buf = new Float32Array(g.items.length * 16);
      g.src.isVisible = true; g.src.alwaysSelectAsActiveMesh = true; g.src.doNotSyncBoundingInfo = true;
      g.src.thinInstanceSetBuffer('matrix', g.buf, 16, false);
    }
  }
  /** Escribe las matrices de todos los animales y oculta las especies que no tienen ninguno visible. */
  _volcar() {
    const B = BABYLON, q = this._q ??= new B.Quaternion(), M = this._M ??= new B.Matrix(), cero = this._cero ??= B.Vector3.Zero(), qi = this._qi ??= B.Quaternion.Identity();
    for (const g of this._moviles?.values() ?? []) {
      let alguno = false;
      for (let j = 0; j < g.items.length; j++) {
        const it = g.items[j];
        if (it._on) { B.Quaternion.RotationYawPitchRollToRef(it.rotation.y, it.rotation.x, it.rotation.z, q); B.Matrix.ComposeToRef(it.scaling, q, it.position, M); alguno = true; }
        else B.Matrix.ComposeToRef(cero, qi, it.position, M);
        M.copyToArray(g.buf, j * 16);
      }
      if (g.src.isEnabled(false) !== alguno) g.src.setEnabled(alguno);
      if (alguno) g.src.thinInstanceBufferUpdated('matrix');
    }
  }

  /** Fauna del fondo: solo visible cerca del lecho (lo decide main.js según la niebla). */
  _bentos(b) { for (const m of this.bentos) m.setEnabled(b); for (const k of this.cangrejos) k.m.setEnabled(b); this._volcar(); }
  setBentos(b) { b = !!b && this.activo; if (b === this.bentosOn) return; this.bentosOn = b; this._bentos(b); }

  setEnabled(b) {
    this.activo = b;
    for (const p of this.peces) p.m.setEnabled(b);
    for (const m of this.medusas) m.m.setEnabled(b);
    for (const p of this.cebo?.peces ?? []) p.m.setEnabled(b);
    if (!b) this.setBentos(false);
    this._volcar();
  }

  update(dt, cam, sub = null) {
    if (!this.activo) return;
    const B = BABYLON; this.t += dt;
    const R = 70; // los animales se reciclan dentro de una caja de ±R alrededor de la cámara
    const envolver = (v, c) => { let d = v - c; d = ((d + R) % (2 * R) + 2 * R) % (2 * R) - R; return c + d; };
    for (const l of this.peces.liderGrupos) { l.ang += l.giro * dt + Math.sin(this.t * 0.15 + l.fase) * 0.2 * dt; l.cx += Math.cos(l.ang) * l.v * dt; l.cz += Math.sin(l.ang) * l.v * dt; }
    const dCam = -cam.y;
    for (const p of this.peces) {
      // cada especie solo existe en su franja de profundidad real (con margen para verla llegar)
      const enRango = dCam > p.tp.prof[0] - 30 && dCam < p.tp.prof[1] + 30;
      if (p.m.isEnabled() !== enRango) { p.m.setEnabled(enRango); if (enRango) p.init = false; }
      if (!enRango) continue;
      const l = p.lider, y0 = cam.y;
      const fondo = this.seabed.heightAt(p.pos.x, p.pos.z) + 1.2 + p.s * 0.3;
      const objX = l.cx + p.dx + Math.cos(l.ang) * 3, objZ = l.cz + p.dz + Math.sin(l.ang) * 3;
      let objY = y0 + p.dy + Math.sin(this.t * 0.3 + l.fase) * 6 + (p.tp.solitario ? Math.sin(l.fase) * 10 : 0);
      const pmin = -p.tp.prof[1], pmax = -p.tp.prof[0];
      objY = Math.max(pmin, Math.min(pmax, objY)); objY = Math.max(objY, fondo);
      if (p.tp.fondo) objY = fondo + 0.4 + p.s * 0.3 + (p.tp.nombre === 'rape' ? 0 : Math.max(0, Math.sin(this.t * 0.2 + p.fase)) * 1.5); // especies de fondo: pegadas al lecho, a ratos se elevan
      if (!p.init) { p.pos.set(envolver(objX, cam.x), objY, envolver(objZ, cam.z)); p.init = true; }
      const dx = objX - p.pos.x, dz = objZ - p.pos.z, dy = objY - p.pos.y;
      const d = Math.hypot(dx, dz) || 1, dest = Math.atan2(dx, dz);
      let da = dest - p.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
      p.ang += da * Math.min(1, dt * (p.tp.solitario ? 0.6 : 1.6));
      let v = p.v * (0.7 + Math.min(1, d / 6) * 0.9);
      if (p.tp.chorro) v *= 0.3 + Math.max(0, Math.sin(this.t * 2.2 + p.fase)) * 2.2; // propulsión a chorro, a impulsos
      p.pos.x += Math.sin(p.ang) * v * dt; p.pos.z += Math.cos(p.ang) * v * dt; p.pos.y += dy * Math.min(1, dt * 0.8);
      // huida: si el submarino se acerca, el animal se aparta (los grandes, menos)
      if (sub) {
        const ex = p.pos.x - sub.x, ey = p.pos.y - sub.y, ez = p.pos.z - sub.z, d2 = ex * ex + ey * ey + ez * ez, rad = 6 + p.s * 1.5;
        if (d2 < rad * rad && p.s < 6) {
          const dd = Math.sqrt(d2) || 1, f = (1 - dd / rad) * 6 * dt;
          p.pos.x += ex / dd * f; p.pos.y += ey / dd * f; p.pos.z += ez / dd * f;
          let dh = Math.atan2(ex, ez) - p.ang; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); p.ang += dh * Math.min(1, dt * 3);
        }
      }
      p.pos.x = envolver(p.pos.x, cam.x); p.pos.z = envolver(p.pos.z, cam.z);
      if (Math.abs(p.pos.y - cam.y) > R) p.pos.y = objY;
      p.m.position.copyFrom(p.pos);
      p.m.rotation.y = p.ang + Math.sin(this.t * (6 + v * 2) + p.fase) * p.tp.coleo * 0.5;
      p.m.rotation.z = p.tp.nombre === 'manta' ? -da * 0.6 : -da * 0.9 + Math.sin(this.t * 3 + p.fase) * 0.03; // se inclinan hacia dentro al girar
      p.m.rotation.x = -Math.atan2(dy, 8) * 0.5;
    }
    for (const m of this.medusas) {
      const y = envolver(-8 - m.oy * 200 + Math.sin(this.t * m.v + m.fase) * 4, cam.y);
      m.m.position.set(envolver(m.ox + Math.sin(this.t * 0.07 + m.fase) * 6, cam.x), Math.max(this.seabed.heightAt(m.ox, m.oz) + 3, Math.min(-3, y)), envolver(m.oz + Math.cos(this.t * 0.06 + m.fase) * 6, cam.z));
      m.m.scaling.setAll(m.s);
      m.m.rotation.y = this.t * 0.05 + m.fase;
    }
    // bola de sardinas: el centro deriva cerca de la cámara (entre 8 y 45 m) y cada pez gira en su propia órbita
    const cb = this.cebo;
    if (cb) {
      cb.ang += dt * 0.05;
      const objC = new B.Vector3(cam.x + Math.cos(cb.ang) * 30, Math.max(-45, Math.min(-8, cam.y - 2)), cam.z + Math.sin(cb.ang) * 30);
      cb.c.x = envolver(cb.c.x + (objC.x - cb.c.x) * dt * 0.05, cam.x); cb.c.z = envolver(cb.c.z + (objC.z - cb.c.z) * dt * 0.05, cam.z); cb.c.y += (objC.y - cb.c.y) * dt * 0.1;
      const vis = cam.y > -60 && cam.y < -1; // las sardinas forman su bola entre la superficie y ~45 m
      for (const f of cb.peces) {
        if (f.m.isEnabled() !== (vis && this.activo)) f.m.setEnabled(vis && this.activo);
        if (!vis) continue;
        f.th += f.w * dt;
        const c = Math.cos(f.th), sN = Math.sin(f.th), r = f.r * (1 + 0.15 * Math.sin(this.t * 0.7 + f.h));
        f.m.position.set(cb.c.x + c * r, cb.c.y + f.h + sN * r * f.inc, cb.c.z + sN * r);
        f.m.rotation.y = Math.atan2(-sN * f.w, c * f.w); f.m.rotation.x = -f.inc * c * 0.5 * Math.sign(f.w);
      }
    }
    // cangrejos: caminan de lado a ratos, cerca de su madriguera
    if (this.bentosOn) for (const k of this.cangrejos) {
      if (Math.abs(k.x - cam.x) > 90 || Math.abs(k.z - cam.z) > 90) continue;
      k.pausa -= dt;
      if (k.pausa < 0) {
        const vk = 0.35;
        k.x += Math.cos(k.dir) * vk * dt; k.z += Math.sin(k.dir) * vk * dt;
        if (Math.hypot(k.x - k.x0, k.z - k.z0) > 4 || Math.random() < dt * 0.3) { k.dir += Math.PI * (0.5 + Math.random()); k.pausa = 0.5 + Math.random() * 2.5; }
      }
      k.m.position.set(k.x, this.seabed.heightAt(k.x, k.z) + 0.02 + Math.abs(Math.sin(this.t * 14 + k.fase)) * 0.015 * (k.pausa < 0 ? 1 : 0), k.z);
      k.m.rotation.y = -k.dir; // avanzan de lado (su eje x apunta a la dirección de marcha)
    }
    this._volcar();
  }
}
