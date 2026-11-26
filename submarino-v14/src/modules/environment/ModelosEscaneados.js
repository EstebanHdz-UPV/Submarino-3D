// Modelos 3D escaneados de la realidad (Poly Haven, CC0): rocas y peñascos en el fondo, conchas, restos alrededor
// del Titanic (barriles y cajas), boyas en la superficie y salvavidas en la plataforma. Todo son instancias.
import { aplicarDetalle, TIPO, Reloj } from '../render/Realismo.js';
import { SLog } from '../../core/SLog.js';
import { perfil } from '../../core/Calidad.js';

const RUTA = 'assets/models/escaneados/';
const NOMBRES = ['boulder_01', 'namaqualand_boulder_02', 'namaqualand_boulder_04', 'coast_rocks_01', 'rock_07', 'rock_09', 'lambis_shell', 'ocean_buoy', 'lifebuoy', 'barrel_03', 'wooden_crate_02', 'old_military_crate'];

export class ModelosEscaneados {
  constructor(sm, seabed, { titanic, plataforma } = {}) {
    this.sm = sm; this.seabed = seabed; this.titanic = titanic; this.plataforma = plataforma;
    this.tpl = {}; this.colisiones = []; this.boyas = []; this.listo = false;
    const B = BABYLON, scene = sm.scene;
    this.fondo = new B.TransformNode('escaneados-fondo', scene);
    this.restos = new B.TransformNode('escaneados-restos-titanic', scene);
    this.superficie = new B.TransformNode('escaneados-superficie', scene);
    let seed = 4242; this.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  async cargar() {
    const B = BABYLON, scene = this.sm.scene, k = perfil().modelos;
    // En perfiles medios/bajos se omite coast_rocks_01 (18,4 MB) y se carga en lotes pequeños para evitar picos de RAM/VRAM.
    const lista = k < 1 ? NOMBRES.filter((n) => n !== 'coast_rocks_01') : NOMBRES;
    for (let i = 0; i < lista.length; i += 2) {
      await Promise.all(lista.slice(i, i + 2).map(async (n) => {
        try {
          const res = await B.ImportMeshAsync(`${RUTA}${n}/${n}_1k.gltf`, scene);
          const raiz = res.meshes[0];
          const conGeo = res.meshes.filter((m) => m.getTotalVertices?.() > 0);
          for (const m of conGeo) {
            m.isVisible = false; m.isPickable = false;
            const mt = m.material;
            if (mt && !mt.metadata?.escaneado) { // cáusticas, absorción del agua y microdetalle como el resto del mundo
              mt.metadata = { ...(mt.metadata || {}), escaneado: true };
              if (mt.getClassName?.() === 'PBRMaterial') { mt.backFaceCulling = false; aplicarDetalle(mt, { tipo: TIPO.ninguno, caustica: n !== 'ocean_buoy' && n !== 'lifebuoy' }); }
            }
          }
          const { min, max } = raiz.getHierarchyBoundingVectors(true);
          this.tpl[n] = { raiz, tam: max.subtract(min), base: min.y };
        } catch (e) { SLog.warn('ModelosEscaneados', `No se pudo cargar ${n}`, e?.message ?? String(e)); }
      }));
    }
    this._colocar();
    this.listo = true;
    return this;
  }

  /** Coloca una copia (instancias) del modelo `n` con un tamaño mayor `alto` (m) o una escala dada. */
  _poner(n, padre, pos, { tamano = null, escala = 1, rotY = 0, inclinar = 0, hundir = 0.2, colision = false, congelar = true } = {}) {
    const t = this.tpl[n]; if (!t) return null;
    const k = tamano ? tamano / Math.max(t.tam.x, t.tam.y, t.tam.z) : escala;
    const c = t.raiz.instantiateHierarchy(padre, undefined, (src, cl) => { cl.isPickable = false; if (cl.getClassName?.() === 'InstancedMesh') cl.isVisible = true; });
    if (!c) return null;
    c.position.set(pos.x, pos.y - t.base * k - t.tam.y * k * hundir, pos.z);
    c.scaling.scaleInPlace(k);
    c.rotationQuaternion = null; c.rotation.set(inclinar * (this.rnd() - 0.5), rotY, inclinar * (this.rnd() - 0.5));
    if (colision) this.colisiones.push({ x: pos.x, y: pos.y + t.tam.y * k * 0.2, z: pos.z, ax: t.tam.x * k * 0.45, ay: t.tam.y * k * 0.5, az: t.tam.z * k * 0.45, rot: rotY });
    if (congelar) c.getChildMeshes().forEach((m) => { m.computeWorldMatrix(true); m.freezeWorldMatrix(); });
    return c;
  }

  _colocar() {
    const B = BABYLON, sb = this.seabed, r = this.rnd, V = (x, y, z) => new B.Vector3(x, y, z);
    const enFondo = (x, z) => V(x, sb.heightAt(x, z), z);
    const plat = this.plataforma?.centro ?? V(0, 0, 0);
    const lejosPlat = (x, z) => Math.hypot(x - plat.x, z - plat.z) > 32;
    // 1) peñascos y rocas sueltas por todo el fondo explorable (los grandes son sólidos)
    const rocas = [['boulder_01', 2.5, 8], ['namaqualand_boulder_02', 3, 9], ['namaqualand_boulder_04', 2.5, 7], ['rock_07', 1.2, 4.5], ['rock_09', 0.8, 3]];
    const k = perfil().modelos;
    for (let i = 0; i < Math.round(230 * k); i++) {
      const a = r() * Math.PI * 2, d = 12 + Math.sqrt(r()) * 330, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!lejosPlat(x, z) || (this.titanic && this.titanic.distancia(V(x, 0, z)) < 40)) continue;
      const [n, t0, t1] = rocas[i % rocas.length], tam = t0 + r() * r() * (t1 - t0);
      this._poner(n, this.fondo, enFondo(x, z), { tamano: tam, rotY: r() * 6.28, inclinar: 0.5, hundir: 0.25, colision: tam > 3 });
    }
    // 2) campos de roca costera (escaneo de 60 x 42 m) como afloramientos del arrecife
    for (const [x, z, s] of [[-150, 60, 0.9], [130, -150, 1.1], [-60, -210, 0.8], [210, 120, 1.0]]) {
      if (!lejosPlat(x, z)) continue;
      this._poner('coast_rocks_01', this.fondo, enFondo(x, z), { escala: s, rotY: r() * 6.28, hundir: 0.35, colision: false });
    }
    // 3) conchas sobre la arena
    for (let i = 0; i < Math.round(90 * k); i++) { const a = r() * 6.28, d = 6 + Math.sqrt(r()) * 220, x = Math.cos(a) * d, z = Math.sin(a) * d; this._poner('lambis_shell', this.fondo, enFondo(x, z), { tamano: 0.2 + r() * 0.15, rotY: r() * 6.28, inclinar: 0.6, hundir: 0.1 }); }
    // 4) restos del Titanic: barriles, cajas de madera y cajas militares semienterrados en el lodo
    if (this.titanic) {
      const T = this.titanic, piezas = ['barrel_03', 'wooden_crate_02', 'old_military_crate'];
      for (let i = 0; i < 34; i++) {
        const lx = (r() - 0.5) * 70, lz = -90 + r() * 170;
        if (Math.abs(lx) < 16 && lz > -72 && lz < 72) continue; // no dentro del casco
        const w = T._mundo(V(lx, 0, lz));
        this._poner(piezas[i % 3], this.restos, enFondo(w.x, w.z), { escala: 1 + r() * 0.3, rotY: r() * 6.28, inclinar: 1.4, hundir: 0.35 });
      }
    }
    // 5) boyas de señalización en la superficie, cerca del punto de inmersión
    for (const [x, z] of [[38, -26], [-48, 22], [14, 70]]) { const b = this._poner('ocean_buoy', this.superficie, V(x, 0, z), { tamano: 3.2, rotY: r() * 6.28, hundir: 0.32, congelar: false }); if (b) this.boyas.push({ n: b, x, z, y0: b.position.y, f: r() * 6 }); }
    // 6) salvavidas colgados en la barandilla de la cubierta superior de la plataforma
    if (this.plataforma) for (const [dx, dz, ry] of [[16.1, -6, Math.PI / 2], [16.1, 6, Math.PI / 2], [-16.1, 0, -Math.PI / 2], [0, -16.1, 0]]) this._poner('lifebuoy', this.plataforma.root, V(plat.x + dx, 30.6, plat.z + dz), { tamano: 0.8, rotY: ry, hundir: 0 });
  }

  /** Visibilidad (fondo, restos del Titanic, superficie) y vaivén de las boyas con el oleaje. */
  update(dt, { fondo, titanic, agua }) {
    if (!this.listo) return;
    if (this.fondo.isEnabled() !== fondo) this.fondo.setEnabled(fondo);
    if (this.restos.isEnabled() !== titanic) this.restos.setEnabled(titanic);
    if (this.superficie.isEnabled() !== agua) this.superficie.setEnabled(agua);
    if (agua) for (const b of this.boyas) {
      const t = Reloj.t, k = Reloj.oleaje;
      b.n.position.y = b.y0 + Math.sin(t * 0.9 + b.f) * 0.35 * k;
      b.n.rotation.x = Math.sin(t * 0.7 + b.f) * 0.12 * k; b.n.rotation.z = Math.cos(t * 0.8 + b.f) * 0.1 * k;
    }
  }
}
