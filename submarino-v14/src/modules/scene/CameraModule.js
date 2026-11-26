// Cámaras: seguimiento, órbita libre, taller (constructor) y proa (desde el domo). RF-09.
import { Transicion, duracionTransicion, esfericos, mezclarEsfericos, mezclarVector, mezclarDireccion, direccion, normalizar } from './CameraTransition.js';
export const MODOS_CAMARA = ['seguimiento', 'orbita', 'proa'];

export class CameraModule {
  constructor(sceneModule) {
    this.sm = sceneModule; this.modo = 'taller';
    this.targetSuave = BABYLON.Vector3.Zero();
    this._alpha = null;
    this.trans = new Transicion(); this._desde = null; this._guardado = null;
    this.reducirMovimiento = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  }
  /** Pose actual de la cámara activa (para arrancar una transición desde donde se está mirando). */
  _poseActual() {
    const { sm } = this, c = sm.scene.activeCamera; if (!c) return null;
    const v = (p) => ({ x: p.x, y: p.y, z: p.z });
    c.getViewMatrix(true); // Babylon calcula posición/objetivo al renderizar: se fuerza para no leer datos atrasados
    const pos = v(c.position);
    const target = c === sm.arc ? v(sm.arc.target) : v(c.getTarget());
    return { pos, target, up: c === sm.proa ? v(c.upVector) : { x: 0, y: 1, z: 0 } };
  }
  /** Cambia de modo con transición breve (solo cuando el usuario lo pide). */
  cambiarConTransicion(modo) {
    if (modo === this.modo) return false;
    const desde = this._poseActual(), dur = duracionTransicion(this.reducirMovimiento());
    this.setModo(modo);
    if (desde && this.trans.iniciar(dur)) this._desde = desde; else this._desde = null;
    return true;
  }
  /** Corta la transición dejando la cámara donde está (p. ej. si el usuario toca la escena). */
  cancelarTransicion() { this.trans.cancelar(); this._desde = null; this._guardado = null; }
  /** Modo de la cámara: 'taller' | 'seguimiento' | 'orbita' | 'proa'. */
  setModo(modo) {
    const { sm } = this;
    this.cancelarTransicion();
    this.modo = modo;
    sm.arc.detachControl();
    if (modo === 'proa') { sm.scene.activeCamera = sm.proa; this.alCambiarModo?.(modo); return; }
    sm.scene.activeCamera = sm.arc;
    sm.arc.attachControl(sm.canvas, true);
    if (modo === 'taller') { sm.arc.lowerRadiusLimit = 3; sm.arc.upperRadiusLimit = 14; sm.arc.radius = 6.5; sm.arc.alpha = -Math.PI / 3; sm.arc.beta = 1.25; sm.arc.target.set(0, 0, 0); }
    else { sm.arc.lowerRadiusLimit = 3; sm.arc.upperRadiusLimit = 60; if (sm.arc.radius < 8) sm.arc.radius = 10; }
    this.alCambiarModo?.(modo);
  }
  siguiente() {
    const i = MODOS_CAMARA.indexOf(this.modo);
    const n = MODOS_CAMARA[(i + 1) % MODOS_CAMARA.length];
    this.cambiarConTransicion(n);
    return n;
  }
  /** Actualiza la cámara cada fotograma. pos/adelante/arriba en coordenadas de Babylon. */
  update(dt, pos, adelante, arriba, posCabina) {
    const { sm } = this;
    // deshace la mezcla del fotograma anterior para calcular siempre la pose real de la cámara
    if (this._guardado) { const g = this._guardado; sm.arc.alpha = g.alpha; sm.arc.beta = g.beta; sm.arc.radius = g.radius; sm.arc.target.copyFrom(g.target); this._guardado = null; }
    if (this.modo === 'seguimiento' || this.modo === 'orbita') {
      this.targetSuave = BABYLON.Vector3.Lerp(this.targetSuave, pos, Math.min(1, dt * 6));
      sm.arc.target.copyFrom(this.targetSuave);
      if (this.modo === 'seguimiento') {
        const objetivo = Math.atan2(-adelante.z, -adelante.x);
        if (this._alpha === null) this._alpha = sm.arc.alpha;
        let d = objetivo - this._alpha; d = Math.atan2(Math.sin(d), Math.cos(d));
        this._alpha += d * Math.min(1, dt * 2.5);
        sm.arc.alpha = this._alpha; sm.arc.beta += (1.25 - sm.arc.beta) * Math.min(1, dt * 2);
      } else this._alpha = null;
    } else if (this.modo === 'proa') {
      sm.proa.position.copyFrom(posCabina ?? pos);
      sm.proa.setTarget((posCabina ?? pos).add(adelante.scale(10)));
      sm.proa.upVector = arriba;
    }
    this._mezclar(dt, adelante);
  }
  _mezclar(dt, adelante) {
    const { sm } = this, d = this._desde; if (!d) return;
    const e = this.trans.avanzar(dt);
    if (e === null) { this._desde = null; return; }
    if (!this.trans.activa) this._desde = null; // último fotograma: aplica e = 1 (pose real) y termina
    if (this.modo === 'proa') {
      const pos = sm.proa.position, up = sm.proa.upVector, dirReal = normalizar(adelante); // dirección real: no se lee getTarget(), que puede ir un fotograma atrasado
      // se mezcla la dirección de la vista (no el punto de mira): así la cámara no gira de golpe al pasar junto al objetivo
      const p = mezclarVector(d.pos, pos, e), u = normalizar(mezclarVector(d.up, up, e));
      const dir = mezclarDireccion(direccion(d.pos, d.target), dirReal, e);
      sm.proa.position.set(p.x, p.y, p.z); sm.proa.setTarget(new BABYLON.Vector3(p.x + dir.x * 10, p.y + dir.y * 10, p.z + dir.z * 10)); sm.proa.upVector = new BABYLON.Vector3(u.x, u.y, u.z);
    } else {
      const real = { alpha: sm.arc.alpha, beta: sm.arc.beta, radius: sm.arc.radius };
      this._guardado = { ...real, target: sm.arc.target.clone() };
      const sd = esfericos(d.pos, d.target), m = mezclarEsfericos(sd, real, e), t = mezclarVector(d.target, sm.arc.target, e);
      sm.arc.target.set(t.x, t.y, t.z); sm.arc.alpha = m.alpha; sm.arc.beta = m.beta; sm.arc.radius = m.radius;
      if (!this.trans.activa) this._guardado = null;
    }
  }
}
