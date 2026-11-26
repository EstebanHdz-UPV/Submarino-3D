// Detalles "vivos" del submarino (solo aspecto): materiales realistas por pieza, hélice que gira según el empuje,
// estela de burbujas de cavitación, burbujas al llenar/vaciar el lastre y luces de navegación con destellador.
import { aplicarDetalle, TIPO, Reloj } from '../render/Realismo.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
// Color base del casco según el material (todos pintados como un submarino real, con matices).
const PINTURA = { 'aluminio-6061': [0.075, 0.08, 0.085], 'aluminio-7075': [0.07, 0.075, 0.085], 'acero-hy80': [0.05, 0.055, 0.06], 'titanio-6al4v': [0.085, 0.085, 0.09], 'compuesto-carbono': [0.035, 0.037, 0.04] };

/** Sustituye el aspecto de cada material de una pieza por su versión procedural de alta calidad. */
export function realzarPieza(part, meshes, materialId) {
  const casco = PINTURA[materialId] ?? [0.055, 0.06, 0.065];
  for (const m of meshes) {
    const mat = m.material; if (!mat || mat.getClassName?.() !== 'PBRMaterial' || mat._detalle) continue;
    const n = (mat.name || '').toLowerCase();
    let o = null;
    if ((part.tipo === 'casco') && n.startsWith('acero')) o = { tipo: TIPO.casco, colA: casco, colB: [0.24, 0.05, 0.04], params: [1, 0, 1, 1] };
    else if (part.tipo === 'torre' && n.startsWith('acero')) o = { tipo: TIPO.casco, colA: casco, params: [0, 0, 1, 0] };
    else if (n.startsWith('acero')) o = { tipo: TIPO.pintura, colA: part.tipo === 'aletas' || part.tipo === 'propulsion' ? casco.map((c) => c * 1.15) : [0.12, 0.13, 0.14], params: [0, 0.5, 1, 0] };
    else if (n.startsWith('oscuro')) o = { tipo: TIPO.oscuro, colA: [1, 1, 1] };
    else if (n.startsWith('laton') || n.startsWith('cobre')) o = { tipo: TIPO.bronce };
    else if (n.startsWith('cromo')) o = { tipo: TIPO.cromo };
    else if (/naranja|espuma|plomo|bateria|goma|panel/.test(n)) o = { tipo: TIPO.generico, params: [0, n.startsWith('naranja') ? 0.6 : 0.3, 1, 0] };
    if (!o) continue;
    if (mat.metallicTexture && (o.tipo === TIPO.casco || o.tipo === TIPO.pintura)) mat.metallic = 0;
    aplicarDetalle(mat, o);
  }
}

function texBurbuja(scene) {
  const B = BABYLON, tx = new B.DynamicTexture('tex-burbuja-sub', 64, scene, true), c = tx.getContext();
  const g = c.createRadialGradient(28, 26, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.18, 'rgba(255,255,255,0.15)'); g.addColorStop(0.7, 'rgba(255,255,255,0.12)'); g.addColorStop(0.86, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); tx.update(); tx.hasAlpha = true; return tx;
}

export class VidaSubmarino {
  constructor(sm, view) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.view = view; this.t = 0; this.omega = 0; this.angulo = 0; this.helices = []; this.fillPrev = null;
    const tex = texBurbuja(scene);
    const sistema = (nombre, cap) => {
      const ps = new B.ParticleSystem(nombre, cap, scene);
      ps.particleTexture = tex; ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
      ps.color1 = new B.Color4(0.9, 0.97, 1, 0.85); ps.color2 = new B.Color4(0.75, 0.9, 1, 0.6); ps.colorDead = new B.Color4(0.75, 0.9, 1, 0);
      ps.gravity = V(0, 2.2, 0); ps.emitRate = 0; ps.start(); return ps;
    };
    // emisores (mallas invisibles hijas del submarino)
    const emisor = (nombre) => { const m = B.MeshBuilder.CreateBox(nombre, { size: 0.01 }, scene); m.isVisible = false; m.isPickable = false; m.parent = view.root; return m; };
    this.eHelice = emisor('emisor-helice'); this.eTecho = emisor('emisor-lastre-techo'); this.eQuilla = emisor('emisor-lastre-quilla');
    this.estela = sistema('estela-helice', 1600);
    this.estela.emitter = this.eHelice; this.estela.minEmitBox = V(-0.3, -0.3, 0); this.estela.maxEmitBox = V(0.3, 0.3, 0.1);
    this.estela.direction1 = V(-0.35, -0.35, -3); this.estela.direction2 = V(0.35, 0.35, -5); this.estela.minEmitPower = 0.6; this.estela.maxEmitPower = 1.6;
    this.estela.minLifeTime = 1.5; this.estela.maxLifeTime = 4; this.estela.minSize = 0.03; this.estela.maxSize = 0.16;
    this.burbTecho = sistema('lastre-venteo', 900);
    this.burbTecho.emitter = this.eTecho; this.burbTecho.minEmitBox = V(-0.25, 0, -1); this.burbTecho.maxEmitBox = V(0.25, 0.1, 1);
    this.burbTecho.direction1 = V(-0.3, 1.5, -0.3); this.burbTecho.direction2 = V(0.3, 3, 0.3); this.burbTecho.minEmitPower = 0.5; this.burbTecho.maxEmitPower = 1.5;
    this.burbTecho.minLifeTime = 2; this.burbTecho.maxLifeTime = 5; this.burbTecho.minSize = 0.05; this.burbTecho.maxSize = 0.3;
    this.burbQuilla = sistema('lastre-soplado', 900);
    this.burbQuilla.emitter = this.eQuilla; this.burbQuilla.minEmitBox = V(-0.3, 0, -1.2); this.burbQuilla.maxEmitBox = V(0.3, 0.1, 1.2);
    this.burbQuilla.direction1 = V(-1, -0.5, -0.5); this.burbQuilla.direction2 = V(1, 0.5, 0.5); this.burbQuilla.minEmitPower = 0.8; this.burbQuilla.maxEmitPower = 2;
    this.burbQuilla.minLifeTime = 2.5; this.burbQuilla.maxLifeTime = 6; this.burbQuilla.minSize = 0.06; this.burbQuilla.maxSize = 0.4;
    this.burbQuilla.gravity = V(0, 3, 0);

    // luces de navegación: roja a babor (-X), verde a estribor (+X) y destellador blanco arriba
    const luz = (nombre, col) => {
      const m = B.MeshBuilder.CreateSphere(nombre, { diameter: 0.12, segments: 10 }, scene);
      const mt = new B.StandardMaterial(`mat-${nombre}`, scene); mt.disableLighting = true; mt.emissiveColor = new B.Color3(...col);
      m.material = mt; m.parent = view.root; m.isPickable = false; return m;
    };
    this.babor = luz('luz-babor', [1, 0.08, 0.05]); this.estribor = luz('luz-estribor', [0.1, 1, 0.3]); this.strobe = luz('luz-destello', [1, 1, 1]);
    this.matStrobe = this.strobe.material;
    this.estela.stop();

    // Onda del sonar: esfera translúcida que se expande desde el casco con cada ping.
    const mo = new B.StandardMaterial('mat-onda-sonar', scene);
    mo.disableLighting = true; mo.emissiveColor = new B.Color3(0.25, 0.9, 1); mo.alpha = 0; mo.alphaMode = B.Engine.ALPHA_ADD; mo.backFaceCulling = false; mo.disableDepthWrite = true; mo.fogEnabled = false;
    mo.opacityFresnelParameters = new B.FresnelParameters(); mo.opacityFresnelParameters.leftColor = B.Color3.White(); mo.opacityFresnelParameters.rightColor = B.Color3.Black(); mo.opacityFresnelParameters.power = 2.5;
    this.onda = B.MeshBuilder.CreateSphere('onda-sonar', { diameter: 2, segments: 24 }, scene); this.onda.material = mo; this.onda.isPickable = false; this.onda.setEnabled(false); this.matOnda = mo; this.ondaT = -1;

    // Estela de espuma en superficie (forma de V detrás del casco).
    const N = 256, tw = new B.DynamicTexture('tex-estela', N, scene, true), cw = tw.getContext(), img = cw.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N - 0.5, v = y / N, brazo = Math.abs(Math.abs(u) - v * 0.45), centro = Math.abs(u) < 0.06 + v * 0.05 ? 1 : 0;
      const a = Math.max(0, 1 - brazo * 22) * (1 - v) * 0.9 + centro * (1 - v) * 0.6, n = 0.6 + 0.4 * Math.random();
      const k = (y * N + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 250; img.data[k + 3] = Math.min(255, a * n * 255);
    }
    cw.putImageData(img, 0, 0); tw.update(); tw.hasAlpha = true;
    const me = new B.StandardMaterial('mat-estela', scene); me.diffuseTexture = tw; me.opacityTexture = tw; me.emissiveColor = new B.Color3(0.5, 0.55, 0.57); me.specularColor = B.Color3.Black(); me.disableDepthWrite = true; me.backFaceCulling = false; me.alpha = 0;
    this.estelaSup = B.MeshBuilder.CreateGround('estela-superficie', { width: 1, height: 1 }, scene); this.estelaSup.material = me; this.estelaSup.isPickable = false; this.matEstela = me; this.estelaSup.setEnabled(false);

    // Nube de sedimento al rozar o pasar muy cerca del fondo con empuje.
    const ts = new B.DynamicTexture('tex-sedimento', 64, scene, false), cs = ts.getContext(), gs = cs.createRadialGradient(32, 32, 0, 32, 32, 32);
    gs.addColorStop(0, 'rgba(255,255,255,0.7)'); gs.addColorStop(1, 'rgba(255,255,255,0)'); cs.fillStyle = gs; cs.fillRect(0, 0, 64, 64); ts.update(); ts.hasAlpha = true;
    const sd = new B.ParticleSystem('sedimento-fondo', 600, scene);
    sd.particleTexture = ts; sd.emitter = V(0, -9999, 0); sd.minEmitBox = V(-1.5, 0, -2); sd.maxEmitBox = V(1.5, 0.3, 2);
    sd.color1 = new B.Color4(0.42, 0.36, 0.28, 0.5); sd.color2 = new B.Color4(0.3, 0.27, 0.22, 0.4); sd.colorDead = new B.Color4(0.3, 0.27, 0.22, 0);
    sd.minSize = 0.6; sd.maxSize = 2.4; sd.minLifeTime = 3; sd.maxLifeTime = 7; sd.emitRate = 0; sd.gravity = V(0, -0.05, 0);
    sd.direction1 = V(-1, 0.3, -1); sd.direction2 = V(1, 1, 1); sd.minEmitPower = 0.3; sd.maxEmitPower = 1.2; sd.minAngularSpeed = -0.3; sd.maxAngularSpeed = 0.3;
    sd.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; sd.start(); this.sedimento = sd;
    this.pantallas = []; this.tPantalla = 0;
  }

  /** Lanza la onda visual del sonar (la llama main.js a la vez que suena el ping). */
  pulsoSonar() { if (!this.view.nodos.has('sonar')) return; this.ondaT = 0; this.onda.setEnabled(true); }

  /** Pantallas de la cabina con datos en vivo (sonar, profundidad, rumbo, batería). */
  _dibujarPantallas(e) {
    if (!this.pantallas.length || !e) return;
    for (const p of this.pantallas) {
      const c = p.tx.getContext(), W = 512, H = 512;
      c.fillStyle = '#03141c'; c.fillRect(0, 0, W, H);
      c.lineWidth = 1; c.strokeStyle = 'rgba(80,220,255,0.12)';
      for (let i = 0; i < W; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
      const cx = 150, cy = 300, R = 120, ang = (this.t * 1.6) % (Math.PI * 2);
      c.strokeStyle = '#1fe0a0'; c.lineWidth = 2; for (const k of [1, 0.66, 0.33]) { c.beginPath(); c.arc(cx, cy, R * k, 0, Math.PI * 2); c.stroke(); }
      if (c.createConicGradient) { const g = c.createConicGradient(ang - 0.9, cx, cy); g.addColorStop(0, 'rgba(31,224,160,0)'); g.addColorStop(0.14, 'rgba(31,224,160,0.55)'); g.addColorStop(0.15, 'rgba(31,224,160,0)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#7dffcf'; for (let i = 0; i < 7; i++) { const a = i * 2.1 + Math.floor(this.t / 5), d = 30 + ((i * 37) % 80); c.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 4, 4); }
      c.fillStyle = '#7fe8ff'; c.font = 'bold 26px monospace'; c.fillText('NAUTILUS · NAV', 300, 60);
      c.font = 'bold 74px monospace'; c.fillStyle = '#ffffff'; c.fillText(String(Math.round(e.depthM ?? 0)), 300, 160);
      c.font = '24px monospace'; c.fillStyle = '#7fe8ff'; c.fillText('m PROF.', 300, 190);
      c.fillText('RUMBO ' + String(Math.round((((e.headingDeg ?? 0) % 360) + 360) % 360)).padStart(3, '0') + '°', 300, 250);
      c.fillText('VEL ' + (e.speedMs ?? 0).toFixed(2) + ' m/s', 300, 290); c.fillText('PRES ' + (e.pressureAtm ?? 1).toFixed(1) + ' atm', 300, 330);
      const soc = Math.max(0, Math.min(1, e.soc ?? 1)); c.strokeStyle = '#7fe8ff'; c.strokeRect(300, 370, 180, 26); c.fillStyle = soc > 0.25 ? '#3dff9a' : '#ff5a4a'; c.fillRect(303, 373, 174 * soc, 20);
      c.fillStyle = '#7fe8ff'; c.font = '18px monospace'; c.fillText('BATERÍA ' + Math.round(soc * 100) + ' %', 300, 425);
      c.fillStyle = Math.sin(this.t * 4) > 0 ? '#ff4040' : '#401010'; c.beginPath(); c.arc(470, 50, 8, 0, Math.PI * 2); c.fill();
      p.tx.update();
    }
  }

  /** Tras reconstruir el submarino: localiza las hélices y coloca emisores y luces según su tamaño real. */
  reconstruir() {
    const B = BABYLON, v = this.view;
    this.helices = [];
    for (const [, n] of v.nodos) {
      if (n.part?.tipo !== 'propulsion') continue;
      for (const m of n.meshes) if (/laton/i.test(m.material?.name ?? '')) {
        if (m.rotationQuaternion) { m.rotation = m.rotationQuaternion.toEulerAngles(); m.rotationQuaternion = null; }
        this.helices.push({ m, z0: m.rotation.z });
      }
    }
    // pantallas del puesto de mando: se sustituye su imagen fija por una dinámica
    this.pantallas = [];
    for (const [id, n] of v.nodos) {
      if (n.part?.tipo !== 'controles') continue;
      for (const m of n.meshes) {
        const mt = m.material; if (!mt || !/pantalla/i.test(mt.name)) continue;
        if (!mt._pantallaViva) { // se crea una sola vez por material (reconstruir no debe perderla)
          const tx = new B.DynamicTexture('pantalla-viva-' + id, 512, this.sm.scene, true);
          mt.emissiveTexture = tx; if ('albedoTexture' in mt) mt.albedoTexture = tx; mt.emissiveColor = new B.Color3(1, 1, 1); mt._pantallaViva = tx;
        }
        if (!this.pantallas.some((p) => p.tx === mt._pantallaViva)) this.pantallas.push({ tx: mt._pantallaViva });
      }
    }
    const caja = (id) => { const n = v.nodos.get(id); return n ? v._cajaLocal(n) : null; };
    const c = caja('casco'); if (!c) return;
    const L = c.hi.z - c.lo.z, yMid = (c.lo.y + c.hi.y) / 2, R = (c.hi.y - c.lo.y) / 2;
    // hélice: centro de la primera pieza de propulsión, o la popa del casco
    let pHel = V(0, yMid, c.lo.z - 0.2);
    for (const [, n] of v.nodos) if (n.part?.tipo === 'propulsion') { const b = v._cajaLocal(n); if (b) { pHel = V((b.lo.x + b.hi.x) / 2, (b.lo.y + b.hi.y) / 2, b.lo.z); break; } }
    this.eHelice.position.copyFrom(pHel);
    this.eTecho.position.set(0, c.hi.y, (c.lo.z + c.hi.z) / 2);
    this.eQuilla.position.set(0, c.lo.y, (c.lo.z + c.hi.z) / 2);
    this.burbTecho.minEmitBox.z = -L * 0.3; this.burbTecho.maxEmitBox.z = L * 0.3;
    this.burbQuilla.minEmitBox.z = -L * 0.3; this.burbQuilla.maxEmitBox.z = L * 0.3;
    const zL = c.lo.z + L * 0.68;
    this.babor.position.set(c.lo.x - 0.02, yMid + R * 0.35, zL);
    this.estribor.position.set(c.hi.x + 0.02, yMid + R * 0.35, zL);
    const t = caja('torre');
    this.strobe.position = t ? V((t.lo.x + t.hi.x) / 2, t.hi.y + 0.1, (t.lo.z + t.hi.z) / 2) : V(0, c.hi.y + 0.08, c.lo.z + L * 0.55);
    void B;
  }

  /** Volumen del casco (cápsula) en el mundo para que el shader del mar no dibuje agua dentro del submarino. */
  _volumenCasco() {
    const n = this.view.nodos.get('casco');
    if (!n) { Reloj.casco[3] = 0; return; }
    this._cajaC ??= null;
    if (!this._cajaC || this._cajaC.nodo !== n) { const b = this.view._cajaLocal(n); if (!b) return; this._cajaC = { nodo: n, r: Math.max(b.hi.x - b.lo.x, b.hi.y - b.lo.y) * 0.5 * 0.98, h: (b.hi.z - b.lo.z) * 0.5, cz: (b.hi.z + b.lo.z) * 0.5, cy: (b.hi.y + b.lo.y) * 0.5 }; }
    const k = this._cajaC, root = this.view.root, W = root.getWorldMatrix();
    const c = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, k.cy, k.cz), W), eje = root.getDirection(BABYLON.Axis.Z);
    const R = Reloj.casco; R[0] = c.x; R[1] = c.y; R[2] = c.z; R[3] = k.r; R[4] = eje.x; R[5] = eje.y; R[6] = eje.z; R[7] = Math.max(0, k.h - k.r);
  }

  /** estado: { throttle, powered, ballastFill, depthM } o null (montaje/taller: todo quieto). */
  update(dt, estado, bajoAgua, extra = {}) {
    this.t += dt;
    this._volumenCasco();
    const B = BABYLON, root = this.view.root, pos = root.position;
    // onda del sonar
    if (this.ondaT >= 0) {
      this.ondaT += dt; const k = this.ondaT / 2.6;
      if (k >= 1 || !bajoAgua) { this.ondaT = -1; this.onda.setEnabled(false); }
      else { this.onda.position.copyFrom(pos); this.onda.scaling.setAll(1 + k * 45); this.matOnda.alpha = 0.28 * (1 - k) * (1 - k); }
    }
    // estela de espuma en superficie (solo con el submarino en superficie y avanzando)
    const vel = estado?.speedMs ?? 0, enSup = !!estado && pos.y > -1.6 && bajoAgua;
    const aEst = enSup ? Math.min(0.85, vel * 0.6) : 0;
    this.matEstela.alpha += (aEst - this.matEstela.alpha) * Math.min(1, dt * 2);
    const verEst = this.matEstela.alpha > 0.01; if (this.estelaSup.isEnabled() !== verEst) this.estelaSup.setEnabled(verEst);
    if (verEst) {
      const ade = this.view.adelante, L = 14 + vel * 8;
      this.estelaSup.position.set(pos.x - ade.x * (L * 0.5 + 1.5), 0.18, pos.z - ade.z * (L * 0.5 + 1.5));
      this.estelaSup.rotation.y = Math.atan2(ade.x, ade.z) + Math.PI; this.estelaSup.scaling.set(L * 0.55, 1, L);
    }
    // sedimento levantado cerca del fondo
    const alt = extra.fondoY != null ? pos.y - extra.fondoY : 99;
    const agita = estado ? Math.max(Math.abs(estado.throttle ?? 0), vel * 0.5) : 0;
    this.sedimento.emitRate = alt < 3.2 ? Math.min(160, (3.2 - alt) * 40 * (0.3 + agita)) : 0;
    if (this.sedimento.emitRate > 0) this.sedimento.emitter = new B.Vector3(pos.x, extra.fondoY + 0.2, pos.z);
    // pantallas vivas (6 veces por segundo)
    if ((this.tPantalla -= dt) <= 0) { this.tPantalla = 1 / 6; this._dibujarPantallas(estado); }
    const thr = estado && estado.powered !== false ? estado.throttle ?? 0 : 0;
    const objetivo = thr * Math.PI * 2 * 4.2;                       // hasta ~250 rpm visibles
    this.omega += (objetivo - this.omega) * Math.min(1, dt * 1.4);  // inercia del eje
    this.angulo = (this.angulo + this.omega * dt) % (Math.PI * 2);
    for (const h of this.helices) h.m.rotation.z = h.z0 + this.angulo;
    const prof = estado?.depthM ?? 0, sumergido = bajoAgua && prof > 0.8;
    this.estela.emitRate = 0; // sin burbujas en las hélices (los propulsores eléctricos no cavitan a estas velocidades)
    // lastre: llenar ventila aire por arriba; soplar expulsa agua y aire por abajo
    const fill = estado?.ballastFill;
    let dF = 0; if (fill != null && this.fillPrev != null && dt > 0) dF = (fill - this.fillPrev) / dt;
    this.fillPrev = fill ?? null;
    this.burbTecho.emitRate = 0; this.burbQuilla.emitRate = 0; // sin burbujas al sumergirse o subir
    // destellador: doble destello cada 1,6 s
    const f = this.t % 1.6, on = estado && (f < 0.06 || (f > 0.18 && f < 0.24));
    this.matStrobe.emissiveColor.setAll(on ? 1.6 : 0.08);
    // el cono visible del foco solo existe en el agua (polvo en suspensión), no en el aire
    if (this.view.cono && !this.view._parpadeando) this.view.cono.setEnabled(this.view.lucesOn !== false && this.view.root.position.y < -1.8);
    const navOn = !!estado; this.babor.setEnabled(navOn); this.estribor.setEnabled(navOn); this.strobe.setEnabled(navOn);
  }
}
