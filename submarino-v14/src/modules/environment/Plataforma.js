// Plataforma petrolera marina con grúa (solo visual). Patas de celosía que bajan hasta el lecho, dos cubiertas,
// módulo habitable con helipuerto, torre de perforación, antorcha encendida y una grúa giratoria con pluma,
// cable, gancho y eslingas. La grúa se anima desde IntroGrua (botadura del submarino al iniciar el pilotaje).
import { aplicarDetalle, TIPO } from '../render/Realismo.js';
import { aplicarEscaneada, texEscaneada } from '../render/Escaneadas.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);

export class Plataforma {
  /** centro: centro en planta (x, z) de la plataforma; la grúa queda en el borde +X, mirando al punto (0, 0). */
  constructor(sm, centro = { x: -40, z: 6 }) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.scene = scene; this.t = 0;
    this.root = new B.TransformNode('plataforma', scene);
    const cx = centro.x, cz = centro.z;
    this.centro = V(cx, 0, cz);

    // ---------- materiales ----------
    const pbr = (nombre, col, opts) => {
      const m = new B.PBRMaterial(nombre, scene);
      m.albedoColor = new B.Color3(...col); m.metallic = 0; m.roughness = 0.6; m.environmentIntensity = 0.7;
      aplicarDetalle(m, opts); return m;
    };
    this.mat = {
      amarillo: pbr('plat-amarillo', [0.8, 0.58, 0.08], { tipo: TIPO.industrial, colA: [0.82, 0.6, 0.08] }),
      blanco: pbr('plat-blanco', [0.85, 0.85, 0.82], { tipo: TIPO.industrial, colA: [0.82, 0.83, 0.8] }),
      gris: pbr('plat-gris', [0.4, 0.42, 0.44], { tipo: TIPO.industrial, colA: [0.36, 0.38, 0.4] }),
      rojo: pbr('plat-rojo', [0.6, 0.1, 0.06], { tipo: TIPO.industrial, colA: [0.62, 0.12, 0.07] }),
      rejilla: pbr('plat-rejilla', [0.4, 0.4, 0.4], { tipo: TIPO.rejilla, colA: [0.42, 0.43, 0.42] }),
      cable: (() => { const m = new B.PBRMaterial('plat-cable', scene); m.albedoColor = new B.Color3(0.08, 0.08, 0.08); m.metallic = 0.9; m.roughness = 0.35; return m; })(),
      eslinga: (() => { const m = new B.PBRMaterial('plat-eslinga', scene); m.albedoColor = new B.Color3(0.9, 0.42, 0.05); m.metallic = 0; m.roughness = 0.7; return m; })()
    };

    aplicarEscaneada(this.mat.rejilla, 'rejilla', 18, { nivelRelieve: 1.3 }); this.mat.rejilla.albedoColor = new B.Color3(1, 1, 1); // rejilla de acero oxidada escaneada en las cubiertas
    for (const k of ['amarillo', 'blanco', 'gris', 'rojo']) { aplicarEscaneada(this.mat[k], 'pinturaVieja', 2, { nivelRelieve: 1.2, orm: false }); this.mat[k].albedoColor = new B.Color3(1, 1, 1); } // pintura vieja escaneada
    // ---------- ayudantes ----------
    const unidad = {}; // un cilindro unidad por material: las vigas son instancias
    const vigaBase = (mat) => {
      if (!unidad[mat.name]) {
        const c = B.MeshBuilder.CreateCylinder(`viga-${mat.name}`, { height: 1, diameter: 1, tessellation: 12 }, scene);
        c.material = mat; c.isVisible = false; c.isPickable = false; c.parent = this.root; unidad[mat.name] = c;
      }
      return unidad[mat.name];
    };
    /** Viga cilíndrica de a a b (instancia). */
    const viga = (a, b, r, mat = this.mat.amarillo) => {
      const d = b.subtract(a), L = d.length(); if (L < 1e-3) return null;
      const inst = vigaBase(mat).createInstance('viga'); inst.parent = this.root;
      inst.position = a.add(b).scale(0.5); inst.scaling.set(2 * r, L, 2 * r);
      inst.rotationQuaternion = B.Quaternion.FromUnitVectorsToRef(B.Axis.Y, d.normalize(), new B.Quaternion());
      inst.isPickable = false; return inst;
    };
    this._viga = viga;
    const caja = (nombre, w, h, d, pos, mat) => { const m = B.MeshBuilder.CreateBox(nombre, { width: w, height: h, depth: d }, scene); m.position = pos; m.material = mat; m.parent = this.root; m.isPickable = false; return m; };
    const cil = (nombre, diam, h, pos, mat, tess = 32) => { const m = B.MeshBuilder.CreateCylinder(nombre, { diameter: diam, height: h, tessellation: tess }, scene); m.position = pos; m.material = mat; m.parent = this.root; m.isPickable = false; return m; };

    // ---------- estructura (jacket): 4 patas inclinadas con arriostramientos ----------
    const yTop = 22, yFondo = -262, S = 14;   // semiancho en cubierta
    const Sf = 21;                            // semiancho en el fondo (las patas se abren hacia abajo)
    const esquinas = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const pata = (k, y) => { const s = S + (Sf - S) * Math.min(1, Math.max(0, (yTop - y) / (yTop - yFondo))); const [ex, ez] = esquinas[k]; return V(cx + ex * s, y, cz + ez * s); };
    this.colisiones = [];
    for (let k = 0; k < 4; k++) {
      viga(pata(k, yFondo), pata(k, yTop), 1.35);
      for (let y = yFondo + 10; y < yTop; y += 18) { const p = pata(k, y); this.colisiones.push({ x: p.x, y, z: p.z, ax: 2.2, ay: 11, az: 2.2, rot: 0 }); }
    }
    // espuma que el oleaje forma alrededor de cada pata en la línea de flotación
    {
      const N = 256, tx = new B.DynamicTexture('tex-espuma-pata', N, scene, true), c = tx.getContext(), im = c.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const r = Math.hypot(x / N - 0.5, y / N - 0.5) * 2, n = Math.random();
        const a = Math.max(0, 1 - Math.abs(r - 0.5) * 3.2) * (r < 1 ? 1 : 0) * (0.35 + 0.65 * n);
        const k = (y * N + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 245; im.data[k + 3] = a * 230;
      }
      c.putImageData(im, 0, 0); tx.update(); tx.hasAlpha = true;
      const me = new B.StandardMaterial('mat-espuma-pata', scene); me.diffuseTexture = tx; me.opacityTexture = tx; me.emissiveColor = new B.Color3(0.55, 0.6, 0.62); me.specularColor = B.Color3.Black(); me.disableDepthWrite = true; me.backFaceCulling = false;
      this.espumas = [];
      for (let k = 0; k < 4; k++) { const p = pata(k, 0), d = B.MeshBuilder.CreateGround('espuma-pata', { width: 7, height: 7 }, scene); d.position.set(p.x, 0.2, p.z); d.material = me; d.parent = this.root; d.isPickable = false; this.espumas.push(d); }
      this.matEspuma = me;
    }
    const niveles = [16, 4, -12, -40, -80, -125, -175, -225];
    niveles.forEach((y, i) => {
      for (let k = 0; k < 4; k++) {
        const a = pata(k, y), b = pata((k + 1) % 4, y);
        viga(a, b, 0.5);
        if (i < niveles.length - 1) { // aspas en X entre este nivel y el siguiente
          const y2 = niveles[i + 1], a2 = pata(k, y2), b2 = pata((k + 1) % 4, y2);
          viga(a, b2, 0.38); viga(b, a2, 0.38);
        }
      }
      viga(pata(0, y), pata(2, y), 0.35); // diagonal en planta
    });
    // defensas y escalera de embarque en una pata (zona de salpicadura)
    for (let y = -6; y < 18; y += 1.2) { const p = pata(1, y); viga(V(p.x + 1.6, y, p.z - 1.2), V(p.x + 1.6, y, p.z + 1.2), 0.06, this.mat.gris); }
    viga(V(pata(1, -6).x + 1.6, -6, pata(1, -6).z - 1.2), V(pata(1, 18).x + 1.6, 18, pata(1, 18).z - 1.2), 0.1, this.mat.gris);
    viga(V(pata(1, -6).x + 1.6, -6, pata(1, -6).z + 1.2), V(pata(1, 18).x + 1.6, 18, pata(1, 18).z + 1.2), 0.1, this.mat.gris);

    // ---------- cubiertas ----------
    const yD1 = 22, yD2 = 30;
    caja('cubierta-inferior', 2 * S + 8, 1.4, 2 * S + 8, V(cx, yD1, cz), this.mat.rejilla);
    caja('cubierta-superior', 2 * S + 4, 1.2, 2 * S + 4, V(cx, yD2, cz), this.mat.rejilla);
    for (let k = 0; k < 4; k++) { const p = pata(k, yTop); cil(`columna-${k}`, 2.4, yD2 - yD1, V(p.x, (yD1 + yD2) / 2, p.z), this.mat.amarillo); }
    // vigas de borde de las cubiertas
    for (const [y, s] of [[yD1 - 0.9, S + 4], [yD2 - 0.8, S + 2]]) {
      const c = [V(cx - s, y, cz - s), V(cx + s, y, cz - s), V(cx + s, y, cz + s), V(cx - s, y, cz + s)];
      for (let k = 0; k < 4; k++) viga(c[k], c[(k + 1) % 4], 0.45);
    }
    // barandillas de la cubierta superior
    const sR = S + 1.8, yR = yD2 + 0.6;
    const cR = [V(cx - sR, yR, cz - sR), V(cx + sR, yR, cz - sR), V(cx + sR, yR, cz + sR), V(cx - sR, yR, cz + sR)];
    for (let k = 0; k < 4; k++) {
      const a = cR[k], b = cR[(k + 1) % 4], n = Math.round(b.subtract(a).length() / 2.2);
      for (let i = 0; i <= n; i++) { const p = B.Vector3.Lerp(a, b, i / n); viga(p, p.add(V(0, 1.1, 0)), 0.035, this.mat.amarillo); }
      viga(a.add(V(0, 1.1, 0)), b.add(V(0, 1.1, 0)), 0.04, this.mat.amarillo); viga(a.add(V(0, 0.55, 0)), b.add(V(0, 0.55, 0)), 0.03, this.mat.amarillo);
    }
    // contenedores y tuberías sobre la cubierta inferior (asoman por los lados)
    // contenedores de chapa ondulada escaneada, pintados de colores
    const colores = [[0.62, 0.14, 0.08], [0.82, 0.82, 0.8], [0.22, 0.36, 0.5], [0.8, 0.58, 0.1]].map((c, i) => { const m = pbr(`plat-contenedor-${i}`, c, { tipo: TIPO.industrial, colA: c }); aplicarEscaneada(m, 'ondulada', 2, { nivelRelieve: 1.6 }); m.albedoColor = new B.Color3(c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); return m; });
    for (let i = 0; i < 6; i++) caja(`contenedor-${i}`, 6, 2.6, 2.4, V(cx - 8 + (i % 3) * 7, yD1 + 2, cz - 10 + Math.floor(i / 3) * 3), colores[i % 4]);
    for (let i = 0; i < 5; i++) viga(V(cx - S - 2, yD1 + 1.2 + i * 0.7, cz + 8), V(cx + S + 2, yD1 + 1.2 + i * 0.7, cz + 8), 0.25, i % 2 ? this.mat.gris : this.mat.rojo);

    // ---------- módulo habitable con ventanas iluminadas y helipuerto ----------
    const hx = cx - 7, hz = cz + 7, hw = 14, hh = 10, hd = 12;
    const ventanas = new B.DynamicTexture('plat-ventanas', { width: 512, height: 256 }, scene, true), vc = ventanas.getContext();
    vc.fillStyle = '#d8d8d2'; vc.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { const on = ((r * 7 + c * 3) % 5) !== 0; vc.fillStyle = on ? '#ffe2a0' : '#1b2630'; vc.fillRect(14 + c * 41, 30 + r * 78, 26, 34); }
    ventanas.update();
    const matHab = new B.PBRMaterial('plat-habitable', scene);
    matHab.albedoTexture = ventanas; matHab.emissiveTexture = ventanas; matHab.emissiveColor = new B.Color3(0.35, 0.3, 0.2); matHab.metallic = 0; matHab.roughness = 0.55;
    aplicarDetalle(matHab, { tipo: TIPO.generico, params: [0, 0.2, 1, 0] }); matHab.bumpTexture = texEscaneada(scene, 'chapa', 'nor_gl', 4); matHab.bumpTexture.level = 0.8;
    caja('habitable', hw, hh, hd, V(hx, yD2 + 0.6 + hh / 2, hz), matHab);
    // helipuerto en voladizo
    const heli = new B.DynamicTexture('plat-helipuerto', { width: 512, height: 512 }, scene, true), hc = heli.getContext();
    hc.fillStyle = '#2f4f3c'; hc.fillRect(0, 0, 512, 512);
    hc.strokeStyle = '#f2c230'; hc.lineWidth = 26; hc.beginPath(); hc.arc(256, 256, 160, 0, Math.PI * 2); hc.stroke();
    hc.strokeStyle = '#ffffff'; hc.lineWidth = 10; hc.beginPath(); hc.arc(256, 256, 236, 0, Math.PI * 2); hc.stroke();
    hc.fillStyle = '#ffffff'; hc.font = 'bold 230px Arial'; hc.textAlign = 'center'; hc.textBaseline = 'middle'; hc.fillText('H', 256, 268);
    heli.update();
    const matHeli = new B.PBRMaterial('plat-heli', scene); matHeli.albedoTexture = heli; matHeli.metallic = 0; matHeli.roughness = 0.75;
    aplicarDetalle(matHeli, { tipo: TIPO.generico, params: [0, 0.1, 1, 0] }); matHeli.bumpTexture = texEscaneada(scene, 'antideslizante', 'nor_gl', 6); matHeli.bumpTexture.level = 1.1;
    const heliY = yD2 + 0.6 + hh + 1.2;
    const plato = B.MeshBuilder.CreateCylinder('helipuerto', { diameter: 20, height: 0.5, tessellation: 8, faceUV: [new B.Vector4(0, 0, 1, 1), new B.Vector4(0, 0, 0.01, 0.01), new B.Vector4(0, 0, 1, 1)] }, scene);
    plato.position = V(hx - 6, heliY, hz + 4); plato.material = matHeli; plato.parent = this.root; plato.rotation.y = Math.PI / 8;
    for (const [a, b] of [[V(hx - 1, heliY - 0.3, hz - 4), V(hx - 6, heliY - 6, hz)], [V(hx - 12, heliY - 0.3, hz + 8), V(hx - 6, heliY - 8, hz + 2)]]) viga(a, b, 0.3, this.mat.blanco);

    // ---------- torre de perforación (celosía) ----------
    const tx = cx + 4, tz = cz - 4, tB = 4.5, tT = 1.1, tH = 40, y0 = yD2 + 0.6;
    const esq = (k, y) => { const s = tB + (tT - tB) * ((y - y0) / tH); const [ex, ez] = esquinas[k]; return V(tx + ex * s, y, tz + ez * s); };
    for (let k = 0; k < 4; k++) viga(esq(k, y0), esq(k, y0 + tH), 0.22, this.mat.blanco);
    for (let y = y0; y < y0 + tH - 0.1; y += 4) for (let k = 0; k < 4; k++) {
      viga(esq(k, y), esq((k + 1) % 4, y), 0.1, this.mat.blanco);
      viga(esq(k, y), esq((k + 1) % 4, Math.min(y + 4, y0 + tH)), 0.08, this.mat.blanco);
    }
    caja('corona', 3.4, 1.6, 3.4, V(tx, y0 + tH + 0.8, tz), this.mat.rojo);
    caja('base-torre', 11, 3, 11, V(tx, y0 + 1.5, tz), this.mat.gris);
    // baliza roja de obstáculo en lo alto
    const baliza = B.MeshBuilder.CreateSphere('baliza', { diameter: 0.7, segments: 10 }, scene);
    const matBal = new B.StandardMaterial('mat-baliza', scene); matBal.disableLighting = true; matBal.emissiveColor = new B.Color3(1, 0.1, 0.05);
    baliza.material = matBal; baliza.position = V(tx, y0 + tH + 2, tz); baliza.parent = this.root; this.baliza = baliza; this.matBaliza = matBal;

    // ---------- antorcha (flare) ----------
    const fa = V(cx - S - 2, yD2, cz - S - 2), fb = V(cx - S - 22, yD2 + 22, cz - S - 22);
    for (const o of [V(0.8, 0, -0.8), V(-0.8, 0, 0.8), V(0, 1.1, 0)]) viga(fa.add(o), fb.add(o.scale(0.4)), 0.16, this.mat.blanco);
    for (let i = 1; i < 10; i++) { const p = B.Vector3.Lerp(fa, fb, i / 10); viga(p.add(V(0.8, 0, -0.8)), p.add(V(0, 1.1, 0)), 0.06, this.mat.blanco); viga(p.add(V(-0.8, 0, 0.8)), p.add(V(0, 1.1, 0)), 0.06, this.mat.blanco); }
    this._fuego(fb.add(V(0, 1.2, 0)));

    // ---------- grúa ----------
    const ped = V(cx + S + 1, yD2, cz - 4); // pedestal en el borde que mira al mar abierto (+X)
    this.ped = ped;
    cil('pedestal', 2.6, 7, V(ped.x, ped.y + 3.5, ped.z), this.mat.amarillo);
    this.giro = new B.TransformNode('grua-giro', scene); this.giro.parent = this.root; this.giro.position = V(ped.x, ped.y + 7, ped.z);
    const casa = B.MeshBuilder.CreateBox('grua-casa', { width: 4.6, height: 3.2, depth: 6.5 }, scene); casa.parent = this.giro; casa.position = V(0, 1.6, -1.2); casa.material = this.mat.amarillo;
    const cabina = B.MeshBuilder.CreateBox('grua-cabina', { width: 1.8, height: 2.2, depth: 2.2 }, scene); cabina.parent = this.giro; cabina.position = V(2.4, 1.6, 1.4);
    const matCab = new B.PBRMaterial('grua-vidrio', scene); matCab.albedoColor = new B.Color3(0.05, 0.08, 0.1); matCab.metallic = 0.2; matCab.roughness = 0.05; matCab.emissiveColor = new B.Color3(0.15, 0.12, 0.06);
    cabina.material = matCab;
    const marco = B.MeshBuilder.CreateBox('grua-contrapeso', { width: 4.2, height: 2, depth: 2 }, scene); marco.parent = this.giro; marco.position = V(0, 1.2, -5); marco.material = this.mat.gris;
    // A-frame
    for (const s of [-1, 1]) { const a = V(s * 1.8, 3.2, -3.5), b = V(s * 0.4, 8, -2); const vv = viga(a, b, 0.2); vv.parent = this.giro; vv.position = a.add(b).scale(0.5); }
    // pluma de celosía (gira en su pivote)
    this.pivote = new B.TransformNode('grua-pivote', scene); this.pivote.parent = this.giro; this.pivote.position = V(0, 2.4, 2.2);
    this.largoPluma = 32;
    const Lp = this.largoPluma, bw = 1.3;
    const cuerda = (sx, sy, z) => V(sx * bw * (1 - 0.6 * z / Lp), sy * bw * (1 - 0.6 * z / Lp), z);
    const pv = (a, b, r) => { const v = viga(a, b, r); if (v) { v.parent = this.pivote; } return v; };
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sy] of cs) pv(cuerda(sx, sy, 0), cuerda(sx, sy, Lp), 0.13);
    for (let z = 0; z < Lp; z += 2.6) for (let k = 0; k < 4; k++) {
      const [ax, ay] = cs[k], [bx, by] = cs[(k + 1) % 4];
      pv(cuerda(ax, ay, z), cuerda(bx, by, Math.min(Lp, z + 2.6)), 0.06);
      pv(cuerda(ax, ay, z), cuerda(bx, by, z), 0.05);
    }
    const punta = B.MeshBuilder.CreateCylinder('grua-polea', { diameter: 1.4, height: 0.5, tessellation: 24 }, scene);
    punta.rotation.z = Math.PI / 2; punta.parent = this.pivote; punta.position = V(0, 0, Lp + 0.3); punta.material = this.mat.rojo;
    this.punta = new B.TransformNode('grua-punta', scene); this.punta.parent = this.pivote; this.punta.position = V(0, -0.6, Lp + 0.3);
    // cables de izado (del A-frame a la punta) y cable del gancho
    this.tirante = B.MeshBuilder.CreateCylinder('grua-tirante', { diameter: 1, height: 1, tessellation: 6 }, scene); this.tirante.material = this.mat.cable; this.tirante.parent = this.root;
    this.cableGancho = B.MeshBuilder.CreateCylinder('grua-cable', { diameter: 1, height: 1, tessellation: 8 }, scene); this.cableGancho.material = this.mat.cable; this.cableGancho.parent = this.root;
    this.cableGancho2 = this.cableGancho.clone('grua-cable-2'); this.cableGancho2.parent = this.root;
    this.frameTop = new B.TransformNode('grua-aframe-top', scene); this.frameTop.parent = this.giro; this.frameTop.position = V(0, 8, -2);
    // gancho: bloque de poleas + gancho
    this.gancho = new B.TransformNode('grua-gancho', scene); this.gancho.parent = this.root;
    const bloque = B.MeshBuilder.CreateBox('gancho-bloque', { width: 0.9, height: 1.5, depth: 0.7 }, scene); bloque.parent = this.gancho; bloque.material = this.mat.amarillo; bloque.position.y = -0.75;
    const garfio = B.MeshBuilder.CreateTorus('gancho-garfio', { diameter: 0.7, thickness: 0.16, tessellation: 24 }, scene); garfio.parent = this.gancho; garfio.material = this.mat.gris; garfio.rotation.x = Math.PI / 2; garfio.position.y = -1.9;
    // balancín y eslingas (se ajustan al tamaño del submarino)
    this.balancin = B.MeshBuilder.CreateCylinder('balancin', { diameter: 0.28, height: 1, tessellation: 12 }, scene); this.balancin.material = this.mat.amarillo; this.balancin.parent = this.root; this.balancin.rotation.x = Math.PI / 2;
    this.eslingas = [0, 1, 2, 3].map((i) => { const m = B.MeshBuilder.CreateCylinder(`eslinga-${i}`, { diameter: 1, height: 1, tessellation: 6 }, scene); m.material = this.mat.eslinga; m.parent = this.root; return m; });
    this._detalles({ cx, cz, S, yD1, yD2, hx, hz, hh, heliY, plato, tx, tz, y0, pata, viga, caja, cil });
    this.allMeshes = this.root.getChildMeshes(false);
    for (const m of this.allMeshes) m.isPickable = false;

    this.yaw = 0; this.elev = 0.7; this.cable = 20;
    this.setPose(Math.PI / 2, 0.72, 18);
    this.setEnabled(false);
  }

  /** Elementos que hacen creíble una plataforma real: botes salvavidas, radar, manga de viento, helicóptero,
   *  conductores de perforación hasta el fondo, escaleras y focos de cubierta. */
  _detalles({ cx, cz, S, yD1, yD2, hx, hz, hh, heliY, plato, tx, tz, y0, pata, viga, caja, cil }) {
    const B = BABYLON, scene = this.scene, V3 = (x, y, z) => new B.Vector3(x, y, z);
    const pbr = (n, col, rough = 0.5, met = 0) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = new B.Color3(...col); m.roughness = rough; m.metallic = met; m.backFaceCulling = false; return m; };
    const naranja = pbr('plat-bote', [0.95, 0.38, 0.05], 0.45), blancoHeli = pbr('heli-blanco', [0.85, 0.86, 0.88], 0.3, 0.2), rojoHeli = pbr('heli-rojo', [0.7, 0.06, 0.05], 0.35, 0.2);
    const vidrio = pbr('heli-vidrio', [0.05, 0.08, 0.1], 0.05); vidrio.alpha = 0.55;
    const lamparaMat = new B.StandardMaterial('plat-lampara', scene); lamparaMat.disableLighting = true; lamparaMat.emissiveColor = new B.Color3(0.2, 0.18, 0.12); this.matLampara = lamparaMat;
    // 1) botes salvavidas cerrados (tipo TEMPSC, naranjas) colgados de sus pescantes
    for (let i = 0; i < 4; i++) {
      const x = cx - 11 + i * 7.3, z = cz - S - 6.5, y = yD1 - 1.6;
      const b = B.MeshBuilder.CreateCapsule('bote-salvavidas', { radius: 1.45, height: 8.2, orientation: B.Axis.X, tessellation: 20 }, scene);
      b.scaling.set(1, 0.85, 1); b.position.set(x, y, z); b.material = naranja; b.parent = this.root;
      const toldo = B.MeshBuilder.CreateBox('bote-escotilla', { width: 1.6, height: 0.5, depth: 1.2 }, scene); toldo.position.set(x + 1.5, y + 1.3, z); toldo.material = this.mat.blanco; toldo.parent = this.root;
      for (const dx of [-3, 3]) { const p = []; for (let k = 0; k <= 6; k++) { const t = k / 6; p.push(V3(x + dx, yD1 + 0.6 + t * 2.4 - t * t * 1.5, z + 4.5 - t * 4.4)); } const d = B.MeshBuilder.CreateTube('pescante-bote', { path: p, radius: 0.18, tessellation: 6 }, scene); d.material = this.mat.amarillo; d.parent = this.root; viga(V3(x + dx, y + 1.2, z), p[6], 0.03, this.mat.gris); }
    }
    // 2) mástil de comunicaciones con radar giratorio y antenas sobre el módulo habitable
    const mx = hx + 5, my = yD2 + 0.6 + hh, mz = hz - 4;
    for (const [ax, az] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) viga(V3(mx + ax, my, mz + az), V3(mx + ax * 0.3, my + 9, mz + az * 0.3), 0.07, this.mat.blanco);
    for (let k = 1; k < 9; k += 1.5) viga(V3(mx - 0.5, my + k, mz - 0.5), V3(mx + 0.5, my + k, mz + 0.5), 0.04, this.mat.blanco);
    this.radar = new B.TransformNode('radar', scene); this.radar.parent = this.root; this.radar.position.set(mx, my + 9.3, mz);
    const barra = B.MeshBuilder.CreateBox('radar-antena', { width: 4.2, height: 0.35, depth: 0.25 }, scene); barra.parent = this.radar; barra.material = this.mat.gris;
    cil('radar-base', 0.6, 0.6, V3(mx, my + 9.0, mz), this.mat.gris, 16);
    for (const [ax, h] of [[-1.5, 4], [1.5, 3], [0, 5.5]]) viga(V3(mx + ax, my, mz + 2), V3(mx + ax, my + h, mz + 2), 0.05, this.mat.gris);
    // 3) manga de viento en el borde del helipuerto (se orienta y se hincha con el viento)
    const pm = V3(plato.position.x + 9, heliY, plato.position.z - 3);
    viga(pm, pm.add(V3(0, 4, 0)), 0.06, this.mat.gris);
    this.manga = new B.TransformNode('manga-viento', scene); this.manga.parent = this.root; this.manga.position = pm.add(V3(0, 4, 0));
    const franjas = [naranja, this.mat.blanco, naranja, this.mat.blanco];
    franjas.forEach((m, i) => { const c = B.MeshBuilder.CreateCylinder('manga-tramo', { diameterTop: 0.62 - i * 0.1, diameterBottom: 0.72 - i * 0.1, height: 0.55, tessellation: 12, cap: B.Mesh.NO_CAP }, scene); c.rotation.z = Math.PI / 2; c.position.x = 0.3 + i * 0.55; c.material = m; c.parent = this.manga; });
    // 4) helicóptero aparcado en el helipuerto
    const hp = plato.position.add(V3(0, 0.3, 0)), heli = new B.TransformNode('helicoptero', scene); heli.parent = this.root; heli.position = hp; heli.rotation.y = 0.6;
    const fus = B.MeshBuilder.CreateSphere('heli-fuselaje', { diameterX: 2.6, diameterY: 2.4, diameterZ: 6.5, segments: 16 }, scene); fus.position.y = 1.7; fus.material = blancoHeli; fus.parent = heli;
    const franja = B.MeshBuilder.CreateSphere('heli-franja', { diameterX: 2.65, diameterY: 0.7, diameterZ: 6.6, segments: 16 }, scene); franja.position.y = 1.5; franja.material = rojoHeli; franja.parent = heli;
    const cab = B.MeshBuilder.CreateSphere('heli-cabina', { diameterX: 2.2, diameterY: 1.6, diameterZ: 2.6, segments: 12 }, scene); cab.position.set(0, 2.1, 2.2); cab.material = vidrio; cab.parent = heli;
    const cola = B.MeshBuilder.CreateCylinder('heli-cola', { diameterTop: 0.35, diameterBottom: 0.8, height: 6, tessellation: 10 }, scene); cola.rotation.x = -Math.PI / 2 + 0.06; cola.position.set(0, 2.1, -5.5); cola.material = blancoHeli; cola.parent = heli;
    const deriva = B.MeshBuilder.CreateBox('heli-deriva', { width: 0.12, height: 1.6, depth: 1 }, scene); deriva.position.set(0, 2.9, -8.3); deriva.material = rojoHeli; deriva.parent = heli;
    this.rotor = new B.TransformNode('heli-rotor', scene); this.rotor.parent = heli; this.rotor.position.set(0, 3.25, 0);
    for (let k = 0; k < 4; k++) { const pala = B.MeshBuilder.CreateBox('heli-pala', { width: 0.32, height: 0.05, depth: 5.8 }, scene); pala.position.z = 2.9; pala.parent = new B.TransformNode('heli-brazo', scene); pala.parent.parent = this.rotor; pala.parent.rotation.y = k * Math.PI / 2 + 0.3; pala.material = this.mat.gris; }
    cil('heli-mastil', 0.3, 0.6, V3(hp.x, hp.y + 3.0, hp.z), this.mat.gris, 10);
    for (const s of [-1, 1]) { const pt = B.MeshBuilder.CreateCylinder('heli-patin', { diameter: 0.12, height: 4.6, tessellation: 8 }, scene); pt.rotation.x = Math.PI / 2; pt.position.set(s * 1.1, 0.15, 0.3); pt.material = this.mat.gris; pt.parent = heli; }
    // 5) conductores de perforación: tubos desde la torre hasta el lecho
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = tx + Math.cos(a) * 2.6, z = tz + Math.sin(a) * 2.6; viga(V3(x, -258, z), V3(x, y0, z), 0.32, this.mat.gris); }
    for (let y = -6; y > -240; y -= 24) { const t = B.MeshBuilder.CreateTorus('guia-conductores', { diameter: 6.2, thickness: 0.35, tessellation: 24 }, scene); t.position.set(tx, y, tz); t.material = this.mat.amarillo; t.parent = this.root; }
    // 6) escaleras entre cubiertas (dos tramos en zigzag con barandilla)
    const ex = cx - S - 1, ez = cz + S - 6;
    for (const [a, b] of [[V3(ex, yD1 + 0.7, ez), V3(ex, yD1 + 4.2, ez - 6)], [V3(ex, yD1 + 4.2, ez - 7.5), V3(ex, yD2 + 0.6, ez - 1.5)]]) {
      const largo = B.Vector3.Distance(a, b), esc = B.MeshBuilder.CreateBox('escalera', { width: 1.2, height: 0.15, depth: largo }, scene);
      esc.position = a.add(b).scale(0.5); esc.lookAt(b); esc.material = this.mat.rejilla; esc.parent = this.root;
      viga(a.add(V3(0.6, 1, 0)), b.add(V3(0.6, 1, 0)), 0.04, this.mat.amarillo); viga(a.add(V3(-0.6, 1, 0)), b.add(V3(-0.6, 1, 0)), 0.04, this.mat.amarillo);
    }
    caja('descansillo', 2, 0.2, 2.6, V3(ex, yD1 + 4.1, ez - 6.8), this.mat.rejilla);
    // 7) focos de cubierta (postes con lámpara) y un foco real que se enciende con mal tiempo
    this.lamparas = [];
    for (const [x, z] of [[cx - S, cz - S], [cx + S, cz - S], [cx + S, cz + S], [cx - S, cz + S], [cx, cz - S], [cx - S, cz]]) {
      viga(V3(x, yD2, z), V3(x, yD2 + 7, z), 0.1, this.mat.gris);
      const l = B.MeshBuilder.CreateBox('lampara-cubierta', { width: 0.9, height: 0.5, depth: 0.5 }, scene); l.position.set(x, yD2 + 7.2, z); l.material = lamparaMat; l.parent = this.root; this.lamparas.push(l);
    }
    this.focoCubierta = new B.SpotLight('foco-cubierta', V3(cx, yD2 + 16, cz - S - 4), V3(0.25, -1, 0.55).normalize(), 1.6, 1.5, scene);
    this.focoCubierta.diffuse = new B.Color3(1, 0.88, 0.7); this.focoCubierta.range = 90; this.focoCubierta.intensity = 0; this.focoCubierta.setEnabled(false);
  }

  /** Llama de la antorcha: partículas aditivas + luz naranja que parpadea. */
  _fuego(pos) {
    const B = BABYLON, scene = this.scene;
    const tx = new B.DynamicTexture('tex-fuego', 64, scene, false), c = tx.getContext();
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.35, 'rgba(255,190,80,0.8)'); g.addColorStop(1, 'rgba(255,80,10,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); tx.update(); tx.hasAlpha = true;
    const ps = new B.ParticleSystem('antorcha', 600, scene);
    ps.particleTexture = tx; ps.emitter = pos; ps.minEmitBox = V(-0.4, 0, -0.4); ps.maxEmitBox = V(0.4, 0.3, 0.4);
    ps.color1 = new B.Color4(1, 0.75, 0.35, 1); ps.color2 = new B.Color4(1, 0.45, 0.1, 1); ps.colorDead = new B.Color4(0.2, 0.05, 0, 0);
    ps.minSize = 1.2; ps.maxSize = 3.6; ps.minLifeTime = 0.35; ps.maxLifeTime = 0.9; ps.emitRate = 420;
    ps.blendMode = B.ParticleSystem.BLENDMODE_ADD; ps.gravity = V(1.2, 7, 0.4);
    ps.direction1 = V(-0.5, 3, -0.5); ps.direction2 = V(0.5, 5, 0.5); ps.minEmitPower = 1; ps.maxEmitPower = 2.5;
    ps.minAngularSpeed = -2; ps.maxAngularSpeed = 2;
    // humo
    const humo = new B.ParticleSystem('antorcha-humo', 160, scene);
    const th = new B.DynamicTexture('tex-humo', 64, scene, false), hc = th.getContext(), gh = hc.createRadialGradient(32, 32, 0, 32, 32, 32);
    gh.addColorStop(0, 'rgba(255,255,255,0.55)'); gh.addColorStop(1, 'rgba(255,255,255,0)'); hc.fillStyle = gh; hc.fillRect(0, 0, 64, 64); th.update(); th.hasAlpha = true;
    humo.particleTexture = th; humo.emitter = pos.add(V(0, 4, 0)); humo.color1 = new B.Color4(0.25, 0.24, 0.23, 0.35); humo.color2 = new B.Color4(0.35, 0.34, 0.33, 0.25); humo.colorDead = new B.Color4(0.4, 0.4, 0.4, 0);
    humo.minSize = 3; humo.maxSize = 8; humo.minLifeTime = 3; humo.maxLifeTime = 6; humo.emitRate = 26; humo.gravity = V(2.5, 2, 0.8);
    humo.direction1 = V(-0.3, 2, -0.3); humo.direction2 = V(0.3, 3, 0.3); humo.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    this.fuego = ps; this.humo = humo;
    this.luzFuego = new B.PointLight('luz-antorcha', pos.add(V(0, 2, 0)), scene); this.luzFuego.diffuse = new B.Color3(1, 0.55, 0.2); this.luzFuego.range = 70; this.luzFuego.intensity = 0;
  }

  /** Coloca un cilindro unidad entre a y b con diámetro d. */
  _linea(m, a, b, d) {
    const B = BABYLON, dir = b.subtract(a), L = Math.max(dir.length(), 1e-3);
    m.position.copyFrom(a.add(b).scale(0.5)); m.scaling.set(d, L, d);
    m.rotationQuaternion = B.Quaternion.FromUnitVectorsToRef(B.Axis.Y, dir.scale(1 / L), m.rotationQuaternion ?? new B.Quaternion());
  }

  /** Orientación de la grúa: giro (rad, 0 = +Z), elevación de la pluma (rad) y largo del cable (m). */
  setPose(yaw, elev, cable) {
    this.yaw = yaw; this.elev = elev; this.cable = cable;
    this.giro.rotation.y = yaw; this.pivote.rotation.x = -elev;
    this.root.computeWorldMatrix(true); this.giro.computeWorldMatrix(true); this.pivote.computeWorldMatrix(true); this.punta.computeWorldMatrix(true); this.frameTop.computeWorldMatrix(true);
    const tip = this.punta.getAbsolutePosition();
    this._linea(this.tirante, this.frameTop.getAbsolutePosition(), tip, 0.09);
    const hook = tip.add(new BABYLON.Vector3(0, -cable, 0));
    this.gancho.position.copyFrom(hook);
    this._linea(this.cableGancho, tip.add(new BABYLON.Vector3(0.15, 0, 0)), hook.add(new BABYLON.Vector3(0.15, 0, 0)), 0.07);
    this._linea(this.cableGancho2, tip.add(new BABYLON.Vector3(-0.15, 0, 0)), hook.add(new BABYLON.Vector3(-0.15, 0, 0)), 0.07);
  }
  /** Posición del ojo del gancho (donde cuelgan las eslingas). */
  get ojoGancho() { return this.gancho.position.add(new BABYLON.Vector3(0, -2.1, 0)); }
  /** Giro y elevación de la pluma para que la punta quede justo encima de (x, z). */
  apuntarA(x, z) {
    const dx = x - this.ped.x, dz = z - this.ped.z, alcance = Math.hypot(dx, dz), r = this.largoPluma + 0.3;
    const reach = (e) => 2.2 + r * Math.cos(e) - 0.6 * Math.sin(e);
    let lo = 0.05, hi = 1.45;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (reach(m) > alcance) lo = m; else hi = m; }
    return { yaw: Math.atan2(dx, dz), elev: (lo + hi) / 2 };
  }
  /** Altura de la punta de la pluma con una elevación dada. */
  alturaPunta(elev) { return this.ped.y + 7 + 2.4 + (this.largoPluma + 0.3) * Math.sin(elev) - 0.6 * Math.cos(elev); }

  /** Eslingas del gancho al submarino: puntos de amarre en coordenadas del mundo (o null para soltarlas). */
  setEslingas(amarres) {
    const vis = !!amarres;
    this.balancin.setEnabled(vis); this.eslingas.forEach((e) => e.setEnabled(vis));
    if (!vis) return;
    const ojo = this.ojoGancho, [a, b] = amarres;
    const centro = a.add(b).scale(0.5), barraY = ojo.y - Math.max(1.6, (ojo.y - centro.y) * 0.45);
    const ea = new BABYLON.Vector3(a.x, barraY, a.z), eb = new BABYLON.Vector3(b.x, barraY, b.z);
    this._linea(this.balancin, ea, eb, 0.28);
    this._linea(this.eslingas[0], ojo, ea, 0.06); this._linea(this.eslingas[1], ojo, eb, 0.06);
    this._linea(this.eslingas[2], ea, a, 0.08); this._linea(this.eslingas[3], eb, b, 0.08);
  }

  setEnabled(b) {
    this.activa = b; this.root.setEnabled(b);
    if (b) { this.fuego.start(); this.humo.start(); } else { this.fuego.stop(); this.humo.stop(); }
  }

  update(dt, camY = 10, oscuridad = 0, viento = 0.4) {
    if (!this.activa) return;
    this.t += dt;
    // radar girando, manga de viento hinchada según el viento, focos de cubierta según la luz
    if (this.radar) this.radar.rotation.y = this.t * 2.4;
    if (this.manga) { this.manga.rotation.y = -0.4 + Math.sin(this.t * 0.7) * 0.25 * viento; this.manga.rotation.z = -0.9 + Math.min(0.85, viento * 0.6) + Math.sin(this.t * 3.1) * 0.05 * viento; }
    const noche = Math.min(1, Math.max(0, (oscuridad - 0.25) / 0.5));
    if (this.matLampara) this.matLampara.emissiveColor.set(0.2 + 1.2 * noche, 0.18 + 1.05 * noche, 0.12 + 0.75 * noche);
    if (this.focoCubierta) { const on = noche > 0.05 && camY > -2 && this.activa; this.focoCubierta.intensity = on ? 25 * noche : 0; } // nunca se apaga: cambiar el número de luces recompila shaders
    if (this.humo) this.humo.gravity.set(2.5 + viento * 4, 2, 0.8 + viento);
    this.matBaliza.emissiveColor.set(Math.sin(this.t * 3) > 0.2 ? 1 : 0.15, 0.06, 0.03);
    if (this.espumas) { // la espuma de las patas late con el oleaje
      this.espumas.forEach((e, i) => { const s = 1 + 0.18 * Math.sin(this.t * 0.9 + i * 1.7); e.scaling.set(s, 1, s); e.rotation.y = this.t * 0.05 * (i % 2 ? 1 : -1); });
      this.matEspuma.alpha = 0.55 + 0.35 * Math.sin(this.t * 0.9);
    }
    const sobre = camY > -2 && this.activa; // bajo el agua no ilumina (intensidad 0, sin apagar la luz)
    this.luzFuego.intensity = sobre ? 3 + Math.sin(this.t * 17) * 0.6 + Math.sin(this.t * 7.3) * 0.5 : 0;
  }
}
