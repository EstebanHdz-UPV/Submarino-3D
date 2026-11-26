// Convierte instancias estáticas (algas, corales, rocas, portillas, vigas…) en "thin instances" de Babylon:
// miles de copias se dibujan desde una sola malla por grupo, en vez de que la CPU revise cada objeto en cada cuadro.
// Se agrupan por celdas del mundo para que la cámara siga descartando lo que no ve. Solo cambia el rendimiento.

/** Todas las InstancedMesh bajo `nodos` (incluidos los propios nodos), opcionalmente filtradas. */
export function instanciasBajo(nodos, filtro = () => true) {
  const out = [];
  for (const n of nodos) {
    if (!n || n.isDisposed?.()) continue;
    if (n.getClassName?.() === 'InstancedMesh') { if (filtro(n)) out.push(n); continue; }
    for (const c of n.getChildMeshes?.(false) ?? []) if (c.getClassName() === 'InstancedMesh' && filtro(c)) out.push(c);
  }
  return out;
}

/**
 * Sustituye `instancias` por mallas con thin instances hijas de `contenedor` (sus matrices quedan relativas a él).
 * @returns {BABYLON.Mesh[]} las mallas nuevas
 */
export function aThin(instancias, contenedor, celda = 90, { movil = false } = {}) {
  const B = BABYLON, grupos = new Map();
  contenedor.computeWorldMatrix(true);
  const inv = contenedor.getWorldMatrix().clone().invert();
  for (const i of instancias) {
    const src = i.sourceMesh; if (!src || i.isDisposed()) continue;
    const w = i.computeWorldMatrix(true), p = i.getAbsolutePosition();
    const k = `${src.uniqueId}|${Math.floor(p.x / celda)}|${Math.floor(p.z / celda)}`;
    let g = grupos.get(k); if (!g) grupos.set(k, g = { src, mats: [] });
    g.mats.push(w.multiply(inv));
  }
  const nuevas = [], datos = new Map();
  for (const g of grupos.values()) {
    // Geometría PROPIA por grupo: si se comparte con la pieza original, los buffers de matrices de las thin
    // instances viven en la geometría compartida y cada grupo pisa al anterior (piezas en sitios equivocados).
    let vd = datos.get(g.src); if (!vd) datos.set(g.src, vd = B.VertexData.ExtractFromMesh(g.src, true, true));
    const m = new B.Mesh(`${g.src.name}-thin`, g.src.getScene());
    vd.applyToMesh(m, false); m.parent = contenedor; m.material = g.src.material;
    m.isVisible = true; m.isPickable = false; m.setEnabled(true); // la visibilidad la decide el contenedor
    const buf = new Float32Array(g.mats.length * 16);
    g.mats.forEach((mt, j) => mt.copyToArray(buf, j * 16));
    m.thinInstanceSetBuffer('matrix', buf, 16, true);
    m.thinInstanceRefreshBoundingInfo(false);
    m.receiveShadows = g.src.receiveShadows;
    if (movil) m.alwaysSelectAsActiveMesh = true; // cuelga de un nodo que se mueve (brazo de la grúa)
    else { m.computeWorldMatrix(true); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; }
    nuevas.push(m);
  }
  for (const i of instancias) if (!i.isDisposed()) i.dispose();
  return nuevas;
}
