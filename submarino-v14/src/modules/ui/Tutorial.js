// Tutorial guiado con voz en español (Web Speech API) y subtítulos.
// Cada paso se narra y espera a que el jugador pulse la tecla indicada (o avanza solo tras un tiempo).
const CLAVE = 'submarino.tutorialVisto';

export const PASOS_TUTORIAL = [
  { texto: 'Bienvenido a bordo, piloto. Soy la asistente de navegación. Te enseñaré a manejar el submarino en un minuto.', espera: 0 },
  { texto: 'Pulsa W para dar empuje hacia delante. Con S frenas o vas en reversa.', teclas: ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'], tecla: 'W' },
  { texto: 'Muy bien. Ahora gira con A y D: el timón y los propulsores laterales te ayudan a virar.', teclas: ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'], tecla: 'A / D' },
  { texto: 'Para descender, pulsa E: los tanques de lastre se llenan de agua. Con Q los vacías y subes.', teclas: ['KeyE', 'KeyQ'], tecla: 'E / Q' },
  { texto: 'En lo profundo no llega la luz del sol. Pulsa L para encender o apagar los focos.', teclas: ['KeyL'], tecla: 'L' },
  { texto: 'Pulsa V para cambiar de cámara. En la vista de proa estás dentro de la cabina, y con F puedes caminar por el interior.', teclas: ['KeyV'], tecla: 'V' },
  { texto: 'Con K cambias el clima: lluvia, niebla, atardecer o tormenta. Con tormenta las olas son mucho más fuertes.', teclas: ['KeyK'], tecla: 'K' },
  { texto: 'El radar marca la posición del Titanic. Cuando estés cerca del pecio, pulsa T para soltar el dron mini NAUTILUS, si lo instalaste en el submarino. Con R regresa solo a su cuna.', espera: 9 },
  { texto: 'Vigila la profundidad y la presión del casco en el panel. Con H ves todos los controles. ¡Buena inmersión!', espera: 6 },
];

export class Tutorial {
  constructor() {
    this.activo = false; this.i = 0; this.t = 0; this.cumplido = false; this.voz = null;
    this.caja = document.createElement('div'); this.caja.id = 'tutorial'; this.caja.hidden = true; this.caja.setAttribute('role', 'status'); this.caja.setAttribute('aria-live', 'polite');
    this.caja.innerHTML = '<div class="tu-cab"><span class="tu-ico">🎧</span><strong>Tutorial de navegación</strong><span class="tu-paso"></span><button type="button" class="tu-saltar">Saltar ✕</button></div><p class="tu-texto"></p><div class="tu-tecla"></div><div class="tu-barra"><i></i></div>';
    this.caja.querySelector('.tu-saltar').addEventListener('click', () => this.terminar());
    document.getElementById('stage')?.append(this.caja);
    this._tecla = (e) => {
      if (!this.activo || e.repeat) return;
      const p = PASOS_TUTORIAL[this.i];
      if (p?.teclas?.includes(e.code) && !this.cumplido) { this.cumplido = true; this.t = 0; this.caja.classList.add('ok'); }
    };
    addEventListener('keydown', this._tecla);
    this._elegirVoz();
    try { speechSynthesis.onvoiceschanged = () => this._elegirVoz(); } catch { /* sin voz */ }
  }
  get visto() { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } }
  _elegirVoz() {
    try {
      const vs = speechSynthesis.getVoices().filter((v) => /^es/i.test(v.lang));
      const pref = (re) => vs.find((v) => re.test(v.name + ' ' + v.lang));
      this.voz = pref(/natural|online|neural/i) ?? pref(/es-MX/i) ?? pref(/es-ES/i) ?? vs[0] ?? null;
    } catch { this.voz = null; }
  }
  _hablar(texto) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texto); u.lang = this.voz?.lang ?? 'es-MX'; if (this.voz) u.voice = this.voz;
      u.rate = 1.02; u.pitch = 1.0; u.volume = 1; speechSynthesis.speak(u);
    } catch { /* el navegador no tiene síntesis de voz: quedan los subtítulos */ }
  }
  iniciar() {
    this.activo = true; this.i = -1; this.caja.hidden = false; this._siguiente();
  }
  _siguiente() {
    this.i++; this.t = 0; this.cumplido = false; this.caja.classList.remove('ok');
    const p = PASOS_TUTORIAL[this.i];
    if (!p) { this.terminar(); return; }
    this.caja.querySelector('.tu-texto').textContent = p.texto;
    this.caja.querySelector('.tu-paso').textContent = `${this.i + 1} / ${PASOS_TUTORIAL.length}`;
    const k = this.caja.querySelector('.tu-tecla'); k.innerHTML = p.tecla ? `Pulsa <kbd>${p.tecla}</kbd>` : ''; k.hidden = !p.tecla;
    this._hablar(p.texto);
  }
  terminar() {
    this.activo = false; this.caja.hidden = true; try { speechSynthesis.cancel(); } catch { /* sin voz */ }
    try { localStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento */ }
  }
  update(dt) {
    if (!this.activo) return;
    const p = PASOS_TUTORIAL[this.i]; if (!p) return;
    this.t += dt;
    let hablando = false; try { hablando = speechSynthesis.speaking; } catch { /* sin voz */ }
    // paso con tecla: avanza 0,8 s después de cumplirlo; si no se cumple, a los 25 s
    // paso narrado: avanza cuando termina la voz (y al menos `espera` segundos)
    const dur = p.teclas ? (this.cumplido ? 0.8 : 25) : Math.max(p.espera || 4, 2);
    const listo = p.teclas ? this.t >= dur && (!hablando || this.cumplido) : this.t >= dur && !hablando;
    this.caja.querySelector('.tu-barra i').style.width = `${Math.min(100, (this.t / dur) * 100)}%`;
    if (listo) this._siguiente();
  }
}
