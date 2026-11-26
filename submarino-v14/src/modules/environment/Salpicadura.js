// Salpicadura al caer el submarino al mar: gotas balísticas, corona de agua, neblina, anillo de espuma que se
// expande sobre la superficie, burbujas bajo el agua y un golpe de sonido sintetizado. Solo visual/sonoro.
const V = (x, y, z) => new BABYLON.Vector3(x, y, z);

function texRadial(scene, nombre, paradas, n = 64) {
  const B = BABYLON, tx = new B.DynamicTexture(nombre, n, scene, true), c = tx.getContext();
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [o, col] of paradas) g.addColorStop(o, col);
  c.fillStyle = g; c.fillRect(0, 0, n, n); tx.update(); tx.hasAlpha = true; return tx;
}

export class Salpicadura {
  constructor(sm) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.scene = scene; this.activos = [];
    this.texGota = texRadial(scene, 'tex-gota', [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(235,248,255,0.85)'], [1, 'rgba(220,240,255,0)']]);
    this.texNiebla = texRadial(scene, 'tex-niebla', [[0, 'rgba(255,255,255,0.6)'], [0.6, 'rgba(240,248,255,0.25)'], [1, 'rgba(240,248,255,0)']]);
    this.texBurbuja = texRadial(scene, 'tex-burbuja', [[0, 'rgba(255,255,255,0.05)'], [0.62, 'rgba(255,255,255,0.12)'], [0.8, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);

    // Anillo de espuma (textura con ruido) que se abre sobre el agua.
    const N = 512, ta = new B.DynamicTexture('tex-espuma-anillo', N, scene, true), c = ta.getContext();
    const img = c.createImageData(N, N);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ruido = new Float32Array(64 * 64).map(() => rnd());
    const rv = (x, y) => { const i = Math.floor(x) & 63, j = Math.floor(y) & 63, fx = x - Math.floor(x), fy = y - Math.floor(y), a = ruido[j * 64 + i], b = ruido[j * 64 + ((i + 1) & 63)], cc = ruido[((j + 1) & 63) * 64 + i], d = ruido[((j + 1) & 63) * 64 + ((i + 1) & 63)]; return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + d) * fx * fy; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x / N - 0.5, dy = y / N - 0.5, r = Math.hypot(dx, dy) * 2;
      const n = rv(x / 9, y / 9) * 0.6 + rv(x / 3.5, y / 3.5) * 0.4;
      const anillo = Math.exp(-(((r - 0.8) / 0.12) ** 2)) * 1.0 + Math.max(0, 1 - r / 0.75) * 0.55;
      const a = Math.max(0, Math.min(1, (anillo * (0.35 + n * 0.9)) - 0.12)) * (r < 1 ? 1 : 0);
      const k = (y * N + x) * 4; img.data[k] = 245; img.data[k + 1] = 250; img.data[k + 2] = 252; img.data[k + 3] = a * 255;
    }
    c.putImageData(img, 0, 0); ta.update(); ta.hasAlpha = true;
    const matA = new B.StandardMaterial('mat-espuma-anillo', scene);
    matA.diffuseTexture = ta; matA.opacityTexture = ta; matA.emissiveColor = new B.Color3(0.55, 0.6, 0.62); matA.specularColor = B.Color3.Black(); matA.backFaceCulling = false; matA.disableDepthWrite = true;
    this.anillo = B.MeshBuilder.CreateGround('espuma-anillo', { width: 1, height: 1 }, scene); this.anillo.material = matA; this.anillo.isPickable = false; this.anillo.setEnabled(false);
    this.matAnillo = matA;

    // Corona: lámina de agua cilíndrica que sube, se abre y cae.
    const tc = new B.DynamicTexture('tex-corona', { width: 256, height: 256 }, scene, true), cc = tc.getContext();
    for (let x = 0; x < 256; x++) { // columnas de agua irregulares con borde superior roto
      const top = 40 + Math.sin(x * 0.31) * 18 + Math.sin(x * 0.11 + 1) * 22 + rnd() * 20;
      const g = cc.createLinearGradient(0, 256, 0, top);
      g.addColorStop(0, 'rgba(230,245,250,0.0)'); g.addColorStop(0.15, 'rgba(230,245,250,0.75)'); g.addColorStop(0.85, 'rgba(250,252,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      cc.fillStyle = g; cc.fillRect(x, top, 1, 256 - top);
    }
    tc.update(); tc.hasAlpha = true;
    const matC = new B.StandardMaterial('mat-corona', scene);
    matC.diffuseTexture = tc; matC.opacityTexture = tc; matC.emissiveColor = new B.Color3(0.5, 0.56, 0.6); matC.specularColor = new B.Color3(0.4, 0.4, 0.4); matC.backFaceCulling = false; matC.disableDepthWrite = true;
    this.corona = B.MeshBuilder.CreateCylinder('corona', { height: 1, diameterTop: 1.35, diameterBottom: 1, tessellation: 48, cap: B.Mesh.NO_CAP }, scene);
    this.corona.material = matC; this.corona.isPickable = false; this.corona.setEnabled(false); this.matCorona = matC;
  }

  /** Sistemas de partículas reutilizables (crearlos en mitad de la animación provocaba un tirón al compilarlos). */
  _sistema(nombre, capacidad, tex) {
    this._ps ??= {};
    let ps = this._ps[nombre];
    if (!ps) { ps = new BABYLON.ParticleSystem(nombre, capacidad, this.scene); ps.particleTexture = tex; ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD; this._ps[nombre] = ps; }
    else { ps.stop(); ps.reset(); }
    ps.disposeOnStop = false; ps.targetStopDuration = 0.3; ps.emitRate = 0; ps.manualEmitCount = -1;
    return ps;
  }
  /** Crea y compila todo por adelantado (fuera de la vista), para que la primera salpicadura no trabe. */
  precalentar() {
    this.play(new BABYLON.Vector3(0, -2000, 0), 1, 1, true);
    this.corona.setEnabled(true); this.anillo.setEnabled(true); this.corona.position.y = -2000; this.anillo.position.y = -2000;
  }

  /** Lanza la salpicadura en `pos` (sobre la superficie). `escala` ~ tamaño del submarino (m); `v` velocidad de impacto (m/s). */
  play(pos, escala = 3, v = 12, silencio = false) {
    const B = BABYLON, k = Math.min(1.6, Math.max(0.6, v / 12)) * Math.max(0.7, escala / 3);
    const sup = V(pos.x, 0.05, pos.z);
    // 1) Gotas: chorros balísticos hacia arriba y afuera.
    const gotas = this._sistema('salpicadura-gotas', 2600, this.texGota);
    gotas.emitter = sup.clone(); gotas.minEmitBox = V(-escala * 0.5, 0, -escala * 0.9); gotas.maxEmitBox = V(escala * 0.5, 0.4, escala * 0.9);
    gotas.direction1 = V(-1.1, 2.6, -1.1); gotas.direction2 = V(1.1, 4.2, 1.1); gotas.minEmitPower = 2.5 * k; gotas.maxEmitPower = 6.5 * k;
    gotas.gravity = V(0, -9.81, 0); gotas.minLifeTime = 1.0; gotas.maxLifeTime = 2.8; gotas.minSize = 0.08; gotas.maxSize = 0.5 * k;
    gotas.color1 = new B.Color4(1, 1, 1, 0.95); gotas.color2 = new B.Color4(0.85, 0.94, 1, 0.8); gotas.colorDead = new B.Color4(0.85, 0.94, 1, 0);
    gotas.manualEmitCount = Math.round(2200 * Math.min(1.2, k)); gotas.updateSpeed = 0.016; gotas.start();
    // 2) Neblina de agua pulverizada.
    const niebla = this._sistema('salpicadura-niebla', 260, this.texNiebla);
    niebla.emitter = sup.add(V(0, 1.2, 0)); niebla.minEmitBox = V(-escala, 0, -escala * 1.2); niebla.maxEmitBox = V(escala, 2, escala * 1.2);
    niebla.direction1 = V(-1, 1.5, -1); niebla.direction2 = V(1, 3, 1); niebla.minEmitPower = 1; niebla.maxEmitPower = 3.5 * k;
    niebla.gravity = V(0.6, -0.6, 0.2); niebla.minLifeTime = 2; niebla.maxLifeTime = 4.5; niebla.minSize = 2.5; niebla.maxSize = 7 * k;
    niebla.color1 = new B.Color4(1, 1, 1, 0.38); niebla.color2 = new B.Color4(0.9, 0.95, 1, 0.28); niebla.colorDead = new B.Color4(0.9, 0.95, 1, 0);
    niebla.minAngularSpeed = -0.6; niebla.maxAngularSpeed = 0.6; niebla.manualEmitCount = 200; niebla.start();
    // 3) Burbujas: la estela de aire que arrastra el casco al hundirse.
    const burb = this._sistema('salpicadura-burbujas', 1400, this.texBurbuja);
    burb.emitter = V(pos.x, -2.5, pos.z); burb.minEmitBox = V(-escala * 0.6, -2.5, -escala); burb.maxEmitBox = V(escala * 0.6, 1.5, escala);
    burb.direction1 = V(-0.4, 0.5, -0.4); burb.direction2 = V(0.4, 1.4, 0.4); burb.minEmitPower = 0.5; burb.maxEmitPower = 2;
    burb.gravity = V(0, 2.8, 0); burb.minLifeTime = 1.2; burb.maxLifeTime = 3.4; burb.minSize = 0.04; burb.maxSize = 0.32;
    burb.color1 = new B.Color4(0.85, 0.95, 1, 0.9); burb.color2 = new B.Color4(0.7, 0.9, 1, 0.7); burb.colorDead = new B.Color4(0.7, 0.9, 1, 0);
    burb.emitRate = 900; burb.targetStopDuration = 1.6; burb.start();
    // 4) Corona y anillo de espuma.
    this.corona.position.copyFrom(sup); this.corona.setEnabled(true);
    this.anillo.position.set(pos.x, 0.12, pos.z); this.anillo.setEnabled(true);
    this.activos.push({ t: 0, escala: escala * 1.1, k });
    if (!silencio) this._sonido(k);
  }

  /** Golpe de agua sintetizado con WebAudio (ruido filtrado con envolvente). */
  _sonido(k) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ac ??= new AC(); const ac = this.ac; if (ac.state === 'suspended') ac.resume();
      const dur = 2.6, buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const t = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-t * 2.2) * 0.9 + Math.exp(-t * 14) * 0.6); }
      const src = ac.createBufferSource(); src.buffer = buf;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200, ac.currentTime); lp.frequency.exponentialRampToValueAtTime(380, ac.currentTime + dur);
      const golpe = ac.createOscillator(); golpe.type = 'sine'; golpe.frequency.setValueAtTime(95, ac.currentTime); golpe.frequency.exponentialRampToValueAtTime(32, ac.currentTime + 0.5);
      const gG = ac.createGain(); gG.gain.setValueAtTime(0.55 * k, ac.currentTime); gG.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.6);
      const g = ac.createGain(); g.gain.value = 0.45 * Math.min(1.2, k);
      src.connect(lp).connect(g).connect(ac.destination); golpe.connect(gG).connect(ac.destination);
      src.start(); golpe.start(); golpe.stop(ac.currentTime + 0.7);
    } catch { /* sin audio */ }
  }

  update(dt) {
    for (const a of this.activos) {
      a.t += dt;
      // corona: sube rápido, se abre y cae en ~1,8 s
      const tc = a.t / 1.8;
      if (tc < 1) {
        const alto = Math.sin(Math.min(1, tc * 1.6) * Math.PI * 0.5) * (1 - tc * tc) * 7 * a.k;
        const r = a.escala * (0.9 + tc * 1.8);
        this.corona.scaling.set(r * 2, Math.max(0.01, alto), r * 2); this.corona.position.y = alto / 2;
        this.matCorona.alpha = 1 - tc * tc;
      } else this.corona.setEnabled(false);
      // anillo: se expande y se desvanece en ~9 s
      const ta = a.t / 9;
      if (ta < 1) {
        const r = a.escala * (1.4 + 9 * Math.sqrt(ta));
        this.anillo.scaling.set(r * 2, 1, r * 2); this.matAnillo.alpha = 0.75 * (1 - ta) ** 1.5 * Math.min(1, a.t * 4);
      } else this.anillo.setEnabled(false);
    }
    this.activos = this.activos.filter((a) => a.t < 9);
  }

  reset() { this.activos = []; this.corona.setEnabled(false); this.anillo.setEnabled(false); for (const ps of Object.values(this._ps ?? {})) { ps.stop(); ps.reset(); } }
}
