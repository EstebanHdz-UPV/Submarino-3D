// Estilo "Titan" (inspirado en el sumergible Titan de OceanGate) para las piezas exteriores con casco cilíndrico.
// Casco de fibra de carbono con anillos y tapas de titanio, domo frontal de titanio con ventana de acrílico y
// pernos, carenado blanco con cono de cola, patín de aterrizaje negro, cuatro propulsores eléctricos con hélice
// y focos LED. Todo en metros y en ejes del casco (x derecha, y arriba, z proa). Solo aspecto: la física no cambia.
import { aplicarDetalle, TIPO } from '../render/Realismo.js';
import { aplicarEscaneada } from '../render/Escaneadas.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const TAU = Math.PI * 2;

/** Materiales del estilo Titan. `grupo` separa los del casco (se vuelven translúcidos con la tecla X) del resto. */
const _mats = new Map();
export function materialesTitan(scene, grupo = 'piezas') {
  const k = `${grupo}`; if (_mats.has(k) && !_mats.get(k).blanco.isDisposed?.()) return _mats.get(k);
  const B = BABYLON;
  const pbr = (n, col, met, rough, det, extra = {}) => {
    const m = new B.PBRMaterial(`titan-${grupo}-${n}`, scene);
    m.albedoColor = new B.Color3(...col); m.metallic = met; m.roughness = rough; m.backFaceCulling = false; m.twoSidedLighting = true;
    m.metadata = { titan: true }; Object.assign(m, extra);
    if (det) aplicarDetalle(m, det); return m;
  };
  const M = {
    carbono: pbr('carbono', [0.03, 0.03, 0.035], 0, 0.25, { tipo: TIPO.carbono, params: [0, 0, 1, 1] }),
    blanco: pbr('blanco', [0.78, 0.78, 0.76], 0, 0.32, { tipo: TIPO.gelcoat, colA: [0.74, 0.75, 0.73], params: [0, 0.2, 1, 0] }),
    titanio: pbr('titanio', [0.6, 0.6, 0.62], 1, 0.3, { tipo: TIPO.titanio }),
    negro: pbr('negro', [0.03, 0.03, 0.03], 0, 0.55, { tipo: TIPO.pintura, colA: [0.035, 0.037, 0.04], params: [0, 0.35, 1, 0] }),
    goma: pbr('goma', [0.02, 0.02, 0.02], 0, 0.85),
    helice: pbr('laton-helice', [0.05, 0.05, 0.055], 0.3, 0.35),
    acrilico: pbr('acrilico', [0.02, 0.04, 0.05], 0, 0.02, null, { alpha: 0.42, indexOfRefraction: 1.49, environmentIntensity: 1.6 }),
    led: (() => { const m = new B.StandardMaterial(`titan-${grupo}-led`, scene); m.disableLighting = true; m.emissiveColor = new B.Color3(1, 0.97, 0.88); m.metadata = { titan: true }; return m; })()
  };
  aplicarEscaneada(M.titanio, 'placa', 2, { soloRelieve: true, nivelRelieve: 0.5 });
  aplicarEscaneada(M.negro, 'placa2', 3, { soloRelieve: true, nivelRelieve: 0.35, orm: false });
  aplicarEscaneada(M.goma, 'goma', 3, { soloRelieve: true, nivelRelieve: 0.9, orm: false });
  M.carbono.clearCoat.isEnabled = true; M.carbono.clearCoat.intensity = 0.9; M.carbono.clearCoat.roughness = 0.06;
  M.blanco.clearCoat.isEnabled = true; M.blanco.clearCoat.intensity = 0.5; M.blanco.clearCoat.roughness = 0.12;
  M.acrilico.transparencyMode = B.Material.MATERIAL_ALPHABLEND;
  _mats.set(k, M); return M;
}

/** ¿Se usa el estilo Titan con este casco? (casco cilíndrico) */
export const usaTitan = (casco) => casco?.forma === 'cilindro' || casco?.forma === 'esfera';

/** Tipos de pieza que se colocan en un lugar fijo del casco (como en el Titan real), no en su punto de montaje. */
export const FIJAS = new Set(['cabina', 'propulsion', 'aletas', 'focos']);

function geo(casco) { const r = casco.radioM, L = casco.largoM; if (casco.marco) return { r, L, h: L / 2, zF: casco.marco.zF, zT: casco.marco.zT }; return { r, L, h: L / 2, zF: L / 2 * 0.84, zT: -L / 2 * 0.8 }; }

// ------------------------------------------------------------------ utilidades
function cilZ(scene, n, rad, z0, z1, mat, padre, opts = {}) {
  const m = BABYLON.MeshBuilder.CreateCylinder(n, { diameter: 2 * rad, diameterTop: opts.r1 != null ? 2 * opts.r1 : undefined, height: Math.abs(z1 - z0), tessellation: opts.tess ?? 48, arc: opts.arc, cap: opts.cap, sideOrientation: opts.lados }, scene);
  m.rotation.x = Math.PI / 2; m.position.set(opts.x ?? 0, opts.y ?? 0, (z0 + z1) / 2);
  if (opts.giroZ) m.rotation.z = opts.giroZ;
  m.material = mat; m.parent = padre; return m;
}
function barra(scene, a, b, rad, mat, padre, n = 'barra') {
  const d = b.subtract(a), L = d.length();
  const m = BABYLON.MeshBuilder.CreateCylinder(n, { diameter: 2 * rad, height: L, tessellation: 10 }, scene);
  m.position = a.add(b).scale(0.5); m.rotationQuaternion = BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Axis.Y, d.normalize(), new BABYLON.Quaternion());
  m.material = mat; m.parent = padre; return m;
}
function caja(scene, n, w, h, d, pos, mat, padre) { const m = BABYLON.MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, scene); m.position = pos; m.material = mat; m.parent = padre; return m; }
function lathe(scene, n, perfil, mat, padre, tess = 48) { // perfil: [[radio, z], ...] → superficie de revolución alrededor de z
  const forma = perfil.map(([r, z]) => V(r, z, 0));
  const m = BABYLON.MeshBuilder.CreateLathe(n, { shape: forma, tessellation: tess, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  m.rotation.x = Math.PI / 2; m.material = mat; m.parent = padre; return m; // el eje y del torno pasa a ser +z
}
/** Cascarón cilíndrico (eje z) entre los ángulos a0 y a1 (rad, 0 = +x, π/2 = +y). */
function cascaron(scene, n, rad, a0, a1, z0, z1, mat, padre, pasos = 72) {
  const arco = (z) => Array.from({ length: pasos + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / pasos; return V(Math.cos(a) * rad, Math.sin(a) * rad, z); });
  const m = BABYLON.MeshBuilder.CreateRibbon(n, { pathArray: [arco(z0), arco(z1)], sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  m.material = mat; m.parent = padre; return m;
}
function pernos(scene, n, radio, z, cuenta, rad, mat, padre, dir = 1) {
  const base = BABYLON.MeshBuilder.CreateCylinder(`${n}-base`, { diameter: 2 * rad, height: rad * 1.2, tessellation: 6 }, scene);
  base.rotation.x = Math.PI / 2; base.bakeCurrentTransformIntoVertices(); base.material = mat; base.parent = padre;
  base.position.set(radio, 0, z + dir * rad * 0.6);
  const out = [base];
  for (let i = 1; i < cuenta; i++) { const a = (i / cuenta) * TAU; const p = base.createInstance(`${n}-${i}`); p.parent = padre; p.position.set(Math.cos(a) * radio, Math.sin(a) * radio, z + dir * rad * 0.6); out.push(p); }
  return out;
}
function rotulo(scene, texto, ancho, alto, mat0) {
  const B = BABYLON, tx = new B.DynamicTexture(`rotulo-${texto}`, { width: 1024, height: 256 }, scene, true), c = tx.getContext();
  c.clearRect(0, 0, 1024, 256); c.fillStyle = '#101214'; c.font = 'bold 200px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(texto, 512, 136); tx.hasAlpha = true; tx.update();
  const m = new B.PBRMaterial(`rotulo-mat-${texto}`, scene); m.albedoTexture = tx; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = B.Material.MATERIAL_ALPHATEST; m.alphaCutOff = 0.4;
  m.metallic = 0; m.roughness = 0.4; m.zOffset = -2; m.backFaceCulling = true; m.metadata = { titan: true, rotulo: true }; void mat0;
  const p = B.MeshBuilder.CreatePlane(`rotulo-${texto}`, { width: ancho, height: alto }, scene); p.material = m; return p;
}

// Cada casco cilíndrico tiene su propio aspecto, inspirado en sumergibles reales.
const ESTILOS_CASCO = {
  'casco-titan': { carenado: [0.78, 0.78, 0.76] },                 // NAUTILUS: carbono y titanio, carenado blanco
  'casco-cilindro-corto': { carenado: [0.93, 0.66, 0.06] },        // tipo DeepWorker: aluminio, carenado amarillo
  'casco-cilindro-largo': { carenado: [0.86, 0.33, 0.08] },        // tipo Nautile: acero, carenado naranja
  'casco-cilindro-largo-v6': { carenado: [0.88, 0.9, 0.92] },     // tipo Shinkai: aluminio 7075, blanco azulado
  // esferas de presión dentro de un carenado de espuma sintáctica, como los sumergibles de gran profundidad reales
  'casco-esfera': { carenado: [0.92, 0.92, 0.9], vela: [0.78, 0.1, 0.07] },        // tipo Alvin: blanco con vela roja
  'casco-esfera-gruesa': { carenado: [0.5, 0.54, 0.58], vela: [0.9, 0.62, 0.08] }, // tipo Trieste: acero gris
  'casco-esfera-v7': { carenado: [0.9, 0.92, 0.95], vela: [0.08, 0.24, 0.6] },     // tipo Limiting Factor: blanco y azul
  'casco-esfera-gruesa-v8': { carenado: [0.95, 0.95, 0.92], vela: [0.95, 0.72, 0.08] } // tipo Shinkai 6500: blanco y amarillo
};
/** Marco del vehículo con casco esférico: la esfera va al frente y el carenado se alarga hacia la popa. */
const marcoEsfera = (r) => ({ zF: 0.4 * r, zT: -1.4 * r });
const _carenados = new Map();
function matCarenado(scene, col) {
  const k = `${scene.uid}|${col}`; if (_carenados.has(k) && !_carenados.get(k).isDisposed?.()) return _carenados.get(k);
  const m = new BABYLON.PBRMaterial(`carenado-${col.join('-')}`, scene);
  m.albedoColor = new BABYLON.Color3(...col); m.metallic = 0; m.roughness = 0.32; m.backFaceCulling = false; m.twoSidedLighting = true; m.metadata = { titan: true };
  m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.5; m.clearCoat.roughness = 0.12;
  aplicarDetalle(m, { tipo: TIPO.gelcoat, colA: col.map((v) => v * 0.95), params: [0, 0.2, 1, 0] });
  _carenados.set(k, m); return m;
}

// ------------------------------------------------------------------ piezas
const PIEZAS = {
  /** Casco: cilindro de carbono, anillos y tapa trasera de titanio, carenado blanco, cono de cola y patín. */
  casco(scene, padre, casco, material) {
    const M = materialesTitan(scene, 'casco'), P = materialesTitan(scene, 'piezas'), { r, L, h, zF, zT } = geo(casco);
    const carbono = material === 'compuesto-carbono';
    const estilo = ESTILOS_CASCO[casco.id] ?? ESTILOS_CASCO['casco-titan'];
    const pared = carbono ? M.carbono : /titanio|aluminio/.test(material ?? '') ? M.titanio : M.negro; // el material elegido se ve en el casco
    const carenado = matCarenado(scene, estilo.carenado);
    const out = [];
    const add = (m) => { if (m) out.push(m); return m; };
    // cilindro de presión (fibra de carbono) y anillos de interfaz de titanio
    // sin tapas: desde la cabina se ve el mar por la ventana del domo
    add(cilZ(scene, 'titan-cilindro', r, zT, zF, pared, padre, { tess: 64, cap: BABYLON.Mesh.NO_CAP }));
    // mamparo delantero de titanio con mirilla de acrílico: el casco SIEMPRE queda cerrado, haya o no domo delante
    add(lathe(scene, 'titan-mamparo-proa', [[r * 0.48, zF + r * 0.02], [r * 1.0, zF + r * 0.02]], M.titanio, padre, 64));
    add(cilZ(scene, 'titan-mirilla-proa', r * 0.48, zF - r * 0.01, zF + r * 0.025, M.acrilico, padre, { tess: 48 }));
    for (const z of [zF, zT]) add(lathe(scene, 'titan-anillo', [[r * 0.96, z - r * 0.07], [r * 1.06, z - r * 0.07], [r * 1.06, z + r * 0.07], [r * 0.96, z + r * 0.07], [r * 0.96, z - r * 0.07]], M.titanio, padre, 64));
    pernos(scene, 'perno-anillo-del', r * 1.0, zF + r * 0.07, 17, r * 0.03, M.titanio, padre).forEach(add);
    // tapa trasera de titanio (hemisferio)
    add(lathe(scene, 'titan-tapa-trasera', Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI / 2; return [r * 1.0 * Math.cos(a) + 1e-3, zT - r * 0.07 - r * 0.92 * Math.sin(a)]; }), M.titanio, padre));
    // carenado superior blanco (cubre ~250° del cilindro) con cubierta plana arriba
    const rc = r * 1.14, arco = 0.7;
    add(cascaron(scene, 'titan-carenado', rc, Math.PI / 2 - arco * Math.PI, Math.PI / 2 + arco * Math.PI, zT - r * 0.1, zF - r * 0.02, carenado, padre));
    add(caja(scene, 'titan-cubierta', r * 1.1, r * 0.06, (zF - zT) * 0.92, V(0, rc * 0.985, (zF + zT) / 2 - r * 0.05), carenado, padre));
    // bordes inferiores del carenado (listón negro de goma)
    for (const s of [-1, 1]) { const a = Math.PI / 2 + s * arco * Math.PI; add(cilZ(scene, 'titan-liston', r * 0.035, zT - r * 0.1, zF - r * 0.02, P.goma, padre, { x: Math.cos(a) * rc, y: Math.sin(a) * rc, tess: 8 })); }
    // cono de cola blanco (cubre la tapa trasera; los propulsores van alrededor)
    add(lathe(scene, 'titan-cola', [[rc, zT - r * 0.1], [rc * 0.98, zT - r * 0.45], [rc * 0.86, zT - r * 0.85], [rc * 0.64, zT - r * 1.18], [rc * 0.42, zT - r * 1.36], [1e-3, zT - r * 1.42]], carenado, padre, 56));
    // frente del carenado: aro blanco alrededor del anillo delantero
    add(lathe(scene, 'titan-aro-frontal', [[rc, zF - r * 0.02], [rc * 0.99, zF + r * 0.08], [r * 1.07, zF + r * 0.12]], carenado, padre, 64));
    // patín de aterrizaje: dos largueros, montantes y travesaños (negro)
    const yS = -r * 1.32, xS = r * 0.92, zs0 = zT - r * 0.9, zs1 = zF + r * 0.35;
    for (const s of [-1, 1]) {
      add(barra(scene, V(s * xS, yS, zs0), V(s * xS, yS, zs1), r * 0.055, M.negro, padre, 'titan-larguero'));
      add(barra(scene, V(s * xS, yS, zs1), V(s * xS * 0.9, yS + r * 0.25, zs1 + r * 0.25), r * 0.055, M.negro, padre, 'titan-punta-patin'));
      for (const z of [zT + r * 0.2, (zT + zF) / 2, zF - r * 0.2]) {
        add(barra(scene, V(s * xS, yS, z), V(s * r * 0.55, -r * 0.84, z), r * 0.045, M.negro, padre, 'titan-montante'));
        add(barra(scene, V(s * xS, yS + r * 0.02, z), V(s * r * 0.98, -r * 0.3, z), r * 0.035, M.negro, padre, 'titan-tirante'));
      }
      add(caja(scene, 'titan-zapata', r * 0.16, r * 0.05, (zs1 - zs0) * 0.96, V(s * xS, yS - r * 0.07, (zs0 + zs1) / 2), P.goma, padre));
      // pesos de suelta (placas de acero a los lados)
      for (let i = 0; i < 3; i++) add(caja(scene, 'titan-peso', r * 0.08, r * 0.3, r * 0.28, V(s * (xS + r * 0.12), yS + r * 0.22, (zT + zF) / 2 + (i - 1) * r * 0.36), M.titanio, padre));
    }
    for (const z of [zT + r * 0.2, zF - r * 0.2]) add(barra(scene, V(-xS, yS, z), V(xS, yS, z), r * 0.045, M.negro, padre, 'titan-travesano'));
    // cáncamos de izado y baliza en la cubierta
    for (const z of [zF - r * 0.6, zT + r * 0.6]) { const t = BABYLON.MeshBuilder.CreateTorus('titan-cancamo', { diameter: r * 0.16, thickness: r * 0.035, tessellation: 20 }, scene); t.rotation.z = Math.PI / 2; t.position.set(0, rc * 1.03 + r * 0.06, z); t.material = M.titanio; t.parent = padre; add(t); }
    add(barra(scene, V(r * 0.3, rc, zT + r * 0.2), V(r * 0.3, rc + r * 0.55, zT + r * 0.2), r * 0.02, P.negro, padre, 'titan-antena'));
    // nombre en ambos costados
    for (const s of [-1, 1]) {
      const piv = new BABYLON.TransformNode('titan-rotulo-pivote', scene); piv.parent = padre; piv.rotation.z = s * 0.45;
      const p = rotulo(scene, 'NAUTILUS', L * 0.5, L * 0.1); p.parent = piv;
      p.position.set(s * (rc + 0.006), 0, (zF + zT) / 2 + r * 0.1); p.rotation.y = -s * Math.PI / 2;
      add(p);
    }
    return out;
  },

  /** Domo delantero de titanio con ventana de acrílico y aro de pernos (la "escotilla" del Titan). */
  cabina(scene, padre, casco) {
    const M = materialesTitan(scene, 'piezas'), { r, zF } = geo(casco), out = [];
    const z0 = zF + r * 0.07, rv = r * 0.33;
    const perfil = Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI / 2; return [Math.max(r * 1.02 * Math.cos(a), rv * 1.02), z0 + r * 0.9 * Math.sin(a)]; }).filter(([rad]) => rad >= rv);
    out.push(lathe(scene, 'titan-domo', perfil, M.titanio, padre, 64));
    const zv = z0 + r * 0.9 * Math.sin(Math.acos(rv / (r * 1.02)));
    out.push(cilZ(scene, 'titan-ventana', rv, zv - r * 0.05, zv + r * 0.02, M.acrilico, padre, { tess: 48 }));
    const aro = BABYLON.MeshBuilder.CreateTorus('titan-aro-ventana', { diameter: rv * 2.1, thickness: r * 0.06, tessellation: 48 }, scene);
    aro.rotation.x = Math.PI / 2; aro.position.z = zv + r * 0.01; aro.material = M.titanio; aro.parent = padre; out.push(aro);
    out.push(...pernos(scene, 'perno-ventana', rv * 1.2, zv, 12, r * 0.022, M.titanio, padre));
    // brida del domo con los 17 pernos que lo cierran
    out.push(lathe(scene, 'titan-brida', [[r * 0.95, z0 - r * 0.02], [r * 1.07, z0 - r * 0.02], [r * 1.07, z0 + r * 0.06], [r * 0.95, z0 + r * 0.06]], M.titanio, padre, 64));
    out.push(...pernos(scene, 'perno-domo', r * 1.0, z0 + r * 0.06, 17, r * 0.028, M.titanio, padre));
    return out;
  },

  /** Cuatro propulsores eléctricos alrededor del cono de cola (hélices de 3 palas que giran con el empuje). */
  propulsion(scene, padre, casco) {
    const M = materialesTitan(scene, 'piezas'), { r, zT } = geo(casco), out = [];
    const rT = r * 0.2, zP = zT - r * 1.15;
    const posiciones = [[-0.78, 0.55], [0.78, 0.55], [-0.78, -0.45], [0.78, -0.45]];
    posiciones.forEach(([sx, sy], i) => {
      const x = sx * r, y = sy * r;
      out.push(cilZ(scene, 'titan-motor', rT * 0.45, zP - r * 0.05, zP + r * 0.38, M.negro, padre, { x, y, tess: 24 }));
      out.push(lathe(scene, 'titan-ojiva', [[rT * 0.45, zP + r * 0.38], [rT * 0.3, zP + r * 0.48], [1e-3, zP + r * 0.52]], M.negro, padre, 24));
      out[out.length - 1].position.set(x, y, 0);
      // tobera
      const tob = lathe(scene, 'titan-tobera', [[rT * 1.0, zP - r * 0.14], [rT * 1.08, zP - r * 0.04], [rT * 1.06, zP + r * 0.08], [rT * 0.96, zP + r * 0.12], [rT * 0.92, zP - r * 0.12]], M.negro, padre, 32);
      tob.position.set(x, y, 0); out.push(tob);
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + Math.PI / 6; out.push(barra(scene, V(x + Math.cos(a) * rT * 0.4, y + Math.sin(a) * rT * 0.4, zP + r * 0.02), V(x + Math.cos(a) * rT * 0.95, y + Math.sin(a) * rT * 0.95, zP + r * 0.02), r * 0.012, M.negro, padre, 'titan-estator')); }
      // hélice (malla con su origen en el centro del buje: VidaSubmarino la hace girar en z)
      const palas = [];
      for (let k = 0; k < 3; k++) {
        const p = BABYLON.MeshBuilder.CreateBox('pala', { width: rT * 0.82, height: rT * 0.05, depth: rT * 0.32 }, scene);
        p.position.x = rT * 0.47; p.rotation.x = 0.55; p.bakeCurrentTransformIntoVertices();
        p.rotation.z = k * TAU / 3; p.bakeCurrentTransformIntoVertices(); palas.push(p);
      }
      const buje = BABYLON.MeshBuilder.CreateSphere('buje', { diameter: rT * 0.36, segments: 10 }, scene); palas.push(buje);
      const helice = BABYLON.Mesh.MergeMeshes(palas, true, true); helice.name = `titan-helice-${i}`;
      helice.material = M.helice; helice.parent = padre; helice.position.set(x, y, zP - r * 0.04); out.push(helice);
      // soporte al cono de cola
      out.push(barra(scene, V(x * 0.55, y * 0.55, zP + r * 0.25), V(x, y, zP + r * 0.2), r * 0.04, M.negro, padre, 'titan-soporte-motor'));
    });
    return out;
  },

  /** Estabilizadores discretos sobre el cono de cola. */
  aletas(scene, padre, casco) {
    const M = materialesTitan(scene, 'piezas'), { r, zT } = geo(casco), out = [];
    for (const s of [-1, 1]) {
      const a = BABYLON.MeshBuilder.CreateBox('titan-estabilizador', { width: r * 0.42, height: r * 0.04, depth: r * 0.5 }, scene);
      a.position.set(s * r * 1.1, 0, zT - r * 0.55); a.rotation.z = s * -0.05; a.material = M.blanco; a.parent = padre; out.push(a);
    }
    const d = BABYLON.MeshBuilder.CreateBox('titan-deriva', { width: r * 0.04, height: r * 0.34, depth: r * 0.5 }, scene);
    d.position.set(0, r * 1.25, zT - r * 0.6); d.material = M.blanco; d.parent = padre; out.push(d);
    return out;
  },

  /** Lastre variable: carenado blanco bajo sobre la cubierta. */
  lastre(scene, padre, casco, dims) {
    const M = materialesTitan(scene, 'piezas');
    const m = BABYLON.MeshBuilder.CreateCapsule('titan-lastre', { radius: dims.ancho * 0.32, height: dims.largo, orientation: BABYLON.Axis.Z, tessellation: 32, capSubdivisions: 8 }, scene);
    m.scaling.y = 0.5; m.position.y = dims.ancho * 0.32 * 0.5; m.material = M.blanco; m.parent = padre; return [m]; // apoyado sobre el carenado (no entra en la cabina)
  },
  /** Torre → módulo superior con baliza, antena y aro de izado. */
  torre(scene, padre, casco, dims) {
    const M = materialesTitan(scene, 'piezas'), out = [];
    const b = BABYLON.MeshBuilder.CreateCapsule('titan-modulo', { radius: dims.ancho * 0.35, height: dims.largo * 0.8, orientation: BABYLON.Axis.Z, tessellation: 24 }, scene);
    b.scaling.y = 0.45; b.position.y = dims.ancho * 0.35 * 0.45 + casco.radioM * 0.05; b.material = M.blanco; b.parent = padre; out.push(b);
    out.push(barra(scene, V(0, dims.ancho * 0.2, -dims.largo * 0.2), V(0, dims.alto * 0.75, -dims.largo * 0.2), dims.ancho * 0.03, M.negro, padre, 'titan-mastil'));
    return out;
  },
  /** Focos: dos barras de LED sobre el patín, a ambos lados del domo (con soporte), y una cámara al centro. */
  focos(scene, padre, casco) {
    const M = materialesTitan(scene, 'piezas'), { r, zF } = geo(casco), out = [];
    const z = zF + r * 0.45, y = -r * 0.62;
    for (const s of [-1, 1]) {
      const x = s * r * 0.82;
      out.push(caja(scene, 'titan-barra-led', r * 0.42, r * 0.17, r * 0.16, V(x, y, z), M.negro, padre));
      for (let i = -1; i <= 1; i++) out.push(cilZ(scene, 'titan-led', r * 0.05, z + r * 0.08, z + r * 0.09, M.led, padre, { x: x + i * r * 0.13, y, tess: 20 }));
      out.push(barra(scene, V(x, y - r * 0.08, z - r * 0.05), V(s * r * 0.92, -r * 1.32, zF + r * 0.3), r * 0.03, M.negro, padre, 'titan-soporte-led'));
    }
    out.push(cilZ(scene, 'titan-camara', r * 0.09, z - r * 0.1, z + r * 0.12, M.negro, padre, { y: y - r * 0.12, tess: 20 }));
    out.push(cilZ(scene, 'titan-lente', r * 0.06, z + r * 0.12, z + r * 0.13, M.acrilico, padre, { y: y - r * 0.12, tess: 20 }));
    padre.metadata = { ...(padre.metadata || {}), origenLuz: V(0, y, z + r * 0.12) };
    return out;
  },
  sonar(scene, padre, casco, dims) {
    const M = materialesTitan(scene, 'piezas');
    return [cilZ(scene, 'titan-sonar', dims.ancho * 0.3, -dims.largo * 0.4, dims.largo * 0.4, M.negro, padre, { tess: 24 }),
      cilZ(scene, 'titan-sonar-cara', dims.ancho * 0.26, dims.largo * 0.4, dims.largo * 0.43, M.goma, padre, { tess: 24 })];
  },
  flotabilidad(scene, padre, casco, dims) {
    const M = materialesTitan(scene, 'piezas');
    const m = BABYLON.MeshBuilder.CreateCapsule('titan-espuma', { radius: dims.ancho * 0.4, height: dims.largo, orientation: BABYLON.Axis.Z, tessellation: 24 }, scene);
    m.scaling.y = 0.45; m.position.y = dims.ancho * 0.4 * 0.45 + casco.radioM * 0.05; m.material = M.blanco; m.parent = padre; return [m];
  }
};

// ------------------------------------------------------------------ casco esférico (Alvin, Limiting Factor, Shinkai…)
const PIEZAS_ESFERA = {
  /** Esfera de presión con brida ecuatorial, tres mirillas y escotilla; carenado de espuma sintáctica, cola, vela y patín. */
  casco(scene, padre, casco, material) {
    const B = BABYLON, M = materialesTitan(scene, 'casco'), P = materialesTitan(scene, 'piezas'), r = casco.radioM, { zF, zT } = marcoEsfera(r);
    const est = ESTILOS_CASCO[casco.id] ?? ESTILOS_CASCO['casco-esfera'], carenado = matCarenado(scene, est.carenado);
    const pared = material === 'compuesto-carbono' ? M.carbono : /acero/.test(material ?? '') ? M.negro : M.titanio;
    const out = [], add = (m) => { if (m) out.push(m); return m; };
    // esfera de presión y brida del ecuador (dos hemisferios atornillados)
    const esf = B.MeshBuilder.CreateSphere('esfera-presion', { diameter: 2 * r, segments: 48 }, scene); esf.material = pared; esf.parent = padre; add(esf);
    const brida = B.MeshBuilder.CreateTorus('esfera-brida', { diameter: 2 * r * 1.005, thickness: r * 0.07, tessellation: 64 }, scene); brida.material = M.titanio; brida.parent = padre; add(brida);
    // tres mirillas de acrílico con aro de titanio (centro y laterales, inclinadas hacia abajo, como en el Alvin)
    for (const [dx, dy] of [[0, -0.22], [-0.5, -0.3], [0.5, -0.3]]) {
      const dir = new B.Vector3(dx, dy, 1).normalize(), piv = new B.TransformNode('mirilla', scene); piv.parent = padre;
      piv.position = dir.scale(r); piv.lookAt(dir.scale(r * 2));
      const cr = B.MeshBuilder.CreateCylinder('mirilla-acrilico', { diameter: r * (dx ? 0.2 : 0.26), height: r * 0.05, tessellation: 32 }, scene); cr.rotation.x = Math.PI / 2; cr.material = M.acrilico; cr.parent = piv; add(cr);
      const aro = B.MeshBuilder.CreateTorus('mirilla-aro', { diameter: r * (dx ? 0.24 : 0.31), thickness: r * 0.045, tessellation: 32 }, scene); aro.rotation.x = Math.PI / 2; aro.position.z = r * 0.02; aro.material = M.titanio; aro.parent = piv; add(aro);
    }
    // escotilla superior
    add(barra(scene, V(0, r * 0.9, 0), V(0, r * 1.05, 0), r * 0.27, M.titanio, padre, 'esfera-escotilla'));
    const vol = B.MeshBuilder.CreateTorus('esfera-volante', { diameter: r * 0.3, thickness: r * 0.03, tessellation: 24 }, scene); vol.position.y = r * 1.08; vol.material = M.titanio; vol.parent = padre; add(vol);
    // carenado de espuma sintáctica: cubre la parte trasera y superior, deja libre el frente de la esfera
    const rc = r * 1.18, arco = 0.72;
    add(cascaron(scene, 'esfera-carenado', rc, Math.PI / 2 - arco * Math.PI, Math.PI / 2 + arco * Math.PI, zT - r * 0.1, zF, carenado, padre));
    add(caja(scene, 'esfera-cubierta', r * 1.15, r * 0.06, zF - zT, V(0, rc * 0.985, (zF + zT) / 2), carenado, padre));
    add(lathe(scene, 'esfera-cola', [[rc, zT - r * 0.1], [rc * 0.97, zT - r * 0.5], [rc * 0.8, zT - r * 0.95], [rc * 0.5, zT - r * 1.3], [1e-3, zT - r * 1.42]], carenado, padre, 56));
    for (const s of [-1, 1]) { const a = Math.PI / 2 + s * arco * Math.PI; add(cilZ(scene, 'esfera-liston', r * 0.035, zT - r * 0.1, zF, P.goma, padre, { x: Math.cos(a) * rc, y: Math.sin(a) * rc, tess: 8 })); }
    // vela (aleta superior pintada, típica de estos sumergibles)
    if (est.vela) { const mv = matCarenado(scene, est.vela); add(caja(scene, 'esfera-vela', r * 0.16, r * 0.5, r * 1.1, V(0, rc + r * 0.25, zT * 0.45), mv, padre)); }
    // patín de aterrizaje con pesos de suelta
    const yS = -r * 1.3, xS = r * 0.9, zs0 = zT - r * 0.4, zs1 = r * 0.95;
    for (const s of [-1, 1]) {
      add(barra(scene, V(s * xS, yS, zs0), V(s * xS, yS, zs1), r * 0.055, M.negro, padre, 'esfera-larguero'));
      add(barra(scene, V(s * xS, yS, zs1), V(s * xS * 0.9, yS + r * 0.25, zs1 + r * 0.25), r * 0.055, M.negro, padre, 'esfera-punta-patin'));
      for (const z of [zT + r * 0.1, -r * 0.3, r * 0.5]) add(barra(scene, V(s * xS, yS, z), V(s * r * 0.6, -r * 0.8, z), r * 0.045, M.negro, padre, 'esfera-montante'));
      add(caja(scene, 'esfera-zapata', r * 0.16, r * 0.05, (zs1 - zs0) * 0.96, V(s * xS, yS - r * 0.07, (zs0 + zs1) / 2), P.goma, padre));
      for (let i = 0; i < 2; i++) add(caja(scene, 'esfera-peso', r * 0.08, r * 0.28, r * 0.26, V(s * (xS + r * 0.12), yS + r * 0.2, -r * 0.6 + i * r * 0.34), M.titanio, padre));
      const piv = new B.TransformNode('esfera-rotulo-pivote', scene); piv.parent = padre; piv.rotation.z = s * 0.4;
      const p = rotulo(scene, 'NAUTILUS', r * 1.3, r * 0.26); p.parent = piv; p.position.set(s * (rc + 0.006), 0, (zF + zT) / 2); p.rotation.y = -s * Math.PI / 2; add(p);
    }
    return out;
  },
  /** Cabina en esfera: domo de acrílico de observación al frente, con brida de titanio. */
  cabina(scene, padre, casco) {
    const B = BABYLON, M = materialesTitan(scene, 'piezas'), r = casco.radioM, rv = r * 0.34, out = [];
    out.push(lathe(scene, 'esfera-domo', Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI / 2; return [rv * Math.cos(a) + 1e-3, r * 0.94 + rv * 0.8 * Math.sin(a)]; }), M.acrilico, padre, 48));
    const aro = B.MeshBuilder.CreateTorus('esfera-aro-domo', { diameter: rv * 2.1, thickness: r * 0.06, tessellation: 48 }, scene); aro.rotation.x = Math.PI / 2; aro.position.z = r * 0.94; aro.material = M.titanio; aro.parent = padre; out.push(aro);
    out.push(...pernos(scene, 'perno-domo-esfera', rv * 1.12, r * 0.94, 12, r * 0.022, M.titanio, padre));
    return out;
  }
};

/** Construye la pieza en estilo NAUTILUS (casco cilíndrico o esférico); null = usar el modelo normal. */
export function construirTitan(scene, part, dims, casco, materialId, padre) {
  if (!usaTitan(casco)) return null;
  const esfera = casco.forma === 'esfera';
  const f = (esfera && PIEZAS_ESFERA[part.tipo]) || PIEZAS[part.tipo]; if (!f) return null;
  const c = esfera ? { ...casco, marco: marcoEsfera(casco.radioM) } : casco; // las piezas se montan en el marco del vehículo
  const meshes = f(scene, padre, c, part.tipo === 'casco' ? materialId : dims, dims).filter(Boolean);
  for (const m of meshes) { m.isPickable = true; if (m.getTotalVertices?.() === 0) m.isVisible = false; }
  return meshes;
}
