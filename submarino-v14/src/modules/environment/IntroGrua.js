// Botadura cinematográfica al iniciar el pilotaje: la grúa de la plataforma gira con el submarino colgado,
// lo baja hacia el mar, lo suelta, cae, salpica y se estabiliza en la superficie. Después empieza la física.
// Espacio / Enter / Esc o el botón «Saltar» la terminan al instante.
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a, b, t) => a + (b - a) * t;

export class IntroGrua {
  constructor(sm, view, plataforma, salpicadura) {
    this.sm = sm; this.view = view; this.plat = plataforma; this.salp = salpicadura;
    this.activa = false;
    // Capa de cine: bandas negras, rótulo y botón de saltar.
    const capa = document.createElement('div');
    capa.id = 'intro-cine'; capa.hidden = true;
    capa.innerHTML = `<div class="ic-banda ic-arriba"></div><div class="ic-banda ic-abajo"></div>
      <div class="ic-rotulo"><small>PLATAFORMA ATLAS-7 · GOLFO DE MÉXICO</small><b>Botadura del submarino</b><span id="ic-fase">Grúa en maniobra</span></div>
      <button type="button" class="ic-saltar">Saltar ⏭ (Espacio)</button>`;
    document.getElementById('stage')?.append(capa);
    capa.querySelector('.ic-saltar').addEventListener('click', (e) => { e.currentTarget.blur(); this.saltar(); });
    addEventListener('keydown', (e) => { if (this.activa && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); this.saltar(); } });
    this.capa = capa; this.txtFase = capa.querySelector('#ic-fase');
  }

  /** Inicia la secuencia. yFinal = altura de equilibrio (y de Babylon) donde arranca la física; onFin al terminar. */
  start(yFinal, onFin) {
    const B = BABYLON, v = this.view;
    this.onFin = onFin; this.yFinal = yFinal; this.t = 0; this.plano = null; this.lenta = 0; this.fase = 'giro'; this.vel = 0; this.tAgua = 0; this.sacudida = 0;
    // tamaño del submarino (ejes del casco) para eslingas, salpicadura y cámara
    let lo = new B.Vector3(-1, -1, -3), hi = new B.Vector3(1, 1, 3);
    for (const n of v.nodos.values()) { const b = v._cajaLocal(n); if (b) { lo = B.Vector3.Minimize(lo, b.lo); hi = B.Vector3.Maximize(hi, b.hi); } }
    this.lo = lo; this.hi = hi; this.largo = hi.z - lo.z;
    const casco = v.nodos.get('casco'); const bc = casco ? v._cajaLocal(casco) : null;
    this.techo = bc ? bc.hi.y : hi.y;
    // maniobra de la grúa: empieza girada hacia +Z (junto a la plataforma) y termina sobre (0, 0)
    const p = this.plat, fin = p.apuntarA(0, 0);
    this.yaw0 = fin.yaw - 1.0; this.yaw1 = fin.yaw; this.elev0 = fin.elev + 0.12; this.elev1 = fin.elev;
    this.yCuelga = 21; this.yBaja = 6.5;
    p.setEnabled(true);
    this.activa = true; this.capa.hidden = false; this.capa.classList.remove('ic-fuera');
    // cámara cinematográfica
    const cam = this.sm.arc; this.sm.scene.activeCamera = cam; cam.detachControl();
    cam.lowerRadiusLimit = 2; cam.upperRadiusLimit = 200;
    this.camAlpha = 0.45; this._aplicar(0); // cámara del lado del mar abierto: la plataforma queda de fondo
  }

  /** Posición/orientación del submarino colgado de la grúa. */
  _colgar(yaw, elev, ySub, balanceo) {
    const B = BABYLON, p = this.plat, v = this.view;
    const tipY = p.alturaPunta(elev);
    const cable = Math.max(2, tipY - 2.1 - (ySub + this.techo + Math.max(3, this.largo * 0.55)));
    p.setPose(yaw, elev, cable);
    const ojo = p.ojoGancho;
    v.root.position.set(ojo.x + balanceo.x, ySub, ojo.z + balanceo.z);
    v.root.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(balanceo.yaw, balanceo.pitch, balanceo.roll);
    v.root.computeWorldMatrix(true);
    const W = v.root.getWorldMatrix(), zA = this.lo.z + this.largo * 0.22, zB = this.hi.z - this.largo * 0.22;
    p.setEslingas([B.Vector3.TransformCoordinates(new B.Vector3(0, this.techo, zA), W), B.Vector3.TransformCoordinates(new B.Vector3(0, this.techo, zB), W)]);
  }

  _aplicar(dt) {
    const p = this.plat, v = this.view, t = this.t;
    const osc = { x: Math.sin(t * 1.3) * 0.35, z: Math.cos(t * 1.1) * 0.25, yaw: Math.sin(t * 0.7) * 0.06, pitch: Math.sin(t * 1.3) * 0.03, roll: Math.sin(t * 1.1 + 1) * 0.04 };
    if (this.fase === 'giro') {
      const k = ease(t / 5);
      osc.yaw += (1 - k) * -0.25;
      this._colgar(lerp(this.yaw0, this.yaw1, k), lerp(this.elev0, this.elev1, k), this.yCuelga, osc);
      if (t >= 5) { this.fase = 'bajar'; this.t0 = t; this.txtFase.textContent = 'Arriando el submarino'; }
    } else if (this.fase === 'bajar') {
      const k = ease((t - this.t0) / 3.2), amort = 1 - k * 0.7;
      this._colgar(this.yaw1, this.elev1, lerp(this.yCuelga, this.yBaja, k), { x: osc.x * amort, z: osc.z * amort, yaw: osc.yaw * amort, pitch: osc.pitch * amort, roll: osc.roll * amort });
      if (t - this.t0 >= 3.6) { this.fase = 'caida'; this.txtFase.textContent = '¡Gancho liberado!'; p.setEslingas(null); this.cable = p.cable; this.pitch = 0; }
    } else if (this.fase === 'caida' || this.fase === 'agua') {
      // el gancho sube libre
      this.cable = Math.max(4, this.cable - dt * 4); p.setPose(this.yaw1, this.elev1, this.cable);
      const pos = v.root.position;
      if (this.fase === 'caida') {
        this.vel -= 9.81 * dt; pos.y += this.vel * dt; this.pitch = Math.min(0.12, this.pitch + dt * 0.08);
        if (pos.y + this.lo.y <= 0.3) {
          this.fase = 'agua'; this.txtFase.textContent = 'Amerizaje';
          this.salp.play(pos.clone(), Math.max(2, this.largo / 2), Math.abs(this.vel));
          this.sacudida = 1; this.lenta = 1.1;
        }
      } else {
        // en el agua: el empuje y el arrastre lo frenan y lo devuelven a la flotación de equilibrio
        this.tAgua += dt;
        const a = -2.0 * (pos.y - this.yFinal) - 1.9 * this.vel;
        this.vel += a * dt; pos.y += this.vel * dt; this.pitch *= Math.exp(-dt * 1.2);
        if (this.tAgua > 1.2) this.txtFase.textContent = 'Submarino a flote · tomando el control';
        if ((this.tAgua > 4.5 && Math.abs(this.vel) < 0.35 && Math.abs(pos.y - this.yFinal) < 0.4) || this.tAgua > 7) { this._fin(); return; }
      }
      v.root.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(0, this.pitch, Math.sin(this.t * 2) * 0.03 * Math.exp(-this.tAgua));
    }
    this._camara(dt);
  }

  // Cámara de cine: varios planos con cortes (general, contrapicado del gancho, lateral, impacto a ras de agua
  // a cámara lenta y plano final), con profundidad de campo enfocada en el submarino.
  _camara(dt) {
    const cam = this.sm.arc, pos = this.view.root.position, t = this.t;
    let plano;
    if (this.fase === 'giro') plano = t < 2.6 ? 'general' : 'gancho';
    else if (this.fase === 'bajar') plano = 'lateral';
    else if (this.fase === 'caida') plano = 'impacto';
    else plano = this.tAgua < 2.4 ? 'impacto' : 'final';
    let corte = t < 0.05;
    if (plano !== this.plano) {
      corte = true; this.plano = plano;
      if (plano === 'gancho') this.alphaPlano = this.camAlpha + 2.2;
      if (plano === 'lateral') this.camAlpha = this.camAlpha + 0.4;
      if (plano === 'impacto') this.alphaPlano = this.camAlpha + 1.25;
      if (plano === 'final') this.camAlpha = this.alphaPlano - 0.6;
      if (t > 0.05) { this.capa.classList.remove('ic-corte'); void this.capa.offsetWidth; this.capa.classList.add('ic-corte'); }
    }
    let radio, beta, alpha, objetivo = pos.clone(), fStop = 4;
    if (plano === 'general') { radio = lerp(42, 32, ease(t / 2.6)); beta = 1.2; this.camAlpha += dt * 0.07; alpha = this.camAlpha; objetivo.y += 3; fStop = 5.6; }
    else if (plano === 'gancho') { radio = 12; beta = 1.78; this.alphaPlano += dt * 0.1; alpha = this.alphaPlano; objetivo.y += this.techo * 0.6; fStop = 2.0; }
    else if (plano === 'lateral') { radio = 22; beta = lerp(1.2, 1.4, ease((t - this.t0) / 3.2)); this.camAlpha += dt * 0.05; alpha = this.camAlpha; objetivo.y += 2; fStop = 2.8; }
    else if (plano === 'impacto') { radio = 15; beta = 1.5; this.alphaPlano += dt * 0.03; alpha = this.alphaPlano; fStop = 1.8; }
    else { radio = lerp(15, 11, ease((this.tAgua - 2.4) / 3)); beta = lerp(1.47, 1.32, ease((this.tAgua - 2.4) / 3)); this.camAlpha += dt * 0.09; alpha = this.camAlpha; fStop = 3.2; }
    this.sacudida = Math.max(0, this.sacudida - dt * 0.9);
    const s = this.sacudida * this.sacudida * 0.6;
    objetivo.addInPlaceFromFloats((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    const k = corte ? 1 : Math.min(1, dt * 3);
    cam.target = BABYLON.Vector3.Lerp(cam.target, objetivo, k);
    cam.radius += (radio - cam.radius) * k;
    cam.beta += (beta - cam.beta) * k;
    cam.alpha = alpha;
    // profundidad de campo: foco en el submarino, fondo desenfocado (solo durante la intro)
    const dof = this.visuals?.pipe;
    if (dof && this.visuals.nivel < 2) {
      if (!dof.depthOfFieldEnabled) { dof.depthOfFieldEnabled = true; dof.depthOfFieldBlurLevel = BABYLON.DepthOfFieldEffectBlurLevel.Medium; }
      const f = dof.depthOfField; f.focalLength = 55; f.fStop += (fStop - f.fStop) * k; f.focusDistance = cam.radius * 1000;
    }
  }
  _quitarDof() { const p = this.visuals?.pipe; if (p?.depthOfFieldEnabled) p.depthOfFieldEnabled = false; }

  update(dt) {
    if (!this.activa) return false;
    // cámara lenta un instante al tocar el agua
    const esc = this.lenta > 0 ? 0.3 : 1; this.lenta = (this.lenta ?? 0) - dt;
    this.t += Math.min(dt, 0.05) * esc;
    this._aplicar(Math.min(dt, 0.05) * esc);
    return this.activa;
  }

  saltar() {
    if (!this.activa) return;
    if (this.fase !== 'agua') { this.plat.setEslingas(null); this.salp.play(new BABYLON.Vector3(0, 0, 0), Math.max(2, this.largo / 2), 9); }
    this._fin();
  }

  _fin() {
    if (!this.activa) return;
    this.activa = false; this.plat.setEslingas(null); this._quitarDof();
    this.plat.setPose(this.yaw1, this.elev1 + 0.2, 6);
    this.capa.classList.add('ic-fuera'); setTimeout(() => { if (!this.activa) this.capa.hidden = true; }, 600);
    this.onFin?.();
  }

  /** Cancela sin llamar a onFin (al detener el pilotaje a mitad). */
  cancelar() { this.activa = false; this.capa.hidden = true; this.plat.setEslingas(null); this._quitarDof(); }
}
