// Detalles del fondo (solo visual): un vapor antiguo hundido y cubierto de óxido y vida, un campo de fumarolas
// hidrotermales con humo negro y gusanos tubícolas.
import { aplicarDetalle, TIPO, ANIM } from '../render/Realismo.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const TAU = Math.PI * 2;

export class Extras {
  constructor(sm, seabed) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.seabed = seabed; this.t = 0; this.activo = false; this.colisiones = [];
    this.root = new B.TransformNode('extras-fondo', scene);
    const pbr = (n, col, det, extra = {}) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = new B.Color3(...col); m.metallic = 0.2; m.roughness = 0.8; Object.assign(m, extra); aplicarDetalle(m, det); return m; };
    this.mats = {
      oxido: pbr('pecio-oxido', [0.3, 0.16, 0.08], { tipo: TIPO.generico, params: [0, 1.2, 1, 0] }),
      oscuro: pbr('pecio-oscuro', [0.12, 0.1, 0.09], { tipo: TIPO.generico, params: [0, 0.9, 1, 0] }),
      madera: pbr('pecio-madera', [0.22, 0.17, 0.12], { tipo: TIPO.generico, params: [0, 0.4, 1, 0] }),
      chimenea: pbr('fumarola', [0.16, 0.13, 0.11], { tipo: TIPO.roca, params: [0, 0, 1, 0] }),
      gusano: pbr('gusano-tubo', [0.85, 0.82, 0.75], { tipo: TIPO.bentos, colA: [0.82, 0.8, 0.74], colB: [0.85, 0.05, 0.05], params: [1.2, 1, 1, 0], anim: ANIM.tentaculos, animParams: [1.1, 0, 0.35, 0.35] })
    };
    // (el antiguo vapor genérico se sustituyó por el Titanic: ver Titanic.js)
    this._fumarolas(-95, 60);
    this.setEnabled(false);
  }

  /** Vapor de casco de acero partido en dos, escorado y medio enterrado. */
  _pecio(x, z) {
    const B = BABYLON, scene = this.sm.scene, M = this.mats;
    const nodo = new B.TransformNode('pecio', scene); nodo.parent = this.root;
    const y = this.seabed.heightAt(x, z); nodo.position.set(x, y - 1.2, z); nodo.rotation.set(0.05, 0.6, 0.22); // escora de 13°
    const L = 46, A = 8, H = 7;
    // casco: secciones en U que se afinan a proa y popa
    const seccion = (zz) => { const k = 1 - Math.pow(Math.abs(zz) / (L / 2), 3); const a = A / 2 * Math.max(0.08, k); const pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; pts.push(V(Math.cos(t) * a, -Math.sin(t) * H * Math.max(0.5, Math.sqrt(k)) + H * 0.5, zz)); } return pts; };
    const tramo = (z0, z1, n) => { const paths = []; for (let i = 0; i <= n; i++) paths.push(seccion(z0 + (z1 - z0) * i / n)); return B.MeshBuilder.CreateRibbon('pecio-casco', { pathArray: paths, sideOrientation: B.Mesh.DOUBLESIDE }, scene); };
    const proa = tramo(2, L / 2 - 0.01, 18); proa.material = M.oxido; proa.parent = nodo;
    const popa = tramo(-L / 2 + 0.01, -1.5, 18); popa.material = M.oxido; popa.parent = nodo;
    popa.rotation.set(-0.06, 0.12, -0.1); popa.position.set(0.8, -0.6, -2.2); // la popa quedó separada y girada
    // cubierta, superestructura, chimeneas y mástiles
    const cub = B.MeshBuilder.CreateBox('pecio-cubierta', { width: A * 0.9, height: 0.3, depth: L * 0.42 }, scene); cub.position.set(0, H * 0.5, L * 0.2); cub.material = M.madera; cub.parent = nodo;
    const sup = B.MeshBuilder.CreateBox('pecio-puente', { width: A * 0.55, height: 3.2, depth: 7 }, scene); sup.position.set(0, H * 0.5 + 1.6, L * 0.12); sup.material = M.oscuro; sup.parent = nodo;
    for (let i = 0; i < 6; i++) { const v = B.MeshBuilder.CreateCylinder('pecio-portilla', { diameter: 0.45, height: 0.1, tessellation: 12 }, scene); v.rotation.z = Math.PI / 2; v.position.set(A * 0.275 + 0.03, H * 0.5 + 1.6, L * 0.12 - 2.6 + i * 1.05); v.material = M.oscuro; v.parent = nodo; }
    const chim = B.MeshBuilder.CreateCylinder('pecio-chimenea', { diameterTop: 1.6, diameterBottom: 1.9, height: 5, tessellation: 20 }, scene); chim.position.set(0, H * 0.5 + 3.8, L * 0.02); chim.rotation.x = -0.15; chim.material = M.oxido; chim.parent = nodo;
    const chim2 = chim.clone('pecio-chimenea-caida'); chim2.parent = nodo; chim2.rotation.set(1.35, 0.4, 0); chim2.position.set(-A * 0.75, 0.6, -L * 0.12); // la segunda cayó al fondo
    const mastil = B.MeshBuilder.CreateCylinder('pecio-mastil', { diameter: 0.35, height: 16, tessellation: 10 }, scene); mastil.position.set(0, H * 0.5 + 7, L * 0.34); mastil.rotation.z = 0.35; mastil.material = M.madera; mastil.parent = nodo;
    const verga = B.MeshBuilder.CreateCylinder('pecio-verga', { diameter: 0.2, height: 7, tessellation: 8 }, scene); verga.rotation.z = Math.PI / 2; verga.position.y = 4; verga.parent = mastil; verga.material = M.madera;
    // barandillas rotas y cadenas del ancla
    for (let i = 0; i < 14; i++) { if (i % 4 === 3) continue; const b = B.MeshBuilder.CreateCylinder('pecio-candelero', { diameter: 0.07, height: 1, tessellation: 5 }, scene); b.position.set(A * 0.43, H * 0.5 + 0.6, L * 0.02 + i * 1.4); b.rotation.z = (i % 3) * 0.2; b.material = M.oxido; b.parent = nodo; }
    const ancla = B.MeshBuilder.CreateTorus('pecio-ancla', { diameter: 1.4, thickness: 0.18, tessellation: 20 }, scene); ancla.position.set(A * 0.35, H * 0.2, L * 0.47); ancla.rotation.y = 1.2; ancla.material = M.oscuro; ancla.parent = nodo;
    nodo.getChildMeshes().forEach((m) => { m.isPickable = false; });
    // choque aproximado del casco (dos elipsoides)
    for (const [dz, s] of [[L * 0.25, 1], [-L * 0.25, 1]]) { const p = V(Math.sin(0.6) * dz, y + 2, Math.cos(0.6) * dz).add(V(x, 0, z)); this.colisiones.push({ x: p.x, y: p.y, z: p.z, ax: A * 0.6, ay: H * 0.7, az: L * 0.28 * s, rot: 0.6 }); }
    this.pecio = nodo;
  }

  /** Fumarolas negras con humo caliente y gusanos tubícolas de penacho rojo. */
  _fumarolas(x, z) {
    const B = BABYLON, scene = this.sm.scene, M = this.mats;
    const humoTx = new B.DynamicTexture('tex-humo-negro', 64, scene, false), c = humoTx.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); humoTx.update(); humoTx.hasAlpha = true;
    this.humos = [];
    let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gusano = B.MeshBuilder.CreateCylinder('gusano-base', { height: 1, diameterTop: 0.07, diameterBottom: 0.09, tessellation: 6 }, scene);
    gusano.position.y = 0.5; gusano.bakeCurrentTransformIntoVertices();
    const penacho = B.MeshBuilder.CreateSphere('gusano-penacho', { diameterX: 0.16, diameterY: 0.12, diameterZ: 0.16, segments: 6 }, scene); penacho.position.y = 1.02;
    const gus = B.Mesh.MergeMeshes([gusano, penacho], true, true); gus.material = M.gusano; gus.isVisible = false; gus.parent = this.root;
    for (let i = 0; i < 6; i++) {
      const cx = x + (rnd() - 0.5) * 30, cz = z + (rnd() - 0.5) * 30, y = this.seabed.heightAt(cx, cz), h = 3 + rnd() * 6;
      const ch = B.MeshBuilder.CreateCylinder('fumarola', { height: h, diameterTop: 0.5 + rnd() * 0.4, diameterBottom: 2 + rnd() * 1.2, tessellation: 14 }, scene);
      ch.position.set(cx, y + h / 2 - 0.3, cz); ch.material = M.chimenea; ch.parent = this.root; ch.isPickable = false;
      this.colisiones.push({ x: cx, y: y + h / 2, z: cz, ax: 1.3, ay: h / 2 + 0.3, az: 1.3, rot: 0 });
      const ps = new B.ParticleSystem(`humo-negro-${i}`, 220, scene);
      ps.particleTexture = humoTx; ps.emitter = V(cx, y + h, cz); ps.minEmitBox = V(-0.2, 0, -0.2); ps.maxEmitBox = V(0.2, 0.2, 0.2);
      ps.color1 = new B.Color4(0.05, 0.05, 0.05, 0.75); ps.color2 = new B.Color4(0.12, 0.1, 0.08, 0.6); ps.colorDead = new B.Color4(0.1, 0.1, 0.1, 0);
      ps.minSize = 0.6; ps.maxSize = 2.2; ps.minLifeTime = 3; ps.maxLifeTime = 6; ps.emitRate = 26; ps.gravity = V(0.15, 0.9, 0.05);
      ps.direction1 = V(-0.2, 1.5, -0.2); ps.direction2 = V(0.2, 2.5, 0.2); ps.minEmitPower = 0.5; ps.maxEmitPower = 1.2;
      ps.minAngularSpeed = -0.4; ps.maxAngularSpeed = 0.4; ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
      this.humos.push(ps);
      for (let k = 0; k < 28; k++) { // colonia de gusanos alrededor de la chimenea
        const a = rnd() * TAU, d = 1.2 + rnd() * 2.6, gx = cx + Math.cos(a) * d, gz = cz + Math.sin(a) * d;
        const inst = gus.createInstance(`gusano-${i}-${k}`); inst.parent = this.root; inst.isPickable = false;
        inst.position.set(gx, this.seabed.heightAt(gx, gz) - 0.05, gz); inst.scaling.set(1, 0.6 + rnd() * 1.3, 1); inst.rotation.set((rnd() - 0.5) * 0.3, rnd() * TAU, (rnd() - 0.5) * 0.3);
      }
    }
    // resplandor cálido en la base (agua a 350 °C)
    this.luzFumarola = new B.PointLight('luz-fumarolas', V(x, this.seabed.heightAt(x, z) + 2, z), scene);
    this.luzFumarola.diffuse = new B.Color3(1, 0.45, 0.15); this.luzFumarola.range = 22; this.luzFumarola.intensity = 0;
  }

  /** Plancton bioluminiscente: destellos azul-verdosos alrededor del submarino, solo en la oscuridad profunda. */
  _plancton() {
    const B = BABYLON, scene = this.sm.scene;
    const tx = new B.DynamicTexture('tex-plancton', 32, scene, false), c = tx.getContext(), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); tx.update(); tx.hasAlpha = true;
    const ps = new B.ParticleSystem('plancton', 700, scene);
    ps.particleTexture = tx; ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    ps.minEmitBox = V(-16, -8, -16); ps.maxEmitBox = V(16, 8, 16);
    ps.color1 = new B.Color4(0.15, 0.75, 1, 0.8); ps.color2 = new B.Color4(0.25, 0.9, 0.55, 0.7); ps.colorDead = new B.Color4(0, 0.2, 0.3, 0);
    ps.minSize = 0.015; ps.maxSize = 0.05; ps.minLifeTime = 1.2; ps.maxLifeTime = 3.5; ps.emitRate = 0;
    ps.direction1 = V(-0.05, -0.05, -0.05); ps.direction2 = V(0.05, 0.05, 0.05); ps.minEmitPower = 0.1; ps.maxEmitPower = 0.3;
    ps.addSizeGradient(0, 0); ps.addSizeGradient(0.15, 1); ps.addSizeGradient(1, 0); // se encienden y se apagan
    ps.start(); this.plancton = ps;
  }

  setEnabled(b) {
    this.activo = b; this.root.setEnabled(b); this.pecio?.setEnabled(b);
    for (const h of this.humos ?? []) { if (b) h.start(); else h.stop(); }
    if (!b && this.plancton) this.plancton.emitRate = 0;
  }

  /** emisor: nodo del submarino; prof: profundidad de la cámara (m); velSub: rapidez del submarino (m/s). */
  update(dt, emisor, prof, velSub = 0) {
    if (!this.activo) return;
    this.t += dt;
    if (this.plancton) {
      this.plancton.emitter = emisor;
      const oscuro = Math.min(1, Math.max(0, (prof - 90) / 80));
      this.plancton.emitRate = oscuro * (40 + Math.min(1, velSub / 1.5) * 220); // el movimiento del casco los excita
    }
    if (this.luzFumarola) { const on = prof > 140 && this.activo; this.luzFumarola.intensity = on ? 2.5 + Math.sin(this.t * 3.1) * 0.4 + Math.sin(this.t * 7.7) * 0.2 : 0; }
  }
}
