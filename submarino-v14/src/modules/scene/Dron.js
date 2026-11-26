// Dron ROV (vehículo operado a distancia) para explorar el Titanic. Solo se usa cerca del pecio: se suelta
// desde el submarino, se pilota con su propio teclado y cámara, va unido por un cable umbilical y vuelve solo
// al recogerlo. Mientras está fuera, el submarino no recibe órdenes (sus controles quedan en pausa).
import { materialesTitan } from './Titan.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
export const TECLAS_DRON = [['W / S', 'Avanzar / retroceder'], ['A / D', 'Girar'], ['Z / C', 'De lado'], ['Q / E', 'Subir / bajar'],
  ['↑ / ↓', 'Inclinar cámara'], ['Mayús', 'Turbo'], ['V', 'Cámara'], ['L', 'Focos'], ['R', 'Regresar solo al submarino']];

export class Dron {
  constructor(sm, opciones) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.op = opciones; // { alturaFondo(x,z), elipsoides(), cableMax }
    this.estado = 'guardado'; this.keys = new Set(); this.vel = V(0, 0, 0); this.yaw = 0; this.yawVel = 0; this.tilt = -0.15; this.modoCam = 'persecucion'; this.t = 0; this.bateria = 1;
    this.root = new B.TransformNode('dron-rov', scene);
    // Mini Titan (réplica a escala del sumergible de OceanGate, 1,4 m): casco de carbono con anillos de titanio,
    // domo frontal con ventana (la cámara va detrás), carenado blanco con cola, patín, 4 propulsores y focos LED.
    const M = materialesTitan(scene, 'dron');
    const led = new B.StandardMaterial('dron-led', scene); led.disableLighting = true; led.emissiveColor = new B.Color3(1, 0.97, 0.9);
    const r = 0.2, zF = 0.28, zT = -0.3, rc = r * 1.14;
    const add = (m, material) => { m.parent = this.root; m.material = material; m.isPickable = false; return m; };
    const cil = (n, rad, z0, z1, mat, x = 0, y = 0, tess = 32) => { const m = B.MeshBuilder.CreateCylinder(n, { diameter: 2 * rad, height: Math.abs(z1 - z0), tessellation: tess }, scene); m.rotation.x = Math.PI / 2; m.position.set(x, y, (z0 + z1) / 2); return add(m, mat); };
    const torno = (n, perfil, mat, x = 0, y = 0) => { const m = B.MeshBuilder.CreateLathe(n, { shape: perfil.map(([rr, z]) => V(rr, z, 0)), tessellation: 32, sideOrientation: B.Mesh.DOUBLESIDE }, scene); m.rotation.x = Math.PI / 2; m.position.set(x, y, 0); return add(m, mat); };
    cil('dron-casco', r, zT, zF, M.carbono);
    for (const z of [zF, zT]) cil('dron-anillo', r * 1.07, z - 0.015, z + 0.015, M.titanio);
    // carenado superior blanco (arco de ~250°) y cola
    const arco = (z) => Array.from({ length: 33 }, (_, k) => { const a = -0.2 * Math.PI + (1.4 * Math.PI) * k / 32; return V(Math.cos(a) * rc, Math.sin(a) * rc, z); });
    add(B.MeshBuilder.CreateRibbon('dron-carenado', { pathArray: [arco(zT - 0.02), arco(zF)], sideOrientation: B.Mesh.DOUBLESIDE }, scene), M.blanco);
    torno('dron-cola', [[rc, zT - 0.02], [rc * 0.9, zT - 0.12], [rc * 0.6, zT - 0.22], [0.001, zT - 0.27]], M.blanco);
    // domo de titanio con ventana de acrílico y aro
    torno('dron-domo', Array.from({ length: 10 }, (_, k) => { const a = (k / 9) * Math.PI / 2; return [Math.max(r * Math.cos(a), r * 0.34), zF + 0.015 + r * 0.85 * Math.sin(a)]; }), M.titanio);
    cil('dron-ventana', r * 0.34, zF + r * 0.78, zF + r * 0.82, M.acrilico, 0, 0, 24);
    const aro = add(B.MeshBuilder.CreateTorus('dron-aro', { diameter: r * 0.72, thickness: 0.012, tessellation: 24 }, scene), M.titanio); aro.rotation.x = Math.PI / 2; aro.position.z = zF + r * 0.82;
    // patín de aterrizaje
    for (const sx of [-1, 1]) {
      const larg = add(B.MeshBuilder.CreateBox('dron-larguero', { width: 0.025, height: 0.025, depth: 0.7 }, scene), M.negro); larg.position.set(sx * r * 0.9, -r * 1.3, -0.02);
      for (const z of [-0.2, 0.15]) { const m = add(B.MeshBuilder.CreateBox('dron-montante', { width: 0.02, height: r * 0.5, depth: 0.02 }, scene), M.negro); m.position.set(sx * r * 0.75, -r * 1.05, z); m.rotation.z = sx * 0.4; }
    }
    // 4 propulsores alrededor de la cola, con hélice que gira
    this.helices = [];
    for (const [sx, sy] of [[-1, 0.55], [1, 0.55], [-1, -0.45], [1, -0.45]]) {
      const x = sx * r * 0.85, y = sy * r, z = zT - 0.18;
      cil('dron-motor', 0.03, z, z + 0.1, M.negro, x, y, 12);
      const tob = add(B.MeshBuilder.CreateTorus('dron-tobera', { diameter: 0.085, thickness: 0.014, tessellation: 18 }, scene), M.negro); tob.rotation.x = Math.PI / 2; tob.position.set(x, y, z - 0.01);
      const h = add(B.MeshBuilder.CreateBox('dron-helice', { width: 0.075, height: 0.012, depth: 0.005 }, scene), M.helice); h.position.set(x, y, z - 0.015); this.helices.push(h);
    }
    // focos LED a ambos lados del domo y cámara bajo la ventana
    for (const sx of [-1, 1]) {
      add(B.MeshBuilder.CreateBox('dron-barra-led', { width: 0.09, height: 0.035, depth: 0.035 }, scene), M.negro).position.set(sx * r * 0.85, -r * 0.6, zF + 0.1);
      const f = add(B.MeshBuilder.CreateCylinder('dron-foco', { diameter: 0.028, height: 0.01, tessellation: 12 }, scene), led); f.rotation.x = Math.PI / 2; f.position.set(sx * r * 0.85, -r * 0.6, zF + 0.12);
    }
    this.matLed = led;
    // foco del dron
    this.foco = new B.SpotLight('dron-luz', V(0, -0.1, 0.45), V(0, -0.12, 1), 1.25, 3, scene); this.foco.parent = this.root;
    this.foco.diffuse = new B.Color3(1, 0.97, 0.9); this.foco.intensity = 20; this.foco.range = 30; this.foco.falloffType = B.Light.FALLOFF_STANDARD;
    this.lucesOn = true;
    // cable umbilical (línea amarilla con catenaria)
    this.nCable = 24; this.puntosCable = Array.from({ length: this.nCable }, (_, i) => V(0, -i * 0.1, 0));
    this.cable = B.MeshBuilder.CreateLines('dron-cable', { points: this.puntosCable, updatable: true }, scene); this.cable.color = new B.Color3(1, 0.75, 0.1); this.cable.isPickable = false;
    // cámara propia
    this.cam = new B.UniversalCamera('cam-dron', V(0, 0, 0), scene); this.cam.minZ = 0.05; this.cam.maxZ = 12000; this.cam.fov = 1.05; this.cam.inputs.clear();
    this._down = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'KeyC', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault(); this.keys.add(e.code); if (e.code === 'KeyV' && !e.repeat) this.modoCam = this.modoCam === 'persecucion' ? 'abordo' : 'persecucion'; };
    this._up = (e) => this.keys.delete(e.code); this._blur = () => this.keys.clear();
    this.root.setEnabled(false); this.cable.setEnabled(false); this.foco.setEnabled(false);
  }

  get activo() { return this.estado !== 'guardado' && this.estado !== 'acoplado'; }

  /** Monta el dron en su cuna sobre el submarino (`padre` = nodo del submarino, `local` = posición en sus ejes). */
  acoplar(padre, local) {
    this.padre = padre; this.dockLocal = local.clone();
    this.estado = 'acoplado'; this.keys.clear();
    this.root.parent = padre; this.root.position.copyFrom(local); this.root.rotation.set(0, 0, 0);
    this.root.setEnabled(true); this.cable.setEnabled(false); this.foco.setEnabled(false);
  }
  /** Quita el dron del submarino (la pieza no está instalada). */
  desmontar() { if (this.activo) return; this.padre = null; this.estado = 'guardado'; this.keys.clear(); this.root.parent = null; this.root.setEnabled(false); this.cable.setEnabled(false); this.foco.setEnabled(false); }
  /** Punto de la cuna en el mundo (también es el ancla del cable umbilical). */
  dockMundo() { if (!this.padre) return this.root.getAbsolutePosition().clone(); this.padre.computeWorldMatrix(true); return BABYLON.Vector3.TransformCoordinates(this.dockLocal, this.padre.getWorldMatrix()); }
  _rumboPadre() { const f = this.padre ? this.padre.getDirection(BABYLON.Axis.Z) : V(0, 0, 1); return Math.atan2(f.x, f.z); }

  /** Suelta el dron: se eleva de la cuna, se desengancha y baja por detrás del submarino; luego lo pilotas tú. */
  soltar(origen, rumbo, ancla) {
    this.ancla = ancla ?? (() => this.dockMundo()); this.bateria = Math.max(this.bateria, 0.25);
    const w = this.estado === 'acoplado' ? this.dockMundo() : origen.add(V(0, -1.8, 0));
    this.root.parent = null; this.root.position.copyFrom(w); this.yaw = this._rumboPadre(); this.vel.set(0, 0, 0);
    this.estado = 'saliendo'; this.tSalida = 0; this.salidaDesde = w.clone();
    this.root.setEnabled(true); this.cable.setEnabled(true); this.foco.setEnabled(this.lucesOn);
    addEventListener('keydown', this._down); addEventListener('keyup', this._up); addEventListener('blur', this._blur);
    this.camPos = w.add(V(-Math.sin(this.yaw) * 3.5 + Math.cos(this.yaw) * 2.5, 1.6, -Math.cos(this.yaw) * 3.5 - Math.sin(this.yaw) * 2.5));
    this.sm.scene.activeCamera = this.cam;
  }
  recoger() { if (this.estado === 'fuera') this.estado = 'volviendo'; }
  _guardar() {
    removeEventListener('keydown', this._down); removeEventListener('keyup', this._up); removeEventListener('blur', this._blur);
    if (this.padre) this.acoplar(this.padre, this.dockLocal);
    else { this.estado = 'guardado'; this.keys.clear(); this.root.setEnabled(false); this.cable.setEnabled(false); this.foco.setEnabled(false); }
    this.onGuardado?.();
  }
  /** Animación de salida (2,6 s) y de acoplamiento (1 s), con curvas suaves. */
  _maniobra(dt) {
    const p = this.root.position, ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    if (this.estado === 'saliendo') {
      this.tSalida += dt; const t = this.tSalida, fw = V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const sube = ease(t / 0.9) * 0.7, atras = ease((t - 0.7) / 1.6) * 3.2, baja = ease((t - 0.9) / 1.7) * 2.8;
      p.copyFrom(this.salidaDesde.add(V(0, sube - baja, 0)).add(fw.scale(-atras)));
      this.root.rotation.set(Math.sin(Math.min(1, t / 2.6) * Math.PI) * 0.12, this.yaw, 0);
      this.helices.forEach((h, i) => { h.rotation.z += (t > 0.4 ? 35 : 8) * dt * (i % 2 ? 1 : -1); });
      if (t >= 2.6) { this.estado = 'fuera'; this.vel.set(0, 0, 0); }
      return true;
    }
    if (this.estado === 'acoplando') {
      this.tAcople += dt; const k = ease(this.tAcople / 1.0), dock = this.dockMundo();
      p.copyFrom(BABYLON.Vector3.Lerp(this.acopleDesde, dock, k));
      let dy = this._rumboPadre() - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 5);
      this.root.rotation.set(0, this.yaw, 0);
      this.helices.forEach((h, i) => { h.rotation.z += 12 * (1 - k) * dt * (i % 2 ? 1 : -1); });
      if (this.tAcople >= 1.0) { this._guardar(); return true; }
      return true;
    }
    return false;
  }
  setLuces(b) { this.lucesOn = b; if (this.activo) this.foco.setEnabled(b); this.matLed.emissiveColor.setAll(b ? 1 : 0.06); }
  /** Empuje actual (0..1) para el sonido de los motores. */
  get empuje() { return this.activo ? Math.min(1, this.vel.length() / 1.6) : 0; }

  update(dt) {
    if (!this.activo) return;
    const B = BABYLON, k = (c) => this.keys.has(c), p = this.root.position, anc = this.ancla();
    this.t += dt; dt = Math.min(dt, 0.05);
    if (this._maniobra(dt)) { this._cable(anc); this._camara(dt); return; }
    const turbo = k('ShiftLeft') || k('ShiftRight') ? 2 : 1;
    let ax = 0, ay = 0, az = 0, giro = 0;
    if (this.estado === 'fuera') {
      az = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0); ax = (k('KeyC') ? 1 : 0) - (k('KeyZ') ? 1 : 0);
      ay = (k('KeyQ') || k('Space') ? 1 : 0) - (k('KeyE') ? 1 : 0); giro = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0);
      this.tilt = Math.max(-1.2, Math.min(0.6, this.tilt + ((k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0)) * dt * 0.9));
      this.bateria = Math.max(0, this.bateria - dt * (0.0008 + 0.002 * Math.hypot(ax, ay, az)));
    } else { // volviendo: piloto automático rápido hacia el submarino (primero sube para librar el pecio)
      const d = anc.add(V(0, 1.2, 0)).subtract(p), dist = d.length(); // llega por encima de la cuna y luego baja a encajar
      if (dist < 1.0) { this.estado = 'acoplando'; this.tAcople = 0; this.acopleDesde = p.clone(); return; }
      const subir = d.y > 1.5, vMax = turbo * 6;
      const paso = subir ? V(d.x, 0, d.z).normalize().scale(1.5).add(V(0, 4, 0)) : d.scale(vMax / Math.max(dist, 1e-3));
      p.addInPlace(paso.scale(Math.min(1, dist / Math.max(1e-3, paso.length() * dt)) * dt));
      let dy = Math.atan2(d.x, d.z) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 4);
      this.vel.set(0, 0, 0); az = 1;
      this.root.rotation.set(0.05, this.yaw, 0);
      this.helices.forEach((h, i) => { h.rotation.z += 40 * dt * (i % 2 ? 1 : -1); });
      this._cable(anc); this._camara(dt);
      return;
    }
    // dinámica: empuje, arrastre del agua y giro con inercia
    const fw = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), der = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const acc = fw.scale(az * 1.6 * turbo).add(der.scale(ax * 1.0 * turbo)).add(V(0, ay * 1.0 * turbo, 0));
    this.vel.addInPlace(acc.scale(dt)); this.vel.scaleInPlace(Math.exp(-dt * 1.4));
    this.yawVel += giro * 2.2 * dt; this.yawVel *= Math.exp(-dt * 3); this.yaw += this.yawVel * dt;
    p.addInPlace(this.vel.scale(dt));
    // límites: superficie, fondo, largo del cable y choques con el pecio y las rocas
    const suelo = this.op.alturaFondo(p.x, p.z) + 0.45;
    if (p.y < suelo) { p.y = suelo; this.vel.y = Math.max(0, this.vel.y); }
    if (p.y > -1.5) { p.y = -1.5; this.vel.y = Math.min(0, this.vel.y); }
    const dAnc = p.subtract(anc), L = dAnc.length(), max = this.op.cableMax ?? 160;
    if (L > max) { p.copyFrom(anc.add(dAnc.scale(max / L))); this.vel.scaleInPlace(0.5); }
    if (this.estado === 'fuera') for (const e of this.op.elipsoides()) {
      const dx = p.x - e.x, dz = p.z - e.z, lim = Math.max(e.ax, e.az) + 2; if (Math.abs(dx) > lim || Math.abs(dz) > lim) continue;
      // mundo → ejes del elipsoide (giro -rot en y, convención de Babylon) y vuelta
      const r = e.rot ?? 0, c = Math.cos(r), s = Math.sin(r), lx = dx * c - dz * s, lz = dx * s + dz * c, ly = p.y - e.y;
      const ex = e.ax + 0.6, ey = e.ay + 0.6, ez = e.az + 0.6, q = (lx / ex) ** 2 + (ly / ey) ** 2 + (lz / ez) ** 2;
      if (q < 1 && q > 1e-6) { const f = 1 / Math.sqrt(q), nx = lx * f, ny = ly * f, nz = lz * f;
        p.set(e.x + nx * c + nz * s, e.y + ny, e.z - nx * s + nz * c); this.vel.scaleInPlace(0.4); }
    }
    // pose: cabeceo y alabeo según la maniobra, hélices girando
    this.root.rotation.set(-this.vel.y * 0.08 + az * 0.05, this.yaw, -this.yawVel * 0.25 - ax * 0.06);
    const giroH = (Math.abs(az) + Math.abs(ay) + Math.abs(ax) + Math.abs(giro)) * 30 * turbo + 2;
    this.helices.forEach((h, i) => { h.rotation.z += giroH * dt * (i % 2 ? 1 : -1); });
    this._cable(anc);
    this._camara(dt);
  }

  _cable(anc) {
    const a = anc, b = this.root.position.add(V(0, 0.22, -0.2)), n = this.nCable, sag = Math.min(8, BABYLON.Vector3.Distance(a, b) * 0.12);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), q = BABYLON.Vector3.Lerp(a, b, t); q.y -= Math.sin(t * Math.PI) * sag; this.puntosCable[i].copyFrom(q); }
    BABYLON.MeshBuilder.CreateLines('dron-cable', { points: this.puntosCable, instance: this.cable });
  }

  _camara(dt) {
    const p = this.root.position, fw = V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (this.modoCam === 'abordo') {
      const ojo = p.add(fw.scale(0.5));
      this.cam.position.copyFrom(ojo);
      this.cam.setTarget(ojo.add(V(fw.x * Math.cos(this.tilt), Math.sin(this.tilt), fw.z * Math.cos(this.tilt))));
    } else {
      const objetivo = p.add(fw.scale(-2.6)).add(V(0, 0.9 - this.tilt * 1.2, 0));
      const suelo = this.op.alturaFondo(objetivo.x, objetivo.z) + 0.6; if (objetivo.y < suelo) objetivo.y = suelo;
      this.camPos = BABYLON.Vector3.Lerp(this.camPos ?? objetivo, objetivo, Math.min(1, dt * 4));
      this.cam.position.copyFrom(this.camPos);
      this.cam.setTarget(p.add(fw.scale(2.5)).add(V(0, this.tilt * 2, 0)));
    }
  }
}
