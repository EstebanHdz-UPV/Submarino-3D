// HUD del piloto dibujado con Canvas 2D nativo (+ iconos SVG): brújula, profundidad, inclinación, batería y alertas.
import { dibujarIcono } from './Icons.js';
import { Sonar } from './Sonar.js';
import { lecturaSonar, textoSonar, ESTADO_SONAR } from './SonarLectura.js';
import { KN } from '../../core/Units.js';
import { instrumentosPorDefecto, nivelesInstrumentos, chipsVisibles } from './HudConfig.js';

const AZUL = '#cfe3ff', TENUE = '#8fa8c8';

export class Hud {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.sonar = new Sonar(); this.w = 0; this.h = 0; this._ultimoDibujo = 0; this.instrumentos = instrumentosPorDefecto(); this.reservas = []; }
  /** Baja y hasta quedar bajo cualquier rectángulo reservado (botones DOM) que cruce la caja x,y,w,h. */
  _despejar(x, y, w, h) {
    for (let i = 0; i < 6; i++) {
      const r = (this.reservas || []).find((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y);
      if (!r) break;
      y = r.y + r.h + 6;
    }
    return y;
  }
  /** Instrumentos visibles (ver HudConfig). Fuerza redibujo inmediato. */
  setInstrumentos(i) { this.instrumentos = { ...instrumentosPorDefecto(), ...i }; this._ultimoDibujo = 0; }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5), r = this.canvas.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return;
    this.w = r.width; this.h = r.height; this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._ultimoDibujo = 0;
  }
  limpiar() { this.g.clearRect(0, 0, this.w, this.h); this._ultimoDibujo = 0; }

  /** Alertas activas a partir del estado. */
  static alertas(s, stats) {
    const a = [];
    if (s.colapsado) a.push({ nivel: 'critica', texto: 'COLAPSO ESTRUCTURAL' });
    else if (stats.profundidadDisenoM > 0 && s.depthM > stats.profundidadDisenoM) a.push({ nivel: 'critica', texto: 'PROFUNDIDAD CRÍTICA' });
    else if (stats.profundidadDisenoM > 0 && s.depthM > stats.alertaProfundidadFrac * stats.profundidadDisenoM) a.push({ nivel: 'aviso', texto: 'Cerca de la profundidad de diseño' });
    if (!s.powered) a.push({ nivel: 'critica', texto: 'SIN ENERGÍA' });
    else if (s.soc < 0.2) a.push({ nivel: 'aviso', texto: 'Batería baja' });
    if (s.floodKg > 1) a.push({ nivel: 'critica', texto: 'INUNDACIÓN' });
    return a;
  }

  dibujar(s, stats, ctx) {
    const ahora = performance.now();
    if (ahora - this._ultimoDibujo < 50) return; // ~20 Hz: fluido a la vista y ahorra CPU en laptops
    this._ultimoDibujo = ahora;
    const g = this.g; this.limpiar(); this._ultimoDibujo = ahora;
    if (!ctx.mostrarDatos) return;
    const inst = this.instrumentos;
    this._estado(g, s, stats);
    this._alertas(g, Hud.alertas(s, stats));
    const base = this.h - 84, esc = Math.min(1, this.w / 760);
    // los instrumentos grandes se empaquetan de izquierda a derecha sin dejar huecos
    let slot = 0; const cx = () => 80 * esc + 14 + 124 * esc * slot++;
    if (inst.horizonte) this._horizonte(g, cx(), base, 56 * esc, s.pitchDeg, s.rollDeg);
    if (inst.brujula) this._brujula(g, cx(), base, 56 * esc, s.headingDeg);
    if (inst.escalaProfundidad) this._profundidad(g, cx() - 80 * esc, base - 70 * esc, 18, 140 * esc, s.depthM, stats);
    if (inst.sonar && this.w > 620) this._lecturaSonar(g, this.w - 80 * esc - 14, base - 62 * esc - 8, ctx.sonar, stats.alcanceSonarM || 0);
    if (inst.sonar && this.w > 620) this.sonar.dibujar(g, this.w - 80 * esc - 14, base, 62 * esc, { ...ctx.sonar, activo: stats.alcanceSonarM > 0, alcanceM: stats.alcanceSonarM || 100 });
  }

  /** Chip con valor, unidad y, si no es normal, etiqueta de texto (AVISO/CRÍTICO) además del color. */
  _chip(g, x, y, icono, texto, nivel) {
    const color = nivel?.id === 'critico' ? '#ff7a6a' : nivel?.id === 'aviso' ? '#ffb020' : AZUL;
    g.fillStyle = 'rgba(6,20,40,.72)'; g.beginPath(); g.roundRect(x, y, 168, 28, 8); g.fill();
    if (nivel?.id && nivel.id !== 'normal') { g.strokeStyle = color; g.lineWidth = 1.5; g.stroke(); }
    dibujarIcono(g, icono, x + 6, y + 4, 20, 20);
    g.fillStyle = color; g.font = '600 13px system-ui'; g.textAlign = 'left'; g.fillText(texto, x + 32, y + 19);
    if (nivel?.texto) { g.font = '700 9px system-ui'; g.textAlign = 'right'; g.fillText(nivel.texto, x + 162, y + 18); g.textAlign = 'left'; }
  }
  _estado(g, s, stats) {
    const niv = nivelesInstrumentos(s, stats);
    const filas = {
      bateria: () => ['bateria', `${(s.soc * 100).toFixed(0)} %  ${Math.round(s.energyWh / 10) / 100} kWh`],
      velocidad: () => ['velocidad', `${(s.forwardMs / KN).toFixed(1)} nudos`],
      profundidad: () => ['profundidad', `${s.depthM.toFixed(1)} m`],
      presion: () => ['presion', `${s.pressureAtm.toFixed(1)} atm`],
      motor: () => ['motor', `${(s.throttle * 100).toFixed(0)} %  ${(s.powerW / 1000).toFixed(1)} kW`]
    };
    let y = this._despejar(12, 12, 168, 28);
    for (const id of chipsVisibles(this.instrumentos)) {
      if (id === 'lastre') {
        const n = niv.lastre, color = n.id === 'critico' ? '#ff7a6a' : TENUE;
        g.fillStyle = 'rgba(6,20,40,.72)'; g.beginPath(); g.roundRect(12, y, 168, 28, 8); g.fill();
        if (n.id !== 'normal') { g.strokeStyle = color; g.lineWidth = 1.5; g.stroke(); }
        g.fillStyle = color; g.font = '11px system-ui'; g.textAlign = 'left'; g.fillText('Lastre', 20, y + 18);
        g.fillStyle = 'rgba(160,190,230,.25)'; g.fillRect(62, y + 10, 70, 8); g.fillStyle = '#4da3ff'; g.fillRect(62, y + 10, 70 * s.ballastFill, 8);
        g.fillStyle = AZUL; g.font = '600 11px system-ui'; g.fillText(`${(s.ballastFill * 100).toFixed(0)} %`, 138, y + 18);
        if (n.texto) { g.fillStyle = color; g.font = '700 9px system-ui'; g.textAlign = 'right'; g.fillText(n.texto, 174, y + 8); g.textAlign = 'left'; }
      } else this._chip(g, 12, y, ...filas[id](), niv[id]);
      y = this._despejar(12, y + 34, 168, 28);
    }
  }
  _lecturaSonar(g, cx, yBase, so, alcance) {
    if (!so?.posB) return;
    const l = lecturaSonar({ x: so.posB.x, z: so.posB.z }, so.headingRad, alcance, so.marcadores);
    const lineas = textoSonar(l), color = l.estado === ESTADO_SONAR.ACTIVO ? '#6cf0a8' : l.estado === ESTADO_SONAR.SIN_SENAL ? '#ffcf5a' : '#ff8a7a';
    g.save(); g.font = '600 11px system-ui'; g.textAlign = 'center';
    const w = Math.max(...lineas.map((t) => g.measureText(t).width)) + 16, h = 6 + 15 * lineas.length;
    const x = Math.min(this.w - w - 6, Math.max(6, cx - w / 2)), y = yBase - h;
    g.fillStyle = 'rgba(5,25,20,.82)'; g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill(); g.stroke();
    g.fillStyle = color; lineas.forEach((t, i) => g.fillText(t, x + w / 2, y + 15 + 15 * i));
    g.restore();
  }
  _alertas(g, lista) {
    let y = 14;
    for (const a of lista) {
      const w = 250, x = this.w / 2 - w / 2;
      y = this._despejar(x, y, w, 30);
      g.fillStyle = a.nivel === 'critica' ? 'rgba(120,10,10,.85)' : 'rgba(110,70,0,.85)'; g.beginPath(); g.roundRect(x, y, w, 30, 8); g.fill();
      dibujarIcono(g, 'alerta', x + 8, y + 5, 20, 20);
      g.fillStyle = '#fff'; g.font = '700 13px system-ui'; g.textAlign = 'left'; g.fillText(a.texto, x + 36, y + 20);
      y += 36;
    }
  }
  _horizonte(g, cx, cy, r, pitch, roll) {
    g.save(); g.translate(cx, cy); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
    g.rotate(-roll * Math.PI / 180);
    const off = Math.max(-r * 1.2, Math.min(r * 1.2, pitch * r / 30));
    g.fillStyle = '#2c7fb8'; g.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
    g.fillStyle = '#6b4a2a'; g.fillRect(-r * 2, off, r * 4, r * 2);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-r, off); g.lineTo(r, off); g.stroke();
    for (const p of [-20, -10, 10, 20]) { const yy = off - p * r / 30; g.beginPath(); g.moveTo(-r * 0.25, yy); g.lineTo(r * 0.25, yy); g.stroke(); }
    g.restore();
    g.strokeStyle = AZUL; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffd24d'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - r * 0.5, cy); g.lineTo(cx - r * 0.15, cy); g.moveTo(cx + r * 0.15, cy); g.lineTo(cx + r * 0.5, cy); g.stroke();
    g.fillStyle = TENUE; g.font = '10px system-ui'; g.textAlign = 'center'; g.fillText(`${pitch.toFixed(0)}° / ${roll.toFixed(0)}°`, cx, cy + r + 13);
  }
  _brujula(g, cx, cy, r, rumbo) {
    g.save(); g.translate(cx, cy);
    g.fillStyle = 'rgba(6,20,40,.78)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = AZUL; g.lineWidth = 2; g.stroke();
    g.rotate(-rumbo * Math.PI / 180); // el norte (eje +x del mundo) queda donde corresponde
    for (let a = 0; a < 360; a += 30) {
      g.save(); g.rotate(a * Math.PI / 180); g.strokeStyle = TENUE; g.beginPath(); g.moveTo(0, -r + 3); g.lineTo(0, -r + (a % 90 === 0 ? 11 : 7)); g.stroke(); g.restore();
    }
    g.fillStyle = AZUL; g.font = '700 11px system-ui'; g.textAlign = 'center';
    g.fillText('0°', 0, -r + 24); g.fillText('90°', r - 18, 4); g.fillText('180°', 0, r - 14); g.fillText('270°', -r + 18, 4);
    g.restore();
    g.fillStyle = '#ffd24d'; g.beginPath(); g.moveTo(cx, cy - r - 2); g.lineTo(cx - 6, cy - r + 10); g.lineTo(cx + 6, cy - r + 10); g.fill();
    g.fillStyle = AZUL; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText(`${rumbo.toFixed(0)}°`, cx, cy + 5);
  }
  _profundidad(g, x, y, w, hgt, d, stats) {
    const max = Math.max(50, (stats.profundidadColapsoM || 100) * 1.05);
    g.fillStyle = 'rgba(6,20,40,.78)'; g.beginPath(); g.roundRect(x - 8, y - 14, w + 62, hgt + 34, 8); g.fill();
    g.fillStyle = 'rgba(160,190,230,.25)'; g.fillRect(x, y, w, hgt);
    const yy = (m) => y + Math.min(1, m / max) * hgt;
    g.fillStyle = 'rgba(255,176,32,.5)'; g.fillRect(x, yy(stats.profundidadDisenoM), w, hgt - (yy(stats.profundidadDisenoM) - y));
    g.fillStyle = 'rgba(255,60,60,.7)'; g.fillRect(x, yy(stats.profundidadColapsoM), w, hgt - (yy(stats.profundidadColapsoM) - y));
    g.fillStyle = '#4da3ff'; g.fillRect(x - 4, yy(d) - 2, w + 8, 4);
    g.fillStyle = AZUL; g.font = '700 12px system-ui'; g.textAlign = 'left'; g.fillText(`${d.toFixed(0)} m`, x + w + 8, Math.min(y + hgt - 14, Math.max(y + 22, yy(d) + 4)));
    g.fillStyle = TENUE; g.font = '10px system-ui'; g.fillText('0', x + w + 8, y + 8); g.fillText(`${max.toFixed(0)}`, x + w + 8, y + hgt);
    g.fillText('Profundidad', x - 4, y - 18);
  }
}
