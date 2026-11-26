// Lectura del sonar (lógica pura): distancia, rumbo relativo y estado de cada contacto.
// Convención igual que Sonar.js y Misiones.guiaHaciaPunto: ángulo relativo = atan2(dx,dz) − rumbo; derecha > 0.

export const ESTADO_SONAR = Object.freeze({ APAGADO: 'sin-sonar', SIN_SENAL: 'sin-senal', ACTIVO: 'activo' });

/** @param {{x:number,z:number}} pos @param {number} headingRad @param {number} alcanceM @param {{x:number,z:number,nombre:string}[]} marcadores */
export function lecturaSonar(pos, headingRad, alcanceM, marcadores = []) {
  const contactos = marcadores.map((m) => {
    const dx = m.x - pos.x, dz = m.z - pos.z, distM = Math.hypot(dx, dz);
    let rel = (Math.atan2(dx, dz) - headingRad) * 180 / Math.PI;
    rel = ((rel + 180) % 360 + 360) % 360 - 180;
    return { nombre: m.nombre, distM, relDeg: rel, lado: Math.abs(rel) < 5 ? 'al frente' : Math.abs(rel) > 175 ? 'a popa' : rel > 0 ? 'a la derecha' : 'a la izquierda', dentro: alcanceM > 0 && distM <= alcanceM };
  }).sort((a, b) => a.distM - b.distM);
  if (!(alcanceM > 0)) return { estado: ESTADO_SONAR.APAGADO, contactos: [], principal: null, alcanceM: 0 };
  const dentro = contactos.filter((c) => c.dentro);
  return { estado: dentro.length ? ESTADO_SONAR.ACTIVO : ESTADO_SONAR.SIN_SENAL, contactos, principal: dentro[0] ?? contactos[0] ?? null, alcanceM };
}

/** Líneas de texto cortas para el HUD (≤ 2). */
export function textoSonar(l) {
  if (l.estado === ESTADO_SONAR.APAGADO) return ['SONAR NO INSTALADO'];
  const p = l.principal;
  if (l.estado === ESTADO_SONAR.ACTIVO) return [`CONTACTO · ${p.nombre}`, `${Math.round(p.distM)} m · ${Math.abs(Math.round(p.relDeg))}° ${p.lado}`];
  return ['SIN SEÑAL', p ? `fuera de alcance: ${p.nombre} a ${Math.round(p.distM)} m` : `nada en ${l.alcanceM} m`];
}
