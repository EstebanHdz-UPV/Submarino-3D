// Robots y herramientas que se montan bajo la proa del submarino (categoría «robot» del catálogo).
// Se construyen con primitivas y materiales PBR del estilo Titan; cada uno tiene una animación sutil en reposo.
import { materialesTitan } from './Titan.js';
import { aplicarDetalle, TIPO } from '../render/Realismo.js';

const _amarillo = new Map();
function amarillo(scene) {
  const k = scene.uid; if (_amarillo.has(k) && !_amarillo.get(k).isDisposed?.()) return _amarillo.get(k);
  const m = new BABYLON.PBRMaterial('robot-amarillo', scene);
  m.albedoColor = new BABYLON.Color3(0.95, 0.62, 0.05); m.metallic = 0; m.roughness = 0.38; m.backFaceCulling = false;
  m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.6; m.clearCoat.roughness = 0.15;
  aplicarDetalle(m, { tipo: TIPO.pintura, colA: [0.92, 0.6, 0.05], params: [0, 0.45, 1, 0] });
  _amarillo.set(k, m); return m;
}

export const VARIANTES_ROBOT = ['brazo', 'garra-doble', 'mini-rov', 'auv', 'muestreador', 'camara', 'perforadora', 'ctd'];

/** Construye el robot `pieza.robot` dentro de `padre`, escalado a `dims` (ancho x, alto y, largo z). */
export function construirRobot(scene, pieza, dims, padre) {
  const B = BABYLON, M = materialesTitan(scene, 'piezas'), Y = amarillo(scene), out = [], anim = [];
  const w = dims.ancho, h = dims.alto, d = dims.largo;
  const add = (m, mat, p = padre) => { m.material = mat; m.parent = p; m.isPickable = true; out.push(m); return m; };
  const nodo = (n, x, y, z, p = padre) => { const t = new B.TransformNode(n, scene); t.parent = p; t.position.set(x, y, z); return t; };
  const caja = (n, sx, sy, sz, x, y, z, mat, p) => { const m = B.MeshBuilder.CreateBox(n, { width: sx, height: sy, depth: sz }, scene); m.position.set(x, y, z); return add(m, mat, p); };
  const cil = (n, di, alto, x, y, z, eje, mat, p, tess = 20) => {
    const m = B.MeshBuilder.CreateCylinder(n, { diameter: di, height: alto, tessellation: tess }, scene);
    if (eje === 'x') m.rotation.z = Math.PI / 2; if (eje === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z); return add(m, mat, p);
  };
  const esf = (n, di, x, y, z, mat, p) => { const m = B.MeshBuilder.CreateSphere(n, { diameter: di, segments: 14 }, scene); m.position.set(x, y, z); return add(m, mat, p); };
  const helice = (n, di, x, y, z, p, eje = 'z') => {
    const hub = nodo(n, x, y, z, p);
    cil(`${n}-tobera`, di * 1.15, di * 0.5, 0, 0, 0, eje, M.negro, hub, 24);
    const rot = nodo(`${n}-rotor`, 0, 0, 0, hub);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3, b = caja(`${n}-pala`, di * 0.12, di * 0.45, di * 0.04, -Math.sin(a) * di * 0.22, Math.cos(a) * di * 0.22, 0, M.helice, rot); b.rotation.set(0, 0.5, a); }
    if (eje === 'y') rot.rotation.x = Math.PI / 2;
    return rot;
  };
  // brazo articulado: base giratoria, hombro, codo, muñeca y pinza de dos dedos
  const brazo = (n, x, escala, fase) => {
    const L = h * 0.42 * escala;
    const base = nodo(`${n}-base`, x, h * 0.3, -d * 0.25);
    cil(`${n}-torreta`, w * 0.22 * escala, h * 0.12, 0, 0, 0, 'y', M.titanio, base, 24);
    const hombro = nodo(`${n}-hombro`, 0, -h * 0.06, 0, base);
    cil(`${n}-eje-hombro`, w * 0.12 * escala, w * 0.2 * escala, 0, 0, 0, 'x', M.negro, hombro);
    caja(`${n}-segmento-1`, w * 0.09 * escala, w * 0.09 * escala, L, 0, 0, L / 2, Y, hombro);
    const codo = nodo(`${n}-codo`, 0, 0, L, hombro);
    cil(`${n}-eje-codo`, w * 0.1 * escala, w * 0.16 * escala, 0, 0, 0, 'x', M.negro, codo);
    caja(`${n}-segmento-2`, w * 0.075 * escala, w * 0.075 * escala, L * 0.85, 0, 0, L * 0.42, Y, codo);
    const mun = nodo(`${n}-muneca`, 0, 0, L * 0.85, codo);
    cil(`${n}-muneca-cil`, w * 0.09 * escala, w * 0.1 * escala, 0, 0, 0, 'z', M.titanio, mun);
    const dedos = [];
    for (const s of [-1, 1]) { const dn = nodo(`${n}-dedo-${s}`, s * w * 0.03 * escala, 0, w * 0.05 * escala, mun); caja(`${n}-dedo`, w * 0.022 * escala, w * 0.03 * escala, L * 0.3, 0, 0, L * 0.15, M.titanio, dn); dedos.push([dn, s]); }
    hombro.rotation.x = 0.55; codo.rotation.x = -1.2;
    anim.push((t) => {
      base.rotation.y = Math.sin(t * 0.35 + fase) * 0.35; hombro.rotation.x = 0.55 + Math.sin(t * 0.5 + fase) * 0.12;
      codo.rotation.x = -1.2 + Math.sin(t * 0.42 + fase + 1) * 0.18; mun.rotation.z = t * 0.4 + fase;
      const ab = 0.15 + 0.15 * Math.max(0, Math.sin(t * 0.8 + fase)); for (const [dn, s] of dedos) dn.rotation.y = s * ab;
    });
  };
  switch (pieza.robot) {
    case 'garra-doble': brazo('brazo-izq', -w * 0.25, 0.8, 0); brazo('brazo-der', w * 0.25, 0.8, 2.1); caja('soporte-brazos', w * 0.8, h * 0.06, d * 0.3, 0, h * 0.38, -d * 0.25, M.negro); break;
    case 'mini-rov': {
      // garaje (jaula) con un ROV amarillo y su umbilical
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cil('jaula-poste', w * 0.04, h * 0.9, sx * w * 0.42, 0, sz * d * 0.42, 'y', M.titanio);
      for (const y of [-h * 0.45, h * 0.45]) { caja('jaula-aro', w * 0.88, w * 0.035, w * 0.035, 0, y, d * 0.42, M.titanio); caja('jaula-aro', w * 0.88, w * 0.035, w * 0.035, 0, y, -d * 0.42, M.titanio); caja('jaula-aro', w * 0.035, w * 0.035, d * 0.88, w * 0.42, y, 0, M.titanio); caja('jaula-aro', w * 0.035, w * 0.035, d * 0.88, -w * 0.42, y, 0, M.titanio); }
      const rov = nodo('mini-rov', 0, -h * 0.05, 0);
      caja('rov-flotador', w * 0.6, h * 0.22, d * 0.62, 0, h * 0.14, 0, Y, rov);
      caja('rov-chasis', w * 0.62, h * 0.2, d * 0.64, 0, -h * 0.08, 0, M.negro, rov);
      esf('rov-domo', w * 0.24, 0, 0, d * 0.32, M.acrilico, rov);
      esf('rov-camara', w * 0.12, 0, 0, d * 0.3, M.negro, rov);
      const rots = [helice('rov-helice-a', w * 0.18, -w * 0.36, 0, -d * 0.25, rov), helice('rov-helice-b', w * 0.18, w * 0.36, 0, -d * 0.25, rov), helice('rov-helice-v', w * 0.16, 0, h * 0.3, -d * 0.1, rov, 'y')];
      anim.push((t) => { rov.position.y = -h * 0.05 + Math.sin(t * 0.9) * h * 0.02; rov.rotation.y = Math.sin(t * 0.3) * 0.08; rots.forEach((r, i) => { r.rotation.z += 0.12 * (i % 2 ? -1 : 1); }); });
      break;
    }
    case 'auv': {
      // AUV tipo torpedo en su cuna, con hélice carenada y aletas en cruz
      const auv = nodo('auv', 0, 0, 0);
      const c = B.MeshBuilder.CreateCapsule('auv-cuerpo', { radius: Math.min(w, h) * 0.26, height: d * 0.95, orientation: B.Axis.Z, tessellation: 24 }, scene); add(c, Y, auv);
      cil('auv-banda', Math.min(w, h) * 0.53, d * 0.08, 0, 0, d * 0.12, 'z', M.negro, auv, 28);
      esf('auv-sonar', Math.min(w, h) * 0.4, 0, 0, d * 0.4, M.negro, auv);
      for (let i = 0; i < 4; i++) { const a = caja('auv-aleta', w * 0.02, h * 0.36, d * 0.12, 0, 0, -d * 0.36, M.negro, auv); a.rotation.z = (i * Math.PI) / 2; a.locallyTranslate(new B.Vector3(0, h * 0.18, 0)); }
      const rot = helice('auv-helice', Math.min(w, h) * 0.42, 0, 0, -d * 0.48, auv);
      for (const s of [-1, 1]) caja('auv-cuna', w * 0.06, h * 0.35, d * 0.06, s * w * 0.2, h * 0.3, s * d * 0.22, M.titanio);
      anim.push(() => { rot.rotation.z += 0.05; });
      break;
    }
    case 'muestreador': {
      // carrusel de tubos de muestreo y manguera de succión
      const car = nodo('carrusel', 0, 0, 0);
      cil('carrusel-base', w * 0.85, h * 0.08, 0, -h * 0.4, 0, 'y', M.titanio, car, 32);
      cil('carrusel-eje', w * 0.1, h * 0.9, 0, 0, 0, 'y', M.negro, car);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cil('tubo-muestra', w * 0.13, h * 0.7, Math.cos(a) * w * 0.32, -h * 0.02, Math.sin(a) * w * 0.32, 'y', M.acrilico, car, 14); cil('tapa-muestra', w * 0.14, h * 0.06, Math.cos(a) * w * 0.32, h * 0.35, Math.sin(a) * w * 0.32, 'y', i % 2 ? Y : M.negro, car, 14); }
      const tubo = B.MeshBuilder.CreateTube('manguera-succion', { path: [new B.Vector3(0, h * 0.4, 0), new B.Vector3(0, h * 0.5, d * 0.3), new B.Vector3(0, -h * 0.2, d * 0.5), new B.Vector3(0, -h * 0.5, d * 0.52)], radius: w * 0.03, tessellation: 10 }, scene); add(tubo, M.goma);
      cil('boquilla', w * 0.1, h * 0.1, 0, -h * 0.52, d * 0.52, 'y', Y);
      anim.push((t) => { car.rotation.y = Math.floor(t / 4) * (Math.PI / 4) + Math.min(1, (t % 4) / 0.6) * (Math.PI / 4); });
      break;
    }
    case 'camara': {
      // cabezal de cámara 4K con giro e inclinación y dos focos LED
      const pan = nodo('camara-pan', 0, h * 0.15, 0);
      cil('camara-soporte', w * 0.3, h * 0.2, 0, h * 0.25, 0, 'y', M.titanio);
      const tilt = nodo('camara-tilt', 0, -h * 0.1, 0, pan);
      for (const s of [-1, 1]) caja('camara-horquilla', w * 0.05, h * 0.45, w * 0.12, s * w * 0.3, 0, 0, M.titanio, pan);
      cil('camara-carcasa', w * 0.42, d * 0.65, 0, 0, 0, 'z', M.negro, tilt, 28);
      cil('camara-lente', w * 0.32, d * 0.06, 0, 0, d * 0.34, 'z', M.acrilico, tilt, 28);
      for (const s of [-1, 1]) { cil('camara-led', w * 0.16, d * 0.18, s * w * 0.42, h * 0.12, d * 0.1, 'z', M.titanio, pan); cil('camara-led-cara', w * 0.13, d * 0.02, s * w * 0.42, h * 0.12, d * 0.2, 'z', M.led, pan); }
      anim.push((t) => { pan.rotation.y = Math.sin(t * 0.25) * 0.7; tilt.rotation.x = 0.25 + Math.sin(t * 0.33) * 0.25; });
      break;
    }
    case 'perforadora': {
      // perforadora de núcleos: carro con guía, motor y barrena giratoria
      caja('guia-perforadora', w * 0.18, h * 0.95, w * 0.18, 0, 0, -d * 0.2, M.titanio);
      const carro = nodo('carro-perforadora', 0, 0, 0);
      caja('motor-perforadora', w * 0.5, h * 0.28, d * 0.4, 0, h * 0.15, d * 0.05, Y, carro);
      const broca = nodo('broca', 0, -h * 0.2, d * 0.05, carro);
      cil('barrena', w * 0.12, h * 0.6, 0, -h * 0.1, 0, 'y', M.titanio, broca, 12);
      for (let i = 0; i < 6; i++) { const e = caja('espiral', w * 0.2, h * 0.02, w * 0.04, 0, -h * 0.35 + i * h * 0.08, 0, M.titanio, broca); e.rotation.y = i * 0.9; }
      anim.push((t) => { broca.rotation.y = t * 3; carro.position.y = -Math.max(0, Math.sin(t * 0.3)) * h * 0.12; });
      break;
    }
    case 'ctd': {
      // roseta CTD: marco circular con botellas Niskin y sensor de conductividad, temperatura y profundidad
      cil('ctd-aro-sup', w * 0.9, h * 0.04, 0, h * 0.42, 0, 'y', M.titanio, padre, 32);
      cil('ctd-aro-inf', w * 0.9, h * 0.04, 0, -h * 0.42, 0, 'y', M.titanio, padre, 32);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cil('ctd-botella', w * 0.16, h * 0.7, Math.cos(a) * w * 0.34, 0, Math.sin(a) * w * 0.34, 'y', M.blanco, padre, 14); cil('ctd-poste', w * 0.025, h * 0.86, Math.cos(a + 0.5) * w * 0.43, 0, Math.sin(a + 0.5) * w * 0.43, 'y', M.titanio, padre, 8); }
      const sensor = cil('ctd-sensor', w * 0.16, h * 0.6, 0, -h * 0.05, 0, 'y', Y, padre, 18);
      const luz = esf('ctd-luz', w * 0.06, 0, h * 0.3, 0, M.led, padre);
      anim.push((t) => { luz.visibility = Math.sin(t * 4) > 0.7 ? 1 : 0.15; sensor.rotation.y = t * 0.2; });
      break;
    }
    case 'dron': {
      // base de la cuna del mini NAUTILUS: placa, dos rieles y luces de guía para el acoplamiento
      caja('cuna-placa', w * 0.85, h * 0.25, d * 0.95, 0, -h * 0.3, 0, M.negro);
      for (const s of [-1, 1]) caja('cuna-riel', w * 0.08, h * 0.35, d * 0.9, s * w * 0.3, 0, 0, M.titanio);
      const guias = [-1, 1].map((s) => esf('cuna-guia', w * 0.07, s * w * 0.38, h * 0.1, d * 0.42, M.led));
      anim.push((t) => { const on = Math.sin(t * 3) > 0; guias.forEach((g) => { g.visibility = on ? 1 : 0.2; }); });
      break;
    }
    default: brazo('brazo', 0, 1, 0); caja('soporte-brazo', w * 0.45, h * 0.06, d * 0.3, 0, h * 0.38, -d * 0.25, M.negro);
  }
  if (anim.length) {
    const t0 = performance.now();
    const obs = scene.onBeforeRenderObservable.add(() => { if (!padre.isEnabled?.()) return; const t = (performance.now() - t0) / 1000; for (const f of anim) f(t); });
    const limpiar = () => scene.onBeforeRenderObservable.remove(obs);
    padre.onDisposeObservable?.add(limpiar); out[0]?.onDisposeObservable.add(limpiar);
  }
  return out;
}
