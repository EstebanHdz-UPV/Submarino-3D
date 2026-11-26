// Paisaje sonoro sintetizado con WebAudio (sin archivos): oleaje, rumor submarino que se vuelve más grave
// con la profundidad, zumbido eléctrico de los propulsores según el empuje, ping del sonar con eco y crujidos
// del casco por la presión. Solo ambientación: no toca la física. Se activa con el primer clic o tecla.

function ruidoMarron(ac, seg = 4) {
  const n = ac.sampleRate * seg, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  let ult = 0;
  for (let i = 0; i < n; i++) { const b = Math.random() * 2 - 1; ult = (ult + 0.02 * b) / 1.02; d[i] = ult * 3.5; }
  return buf;
}

export class Sonido {
  constructor() {
    this.ac = null; this.activo = false; this.t = 0; this.proxPing = 3; this.proxCrujido = 10;
    try { this.mudo = localStorage.getItem('submarino.mudo') === '1'; } catch { this.mudo = false; }
    const arrancar = () => { this._iniciar(); removeEventListener('pointerdown', arrancar); removeEventListener('keydown', arrancar); };
    addEventListener('pointerdown', arrancar); addEventListener('keydown', arrancar);
  }

  _iniciar() {
    if (this.ac) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const ac = this.ac = new AC();
      this.master = ac.createGain(); this.master.gain.value = this.mudo ? 0 : 0.8;
      const comp = ac.createDynamicsCompressor(); this.master.connect(comp).connect(ac.destination);
      // 1) Mar: ruido marrón filtrado (oleaje arriba, rumor grave abajo)
      const mar = ac.createBufferSource(); mar.buffer = ruidoMarron(ac); mar.loop = true;
      this.marFiltro = ac.createBiquadFilter(); this.marFiltro.type = 'lowpass'; this.marFiltro.frequency.value = 700;
      this.marGain = ac.createGain(); this.marGain.gain.value = 0;
      mar.connect(this.marFiltro).connect(this.marGain).connect(this.master); mar.start();
      // 2) Motor eléctrico: tono grave + armónico + silbido del inversor
      this.motorGain = ac.createGain(); this.motorGain.gain.value = 0;
      const mf = ac.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 900;
      this.o1 = ac.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 48;
      this.o2 = ac.createOscillator(); this.o2.type = 'triangle'; this.o2.frequency.value = 96;
      this.silbido = ac.createOscillator(); this.silbido.type = 'sine'; this.silbido.frequency.value = 900;
      const gs = ac.createGain(); gs.gain.value = 0.06;
      this.o1.connect(mf); this.o2.connect(mf); this.silbido.connect(gs).connect(mf); mf.connect(this.motorGain).connect(this.master);
      this.o1.start(); this.o2.start(); this.silbido.start();
      // 3) Eco del sonar: retardo con realimentación
      this.eco = ac.createDelay(2); this.eco.delayTime.value = 0.42; const fb = ac.createGain(); fb.gain.value = 0.38;
      const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 2200;
      this.eco.connect(ef).connect(fb).connect(this.eco); ef.connect(this.master);
      this.activo = true;
    } catch { this.ac = null; }
  }

  setMudo(b) {
    this.mudo = b; try { localStorage.setItem('submarino.mudo', b ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (this.master) this.master.gain.setTargetAtTime(b ? 0 : 0.8, this.ac.currentTime, 0.1);
  }

  /** Ping del sonar (devuelve true si sonó, para sincronizar la onda visual). */
  ping() {
    if (!this.activo || this.mudo) return;
    const ac = this.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1480, t); o.frequency.exponentialRampToValueAtTime(1380, t + 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(this.master); g.connect(this.eco); o.start(t); o.stop(t + 1);
  }

  /** Crujido del casco: ruido grave filtrado con barrido, intensidad según la profundidad. */
  crujido(k) {
    if (!this.activo || this.mudo) return;
    const ac = this.ac, t = ac.currentTime, src = ac.createBufferSource(); src.buffer = ruidoMarron(ac, 1.5);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 9; bp.frequency.setValueAtTime(70 + Math.random() * 40, t); bp.frequency.exponentialRampToValueAtTime(160 + Math.random() * 120, t + 1.2);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * k, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    src.connect(bp).connect(g).connect(this.master); src.start(t); src.stop(t + 1.5);
  }

  /** Lluvia: ruido filtrado continuo (amortiguado si se oye desde debajo del agua). */
  setLluvia(x, bajoAgua) {
    if (!this.activo) return;
    const ac = this.ac, t = ac.currentTime;
    if (!this.lluviaGain) {
      const src = ac.createBufferSource(); src.buffer = ruidoMarron(ac, 3); src.loop = true;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      this.lluviaFiltro = ac.createBiquadFilter(); this.lluviaFiltro.type = 'lowpass'; this.lluviaFiltro.frequency.value = 7000;
      this.lluviaGain = ac.createGain(); this.lluviaGain.gain.value = 0;
      src.connect(hp).connect(this.lluviaFiltro).connect(this.lluviaGain).connect(this.master); src.start();
    }
    this.lluviaGain.gain.setTargetAtTime(x * 0.5, t, 0.5); this.lluviaFiltro.frequency.setTargetAtTime(bajoAgua ? 600 : 7000, t, 0.3);
  }

  /** Trueno: chasquido y retumbo grave que llega con retraso (velocidad del sonido). */
  trueno(k, retrasoS = 1) {
    if (!this.activo || this.mudo) return;
    const ac = this.ac, t = ac.currentTime + Math.min(4, retrasoS), dur = 4.5;
    const src = ac.createBufferSource(); src.buffer = ruidoMarron(ac, dur);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(90, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * k, t + 0.08); g.gain.exponentialRampToValueAtTime(0.25 * k, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp).connect(g).connect(this.master); src.start(t); src.stop(t + dur);
  }

  /** e: { agua, prof (m, + abajo), empuje (-1..1), sonar (bool), pilotando (bool) } */
  update(dt, e) {
    if (!this.activo) return false;
    this.t += dt;
    const ac = this.ac, t = ac.currentTime, ag = e.agua;
    const bajo = ag && e.prof > 0.6, prof = Math.max(0, e.prof);
    // mar
    const corte = !ag ? 400 : bajo ? Math.max(90, 320 * Math.exp(-prof / 120)) : 900 + 300 * Math.sin(this.t * 0.4);
    const volMar = !ag ? 0.05 : bajo ? 0.32 : 0.28 + 0.12 * Math.max(0, Math.sin(this.t * 0.35));
    this.marFiltro.frequency.setTargetAtTime(corte, t, 0.3); this.marGain.gain.setTargetAtTime(volMar, t, 0.4);
    // motor
    const thr = Math.abs(e.empuje ?? 0);
    this.o1.frequency.setTargetAtTime(42 + 60 * thr, t, 0.25); this.o2.frequency.setTargetAtTime(84 + 120 * thr, t, 0.25); this.silbido.frequency.setTargetAtTime(700 + 1700 * thr, t, 0.3);
    this.motorGain.gain.setTargetAtTime(e.pilotando ? 0.025 + 0.13 * thr : 0, t, 0.25);
    // sonar y crujidos
    let pingo = false;
    if (e.pilotando && bajo && e.sonar) { this.proxPing -= dt; if (this.proxPing <= 0) { this.proxPing = 5; this.ping(); pingo = true; } }
    if (e.pilotando && prof > 70) { this.proxCrujido -= dt * (0.5 + prof / 250); if (this.proxCrujido <= 0) { this.proxCrujido = 7 + Math.random() * 12; this.crujido(Math.min(1, prof / 250)); } }
    return pingo;
  }
}
