import { perfil } from '../../core/Calidad.js';
// Texturas escaneadas de la realidad (fotogrametría) de Poly Haven, licencia CC0 (ver CREDITS.md).
// Cada conjunto trae color (diff), relieve OpenGL (nor_gl) y AO/rugosidad/metal empaquetados (arm = ORM).
export const ESCANEADAS = {
  arena: 'coast_sand_05', roca: 'dark_rock', oxido: 'rust_coarse_01', metalOxidado: 'rusty_metal_02', pinturaVieja: 'rusty_painted_metal',
  rejilla: 'metal_grate_rusty', tablones: 'weathered_planks', tela: 'denim_fabric', grava: 'gravelly_sand', lodo: 'brown_mud_02',
  placa: 'metal_plate', placa2: 'metal_plate_02', chapa: 'box_profile_metal_sheet',
  ondulada: 'corrugated_iron_02', antideslizante: 'anti_slip_concrete', goma: 'rubber_tiles', coralGrava: 'coral_gravel', coralLodo: 'coral_mud_01',
  rocaCosta: 'seaside_rock'
};
// Conjuntos de piezas pequeñas o lejanas a 1K (un cuarto de memoria de vídeo que a 2K); los grandes y cercanos van a 2K.
// Así el total cabe en la GPU de un portátil sin que el navegador pierda el contexto WebGL.
const LIGERAS = new Set(['metal_plate', 'metal_plate_02', 'rubber_tiles', 'box_profile_metal_sheet', 'anti_slip_concrete', 'corrugated_iron_02', 'denim_fabric', 'weathered_planks', 'brown_mud_02', 'metal_grate_rusty', 'seaside_rock', 'rusty_painted_metal', 'rusty_metal_02', 'dark_rock']);
const RUTA = 'assets/textures/escaneadas/';
const _cache = new Map();

/** Textura de un conjunto: mapa 'diff' | 'nor_gl' | 'arm', con repetición (uScale = vScale = escala). */
export function texEscaneada(scene, conjunto, mapa, escala = 1) {
  const B = BABYLON, id = ESCANEADAS[conjunto] ?? conjunto, k = `${id}|${mapa}|${escala}`;
  if (_cache.has(k)) return _cache.get(k);
  const res = perfil().tex, sufijo = res === 'mixta' ? (LIGERAS.has(id) ? '1k' : '2k') : res; // baja 512 · media 1K · alta/ultra 1K-2K
  const t = new B.Texture(`${RUTA}${id}_${mapa}_${sufijo}.jpg`, scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; t.uScale = t.vScale = escala; t.anisotropicFilteringLevel = perfil().aniso ?? 8;
  _cache.set(k, t); return t;
}

/** Libera de la memoria de vídeo las texturas de un conjunto que ya no se usan. */
export function liberarEscaneada(conjunto) {
  const id = ESCANEADAS[conjunto] ?? conjunto;
  for (const [k, t] of _cache) if (k.startsWith(`${id}|`)) { t.dispose(); _cache.delete(k); }
}

/** Aplica un conjunto completo a un PBRMaterial (color opcional: si `soloRelieve`, no toca el albedo). */
export function aplicarEscaneada(mat, conjunto, escala = 1, { soloRelieve = false, nivelRelieve = 1, orm = true } = {}) {
  const scene = mat.getScene();
  if (!soloRelieve) mat.albedoTexture = texEscaneada(scene, conjunto, 'diff', escala);
  mat.bumpTexture = texEscaneada(scene, conjunto, 'nor_gl', escala); mat.bumpTexture.level = nivelRelieve;
  if (orm) {
    mat.metallicTexture = texEscaneada(scene, conjunto, 'arm', escala);
    mat.useAmbientOcclusionFromMetallicTextureRed = true; mat.useRoughnessFromMetallicTextureGreen = true; mat.useMetallnessFromMetallicTextureBlue = true;
    mat.metallic = 1; mat.roughness = 1;
  }
  return mat;
}
