// Clima atmosférico (solo visual y sonoro; no cambia la física): despejado, nublado, atardecer, niebla, lluvia
// y tormenta. Controla una capa de nubes animadas (shader propio), la lluvia y sus salpicaduras en el mar, los
// rayos con su destello y trueno, la niebla, el color y la fuerza del sol, el oleaje y la espuma.
// Los cambios de clima son graduales (transición de varios segundos).
import { Reloj } from '../render/Realismo.js';
import { perfil } from '../../core/Calidad.js';

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

export const CLIMAS_VISUALES = [
  { id: 'despejado', nombre: 'Despejado', icono: '☀️', nubes: 0.18, oscuridad: 0.0, lluvia: 0, rayos: 0, niebla: 0.00045, oleaje: 1.0, espuma: 0.0, sol: 1.0, tinte: [1, 1, 1], cielo: 0.75, luzNube: [1.0, 0.98, 0.95], sombraNube: [0.62, 0.68, 0.76], viento: 0.4 },
  { id: 'nublado', nombre: 'Nublado', icono: '☁️', nubes: 0.7, oscuridad: 0.35, lluvia: 0, rayos: 0, niebla: 0.0011, oleaje: 1.5, espuma: 0.25, sol: 0.55, tinte: [0.9, 0.93, 0.97], cielo: 0.5, luzNube: [0.86, 0.88, 0.9], sombraNube: [0.45, 0.48, 0.53], viento: 0.7 },
  { id: 'atardecer', nombre: 'Atardecer', icono: '🌅', nubes: 0.42, oscuridad: 0.1, lluvia: 0, rayos: 0, niebla: 0.0007, oleaje: 1.0, espuma: 0.05, sol: 0.85, tinte: [1.0, 0.66, 0.42], cielo: 0.42, luzNube: [1.0, 0.62, 0.38], sombraNube: [0.42, 0.28, 0.36], viento: 0.35 },
  { id: 'niebla', nombre: 'Niebla', icono: '🌫️', nubes: 0.9, oscuridad: 0.2, lluvia: 0, rayos: 0, niebla: 0.02, oleaje: 0.6, espuma: 0.0, sol: 0.45, tinte: [0.9, 0.92, 0.94], cielo: 0.35, luzNube: [0.82, 0.84, 0.86], sombraNube: [0.66, 0.68, 0.7], viento: 0.15 },
  { id: 'lluvia', nombre: 'Lluvia', icono: '🌧️', nubes: 0.92, oscuridad: 0.55, lluvia: 0.6, rayos: 0, niebla: 0.0035, oleaje: 2.2, espuma: 0.55, sol: 0.32, tinte: [0.8, 0.84, 0.9], cielo: 0.3, luzNube: [0.6, 0.63, 0.67], sombraNube: [0.28, 0.3, 0.34], viento: 1.0 },
  { id: 'tormenta', nombre: 'Tormenta', icono: '⛈️', nubes: 1.0, oscuridad: 0.82, lluvia: 1.0, rayos: 1, niebla: 0.006, oleaje: 3.6, espuma: 1.0, sol: 0.12, tinte: [0.7, 0.75, 0.85], cielo: 0.16, luzNube: [0.42, 0.45, 0.5], sombraNube: [0.12, 0.13, 0.16], viento: 1.6 }
];
const CAMPOS = ['nubes', 'oscuridad', 'lluvia', 'rayos', 'niebla', 'oleaje', 'espuma', 'sol', 'cielo', 'viento'];

const NUBES_VS = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
const crearNubesFS = (oct) => `precision highp float; varying vec3 vDir;
uniform float tiempo, cobertura, oscuridad, relampago; uniform vec3 colorLuz, colorSombra, solDir; uniform vec2 viento;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < ${oct}; i++) { s += a * n(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); if (d.y < -0.01) discard;
  vec2 p = d.xz / (d.y + 0.09) * 1.5 + viento * tiempo * 0.012;
  float base = fbm(p * 0.75), det = fbm(p * 2.6 + 7.0);
  float forma = base * 0.78 + det * 0.32;
  float dens = smoothstep(1.02 - cobertura, 1.32 - cobertura * 0.8, forma);
  // auto-sombreado: más denso en dirección al sol = más oscuro; bordes plateados al trasluz
  float haciaSol = fbm((p + solDir.xz * 0.35) * 0.75) * 0.78 + det * 0.32;
  float luz = clamp(1.0 - (haciaSol - forma) * 2.4, 0.15, 1.0) * (1.0 - oscuridad * 0.75);
  vec3 col = mix(colorSombra, colorLuz, luz);
  float plata = pow(max(dot(d, solDir), 0.0), 10.0) * (1.0 - dens) * 2.0 * (1.0 - oscuridad);
  col += vec3(1.0, 0.92, 0.8) * plata;
  col += vec3(0.75, 0.8, 1.0) * relampago * (0.6 + 0.8 * dens);
  float horizonte = smoothstep(-0.01, 0.1, d.y);
  gl_FragColor = vec4(col, clamp(dens * horizonte * (0.55 + 0.45 * cobertura), 0.0, 1.0));
}`;

export class Clima {
  constructor(sm, ocean, sonido) {
    const B = BABYLON, scene = sm.scene;
    this.sm = sm; this.ocean = ocean; this.sonido = sonido; this.t = 0; this.flash = 0; this.proxRayo = 6;
    let id = 'despejado'; try { id = localStorage.getItem('submarino.climaVisual') || id; } catch { /* sin almacenamiento */ }
    this.objetivo = CLIMAS_VISUALES.find((c) => c.id === id) ?? CLIMAS_VISUALES[0];
    this.estado = { ...this.objetivo, tinte: [...this.objetivo.tinte], luzNube: [...this.objetivo.luzNube], sombraNube: [...this.objetivo.sombraNube] };

    // capa de nubes (dentro de la cúpula del cielo; octavas ajustadas por perfil)
    const P = perfil();
    B.Effect.ShadersStore.nubesVertexShader = NUBES_VS; B.Effect.ShadersStore.nubesFragmentShader = crearNubesFS(P.nubesOct ?? 6);
    const mat = new B.ShaderMaterial('mat-nubes', scene, { vertex: 'nubes', fragment: 'nubes' },
      { attributes: ['position'], uniforms: ['worldViewProjection', 'tiempo', 'cobertura', 'oscuridad', 'relampago', 'colorLuz', 'colorSombra', 'solDir', 'viento'], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = B.Engine.ALPHA_COMBINE;
    this.nubes = B.MeshBuilder.CreateSphere('nubes', { diameter: 3300, segments: 32, sideOrientation: B.Mesh.BACKSIDE }, scene);
    this.nubes.material = mat; this.nubes.infiniteDistance = true; this.nubes.isPickable = false; this.nubes.alphaIndex = 1000; this.nubes.applyFog = false;
    this.matNubes = mat;
    this._colLuz = new B.Color3(); this._colSombra = new B.Color3(); this._viento = new B.Vector2();
    this._lluviaRateMax = Math.round((P.lluviaMax ?? 9000) * 0.94);
    this._salpiconRateMax = Math.round((P.salpiconMax ?? 3000) * 0.87);

    // lluvia: gotas estiradas según su velocidad, alrededor de la cámara (inicia detenida para 0 coste CPU sin lluvia)
    const tg = new B.DynamicTexture('tex-gota-lluvia', { width: 8, height: 64 }, scene, false), cg = tg.getContext(), gg = cg.createLinearGradient(0, 0, 0, 64);
    gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); cg.fillStyle = gg; cg.fillRect(2, 0, 4, 64); tg.update(); tg.hasAlpha = true;
    const ll = new B.ParticleSystem('lluvia', P.lluviaMax ?? 9000, scene);
    ll.particleTexture = tg; ll.billboardMode = B.ParticleSystem.BILLBOARDMODE_STRETCHED; ll.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    ll.emitter = V(0, 30, 0); ll.minEmitBox = V(-45, 0, -45); ll.maxEmitBox = V(45, 6, 45);
    ll.direction1 = V(-0.15, -1, -0.15); ll.direction2 = V(0.15, -1, 0.15); ll.minEmitPower = 24; ll.maxEmitPower = 30; ll.gravity = V(0, -9.8, 0);
    ll.minLifeTime = 1.0; ll.maxLifeTime = 1.4; ll.minSize = 0.04; ll.maxSize = 0.07; ll.minScaleY = 0.6; ll.maxScaleY = 1.2;
    ll.color1 = new B.Color4(0.75, 0.8, 0.86, 0.45); ll.color2 = new B.Color4(0.65, 0.7, 0.78, 0.35); ll.colorDead = new B.Color4(0.65, 0.7, 0.78, 0);
    ll.emitRate = 0; this.lluvia = ll; this._lluviaActiva = false;
    // salpicaduras de las gotas sobre el mar
    const ts = new B.DynamicTexture('tex-salpicon', 32, scene, false), cs = ts.getContext(), gs = cs.createRadialGradient(16, 16, 2, 16, 16, 15);
    gs.addColorStop(0, 'rgba(255,255,255,0)'); gs.addColorStop(0.6, 'rgba(255,255,255,0.8)'); gs.addColorStop(1, 'rgba(255,255,255,0)'); cs.fillStyle = gs; cs.fillRect(0, 0, 32, 32); ts.update(); ts.hasAlpha = true;
    const sp = new B.ParticleSystem('salpicones', P.salpiconMax ?? 3000, scene);
    sp.particleTexture = ts; sp.emitter = V(0, 0.25, 0); sp.minEmitBox = V(-35, 0, -35); sp.maxEmitBox = V(35, 0.1, 35);
    sp.direction1 = V(-0.2, 1, -0.2); sp.direction2 = V(0.2, 2, 0.2); sp.minEmitPower = 0.5; sp.maxEmitPower = 1.2; sp.gravity = V(0, -9.8, 0);
    sp.minLifeTime = 0.15; sp.maxLifeTime = 0.35; sp.minSize = 0.08; sp.maxSize = 0.25; sp.color1 = new B.Color4(0.85, 0.9, 0.95, 0.6); sp.color2 = new B.Color4(0.85, 0.9, 0.95, 0.4); sp.colorDead = new B.Color4(1, 1, 1, 0);
    sp.emitRate = 0; this.salpicones = sp;
    // rayo: tubo zigzag emisivo (se regenera en cada descarga)
    this.matRayo = new B.StandardMaterial('mat-rayo', scene); this.matRayo.disableLighting = true; this.matRayo.emissiveColor = new B.Color3(0.85, 0.9, 1); this.matRayo.fogEnabled = false;
    this.rayo = null; this.tRayo = 0;
    this.sobre = true;
  }

  get actual() { return this.objetivo; }
  /** Cambia el clima (transición gradual). */
  setClima(id) {
    const c = CLIMAS_VISUALES.find((x) => x.id === id); if (!c) return;
    this.objetivo = c; try { localStorage.setItem('submarino.climaVisual', id); } catch { /* sin almacenamiento */ }
  }
  siguiente() { const i = CLIMAS_VISUALES.indexOf(this.objetivo); this.setClima(CLIMAS_VISUALES[(i + 1) % CLIMAS_VISUALES.length].id); return this.objetivo; }

  _descarga(cam) {
    const B = BABYLON, scene = this.sm.scene;
    this.rayo?.dispose();
    const a = Math.random() * Math.PI * 2, dist = 350 + Math.random() * 600, x0 = cam.x + Math.cos(a) * dist, z0 = cam.z + Math.sin(a) * dist;
    const path = []; let x = x0, z = z0;
    for (let y = 420; y > 0; y -= 18 + Math.random() * 22) { path.push(V(x, y, z)); x += (Math.random() - 0.5) * 28; z += (Math.random() - 0.5) * 28; }
    path.push(V(x, 0, z));
    this.rayo = B.MeshBuilder.CreateTube('rayo', { path, radius: 1.6, tessellation: 5 }, scene); this.rayo.material = this.matRayo; this.rayo.isPickable = false;
    this.tRayo = 0.25; this.flash = 1;
    this.sonido?.trueno?.(Math.max(0.3, 1 - dist / 1100), dist / 340); // el sonido llega con retraso (343 m/s)
  }

  /** Llamar cada fotograma después de actualizar el agua y la imagen. camY: altura de la cámara (m). */
  update(dt, cam, agua) {
    const sm = this.sm, scene = sm.scene, e = this.estado, o = this.objetivo, k = Math.min(1, dt * 0.35);
    this.t += dt;
    for (const c of CAMPOS) e[c] = lerp(e[c], o[c], k);
    for (const c of ['tinte', 'luzNube', 'sombraNube']) for (let i = 0; i < 3; i++) e[c][i] = lerp(e[c][i], o[c][i], k);
    const sobre = agua && cam.y > 0.3; this.sobre = sobre;
    // mar: oleaje y espuma (también se notan desde abajo)
    Reloj.climaOleaje = e.oleaje; Reloj.espuma = e.espuma; Reloj.lluvia = agua ? e.lluvia : 0;
    // rayos
    if (agua && e.rayos > 0.5) { this.proxRayo -= dt; if (this.proxRayo <= 0) { this.proxRayo = 4 + Math.random() * 9; this._descarga(cam); } }
    this.flash = Math.max(0, this.flash - dt * 3.5);
    if (this.rayo) { this.tRayo -= dt; this.rayo.setEnabled(sobre && this.tRayo > 0 && Math.sin(this.t * 60) > -0.3); if (this.tRayo <= 0) { this.rayo.dispose(); this.rayo = null; } }
    const parpadeo = this.flash * (0.6 + 0.4 * Math.sin(this.t * 47));
    // nubes
    const ver = sobre;
    if (this.nubes.isEnabled() !== ver) this.nubes.setEnabled(ver);
    if (ver) {
      const sd = sm.sun.direction.scale(-1).normalize(), m = this.matNubes;
      m.setFloat('tiempo', this.t); m.setFloat('cobertura', e.nubes); m.setFloat('oscuridad', e.oscuridad); m.setFloat('relampago', parpadeo);
      this._colLuz.set(e.luzNube[0], e.luzNube[1], e.luzNube[2]);
      this._colSombra.set(e.sombraNube[0], e.sombraNube[1], e.sombraNube[2]);
      this._viento.set(e.viento, 0.35 * e.viento);
      m.setColor3('colorLuz', this._colLuz); m.setColor3('colorSombra', this._colSombra);
      m.setVector3('solDir', sd); m.setVector2('viento', this._viento);
      if (this.ocean.cielo.hdri) this.ocean.cielo.hdri.level = e.cielo;
    }
    // lluvia y salpicaduras (solo sobre el agua; se detienen cuando no llueve para 0 coste CPU)
    const llueve = sobre && e.lluvia > 0.01;
    this.lluvia.emitRate = llueve ? e.lluvia * this._lluviaRateMax : 0;
    this.salpicones.emitRate = llueve ? e.lluvia * this._salpiconRateMax : 0;
    if (llueve !== this._lluviaActiva) {
      this._lluviaActiva = llueve;
      if (llueve) { this.lluvia.start(); this.salpicones.start(); } else { this.lluvia.stop(); this.salpicones.stop(); }
    }
    if (llueve) {
      this.lluvia.emitter.set(cam.x, cam.y + 26, cam.z); this.salpicones.emitter.set(cam.x, 0.25, cam.z);
      const w = e.viento * 0.25; this.lluvia.direction1.set(w - 0.1, -1, w * 0.4 - 0.1); this.lluvia.direction2.set(w + 0.1, -1, w * 0.4 + 0.1);
    }
    // luz: color y fuerza del sol, ambiente, niebla y destellos
    const ti = e.tinte;
    if (!agua) { sm.sun.diffuse.set(1, 1, 1); sm.ambient.diffuse.set(1, 1, 1); this.sonido?.setLluvia?.(0, false); return; } // taller: luz neutra
    sm.sun.diffuse.set(ti[0], ti[1] * 0.98, ti[2] * 0.95);
    sm.sun.intensity *= e.sol; sm.ambient.intensity *= 0.55 + 0.45 * e.sol;
    sm.ambient.diffuse.set(ti[0], ti[1], ti[2]);
    sm.ambient.intensity += parpadeo * (sobre ? 2.6 : 0.35);
    if (sobre) {
      scene.fogDensity = e.niebla;
      const g = 0.35 + 0.5 * (1 - e.oscuridad);
      const tf = (x) => 0.55 + 0.45 * x; scene.fogColor.set(g * tf(ti[0]) * 0.95, g * tf(ti[1]), g * tf(ti[2]) * 1.02); // bruma con el tono del clima, suavizado scene.clearColor.set(scene.fogColor.r, scene.fogColor.g, scene.fogColor.b, 1);
    } else if (agua) {
      // bajo el agua el mal tiempo deja pasar menos luz
      Reloj.caustica *= e.sol;
    }
    this.sonido?.setLluvia?.(sobre ? e.lluvia : agua ? e.lluvia * 0.25 : 0, !sobre);
  }
}
