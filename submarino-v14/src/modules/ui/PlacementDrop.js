// Convierte el punto donde se suelta una pieza sobre la vista 3D en una posición válida dentro/sobre el casco.
import { semiextensiones, metrosARel, resolverPosicion, obstaculos, zonaDeSlot } from '../submarine/Placement.js';

/** Punto (m, marco local del submarino) bajo el puntero. Exterior: sobre el casco. Interior: plano que contiene el eje del casco. */
export function puntoBajoPuntero(app, canvas, cx, cy, zona) {
  const B = BABYLON, sc = app.view.sm.scene, rect = canvas.getBoundingClientRect();
  const x = cx - rect.left, y = cy - rect.top;
  const inv = app.view.root.getWorldMatrix().clone().invert();
  const aLocal = (v, dir = false) => (dir ? B.Vector3.TransformNormal(v, inv) : B.Vector3.TransformCoordinates(v, inv));
  if (zona === 'exterior') {
    const hit = sc.pick(x, y, (m) => app.view.root.getChildMeshes().includes(m) && m.metadata?.slotId === 'casco');
    if (hit?.hit && hit.pickedPoint) return aLocal(hit.pickedPoint);
  }
  const ray = sc.createPickingRay(x, y, B.Matrix.Identity(), sc.activeCamera);
  const o = aLocal(ray.origin), d = aLocal(ray.direction, true).normalize();
  let n = new B.Vector3(d.x, d.y, 0);
  n = n.lengthSquared() < 1e-4 ? new B.Vector3(0, 1, 0) : n.normalize();
  const den = B.Vector3.Dot(n, d);
  if (Math.abs(den) < 1e-4) return null;
  const t = -B.Vector3.Dot(n, o) / den;
  return t > 0 ? o.add(d.scale(t)) : null;
}

/**
 * Posición final de `part` en `slot` según el puntero, sin atravesar otras piezas.
 * @returns {{posRel,posM}|{sinHueco:true}|null} posM: posición local en metros (para la silueta de vista previa) null si aún no hay casco o el puntero no apunta a nada
 */
export function posRelDesdePuntero(app, canvas, cx, cy, part, slot, excepto = [], { invertirZona = false } = {}) {
  const st = app.stats(); if (!st.casco) return null;
  // Cualquier pieza puede ir dentro o fuera: con el casco transparente (X) se coloca DENTRO; con casco opaco AFUERA.
  // Mantener Shift al soltar cambia dentro ↔ fuera. Si el sitio no sirve, Ubicacion.js explica por qué.
  let zona = app.view?.hullAlpha < 0.95 ? 'interior' : 'exterior';
  if (invertirZona) zona = zona === 'interior' ? 'exterior' : 'interior';
  const p = puntoBajoPuntero(app, canvas, cx, cy, zona); if (!p) return null;
  const r = resolverPosicion({ x: p.x, y: p.y, z: p.z }, semiextensiones(part, st.casco), obstaculos(app.assembly, st.casco, [slot.id, ...[].concat(excepto)], zona), st.casco, zona);
  // Si no hay hueco sin solapamiento (p. ej. una pieza exterior grande metida a propósito dentro del casco),
  // se respeta la posición acotada a la zona para permitir el montaje equivocado y mostrar el diagnóstico.
  const posFinal = r.ok ? r.pos : (zona !== zonaDeSlot(slot) || zona === 'interior' ? r.pos : null);
  if (!posFinal) return { sinHueco: true };
  return { posRel: { ...metrosARel(posFinal, st.casco), zona }, posM: posFinal };
}
