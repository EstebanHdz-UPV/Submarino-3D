// Asignación personalizable de teclas de pilotaje. Lógica pura (sin DOM).
// Las órdenes siguen usando internamente los códigos por defecto (KeyW, KeyA...): la tecla física
// elegida por el estudiante se traduce a ese código canónico, de modo que física, mando virtual y
// modo caminar no cambian. Las flechas siguen funcionando como alternativa fija.

export const CLAVE_TECLAS = 'nautilus.teclas';

export const ACCIONES = [
  { id: 'acelerar', etiqueta: 'Acelerar', defecto: 'KeyW' },
  { id: 'frenar', etiqueta: 'Frenar / marcha atrás', defecto: 'KeyS' },
  { id: 'timonIzq', etiqueta: 'Timón izquierda', defecto: 'KeyA' },
  { id: 'timonDer', etiqueta: 'Timón derecha', defecto: 'KeyD' },
  { id: 'lateralIzq', etiqueta: 'Lateral izquierda', defecto: 'KeyZ' },
  { id: 'lateralDer', etiqueta: 'Lateral derecha', defecto: 'KeyC' },
  { id: 'lastreLlenar', etiqueta: 'Llenar lastre (bajar)', defecto: 'KeyE' },
  { id: 'lastreVaciar', etiqueta: 'Vaciar lastre (subir)', defecto: 'KeyQ' }
];

/** Teclas con otra función en el simulador: no se pueden asignar. */
export const RESERVADAS = ['KeyV', 'KeyR', 'KeyH', 'KeyF', 'KeyI', 'KeyL', 'KeyM', 'KeyK', 'KeyX', 'KeyT', 'KeyB', 'KeyG', 'KeyP', 'KeyU', 'KeyO', 'Space'];

export const porDefecto = () => Object.fromEntries(ACCIONES.map((a) => [a.id, a.defecto]));

export const esTeclaValida = (code) => typeof code === 'string' && /^(Key[A-Z]|Digit[0-9])$/.test(code);

/** Nombre legible de un código: KeyW → W, Digit3 → 3. */
export const nombreTecla = (code) => String(code ?? '').replace(/^Key|^Digit/, '');

/** Comprueba una asignación. Devuelve { ok } o { ok:false, motivo }. */
export function validarAsignacion(mapa, accion, code) {
  if (!ACCIONES.some((a) => a.id === accion)) return { ok: false, motivo: 'Acción desconocida.' };
  if (!esTeclaValida(code)) return { ok: false, motivo: 'Usa una letra (A–Z) o un número (0–9).' };
  if (RESERVADAS.includes(code)) return { ok: false, motivo: `${nombreTecla(code) || 'Espacio'} ya tiene otra función en el simulador.` };
  const otra = ACCIONES.find((a) => a.id !== accion && mapa[a.id] === code);
  if (otra) return { ok: false, motivo: `${nombreTecla(code)} ya se usa para «${otra.etiqueta}».` };
  return { ok: true };
}

/** Normaliza datos externos: descarta valores inválidos o repetidos y vuelve al defecto. */
export function normalizarTeclas(crudo) {
  const mapa = porDefecto();
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return mapa;
  const candidato = { ...mapa };
  for (const a of ACCIONES) {
    const v = crudo[a.id];
    if (typeof v === 'string' && validarAsignacion(candidato, a.id, v).ok) candidato[a.id] = v;
  }
  return candidato;
}

export function cargarTeclas(almacen) {
  try { return normalizarTeclas(JSON.parse(almacen?.getItem(CLAVE_TECLAS) ?? 'null')); } catch { return porDefecto(); }
}
export function guardarTeclas(almacen, mapa) {
  try { almacen?.setItem(CLAVE_TECLAS, JSON.stringify(normalizarTeclas(mapa))); return true; } catch { return false; }
}

/**
 * Traduce una tecla física al código canónico de su acción.
 * - Si está asignada a una acción, devuelve el código por defecto de esa acción.
 * - Si es el código por defecto de una acción que se reasignó, devuelve null (queda libre y no pilota).
 * - En otro caso, el código sin cambios (flechas, V, R, H...).
 */
export function traducir(mapa, code) {
  for (const a of ACCIONES) if (mapa[a.id] === code) return a.defecto;
  for (const a of ACCIONES) if (a.defecto === code && mapa[a.id] !== code) return null;
  return code;
}
