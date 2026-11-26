import test from 'node:test';
import assert from 'node:assert/strict';
import { crearMisiones, ProgresoMision, guiaHaciaPunto, textoSeguimiento, normalizarMisiones, cargarMisiones, registrarMisionCompletada, CLAVE_MISIONES } from '../../src/modules/trials/Misiones.js';
import { entradaDesdeEvento } from '../../src/modules/trials/BitacoraAprendizaje.js';

const ctx = (extra = {}) => ({ profTitanicM: 130, profDisenoM: 200, ...extra });
const mision = (id, c = ctx()) => crearMisiones(c).find((m) => m.id === id);
const muestra = (o = {}) => ({ t: 0, depthM: 0, soc: 0.9, powered: true, colapsado: false, profDisenoM: 200, dist: {}, ...o });
const almacen = () => { const d = new Map(); return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => d.set(k, v), d }; };

test('hay misiones con objetivos y criterios; la disponibilidad depende del diseño y explica el requisito', () => {
  const todas = crearMisiones(ctx());
  assert.deepEqual(todas.map((m) => m.id), ['titanic', 'popa', 'prudente', 'estable']);
  assert.ok(todas.every((m) => m.disponible && m.requisito === null && m.objetivos.length >= 1 && m.competencia));
  const debil = crearMisiones(ctx({ profDisenoM: 40 }));
  const t = debil.find((m) => m.id === 'titanic'), e = debil.find((m) => m.id === 'estable'), p = debil.find((m) => m.id === 'prudente');
  assert.equal(t.disponible, false); assert.match(t.requisito, /130 m.*40 m/);
  assert.equal(e.disponible, false); assert.equal(p.disponible, true);
  assert.equal(crearMisiones({}).every((m) => !m.disponible || m.id === undefined), false); // sin datos nada se ofrece como alcanzable
});

test('los objetivos se cumplen en orden y lo cumplido no se pierde', () => {
  const p = new ProgresoMision(mision('titanic'));
  p.actualizar(muestra({ t: 1, depthM: 20, dist: { titanic: 30 } })); // cerca pero aún no bajó: no cuenta
  assert.equal(p.cumplidos, 0);
  p.actualizar(muestra({ t: 2, depthM: 105, dist: { titanic: 300 } })); // bajó (130-30=100)
  assert.equal(p.cumplidos, 1); assert.equal(p.estado, 'activa');
  p.actualizar(muestra({ t: 3, depthM: 40, dist: { titanic: 300 } })); // sube: el primer objetivo sigue hecho
  assert.equal(p.cumplidos, 1);
  p.actualizar(muestra({ t: 4, depthM: 60, dist: { titanic: 10 } })); // cerca pero por encima del nivel del pecio
  assert.equal(p.estado, 'activa');
  p.actualizar(muestra({ t: 5, depthM: 110, dist: { titanic: 55 } }));
  assert.equal(p.estado, 'completada'); assert.equal(p.duracionS, 5);
  p.actualizar(muestra({ t: 6, colapsado: true })); assert.equal(p.estado, 'completada'); // una misión cerrada no cambia
});

test('fallos: colapso, sin energía y superar la profundidad de diseño (solo en la misión prudente)', () => {
  const a = new ProgresoMision(mision('titanic')); a.actualizar(muestra({ t: 1, colapsado: true }));
  assert.equal(a.estado, 'fallida'); assert.match(a.motivoFallo, /colapsó/);
  const b = new ProgresoMision(mision('popa')); b.actualizar(muestra({ t: 1, powered: false }));
  assert.equal(b.estado, 'fallida'); assert.match(b.motivoFallo, /energía/);
  const c = new ProgresoMision(mision('prudente')); c.actualizar(muestra({ t: 1, depthM: 210 }));
  assert.equal(c.estado, 'fallida'); assert.match(c.motivoFallo, /diseño/);
  const d = new ProgresoMision(mision('titanic')); d.actualizar(muestra({ t: 1, depthM: 210 }));
  assert.notEqual(d.estado, 'fallida'); // en las demás misiones pasarse del diseño no es un fallo propio (lo avisa el HUD)
});

test('inmersión prudente: exige volver a la superficie con batería suficiente', () => {
  const p = new ProgresoMision(mision('prudente'));
  p.actualizar(muestra({ t: 1, depthM: 160 })); assert.equal(p.cumplidos, 1);
  p.actualizar(muestra({ t: 2, depthM: 2, soc: 0.2 })); assert.equal(p.estado, 'activa'); // batería baja: no basta
  p.actualizar(muestra({ t: 3, depthM: 2, soc: 0.5 })); assert.equal(p.estado, 'completada');
});

test('profundidad estable: acumula tiempo de simulación y se reinicia al salir del margen; pausa (t igual) no suma', () => {
  const p = new ProgresoMision(mision('estable'));
  let t = 0; const paso = (depthM, dt) => { t += dt; return p.actualizar(muestra({ t, depthM })); };
  for (let i = 0; i < 15; i++) paso(51, 1); assert.equal(p.estado, 'activa'); assert.ok(p.valores[0] >= 14 && p.valores[0] <= 15);
  paso(60, 1); assert.equal(p.valores[0], 0); // se salió ±3 m
  for (let i = 0; i < 10; i++) paso(50, 1); const v = p.valores[0];
  for (let i = 0; i < 100; i++) p.actualizar(muestra({ t, depthM: 50 })); // mismo t: simulación en pausa
  assert.equal(p.valores[0], v);
  for (let i = 0; i < 12; i++) paso(49, 1); assert.equal(p.estado, 'completada');
  const salto = new ProgresoMision(mision('estable')); salto.actualizar(muestra({ t: 0, depthM: 50 })); salto.actualizar(muestra({ t: 500, depthM: 50 }));
  assert.ok(salto.valores[0] <= 1, 'un salto de tiempo grande no regala segundos');
});

test('guía hacia un punto: distancia y lado según el rumbo (derecha > 0)', () => {
  const o = { x: 0, z: 0 };
  let g = guiaHaciaPunto({ x: 0, z: -100 }, { x: 0, z: 0 }, 0); assert.equal(Math.round(g.distM), 100); assert.equal(g.lado, 'al frente');
  g = guiaHaciaPunto({ x: -50, z: 0 }, o, 0); assert.equal(g.lado, 'a tu derecha'); assert.ok(g.relDeg > 80 && g.relDeg < 100);
  g = guiaHaciaPunto({ x: 50, z: 0 }, o, 0); assert.equal(g.lado, 'a tu izquierda');
  g = guiaHaciaPunto({ x: 0, z: 100 }, o, 0); assert.equal(g.lado, 'detrás');
  g = guiaHaciaPunto({ x: -50, z: 0 }, o, Math.PI / 2); assert.equal(g.lado, 'al frente'); // girando hacia el punto
  assert.ok(Math.abs(guiaHaciaPunto({ x: 0, z: 0 }, { x: NaN, z: NaN }, NaN).relDeg) <= 180);
});

test('texto de seguimiento: máximo 3 líneas y estados finales claros', () => {
  const p = new ProgresoMision(mision('titanic'));
  const l = textoSeguimiento(p, { nombre: 'Titanic', distM: 64.4, lado: 'a tu derecha' });
  assert.equal(l.length, 3); assert.match(l[0], /Primer contacto.*0\/2/); assert.match(l[2], /Titanic: 64 m, a tu derecha/);
  p.actualizar(muestra({ t: 1, colapsado: true })); assert.match(textoSeguimiento(p)[0], /^✖/); assert.match(textoSeguimiento(p)[1], /colapsó/);
  const q = new ProgresoMision(mision('estable')); for (let t = 0; t <= 5; t++) q.actualizar(muestra({ t, depthM: 50 }));
  assert.match(textoSeguimiento(q)[1], /\(5\/20 s\)/);
});

test('persistencia: normaliza datos externos, cuenta veces y no lanza sin almacenamiento', () => {
  assert.deepEqual(normalizarMisiones(null), { completadas: {} });
  assert.deepEqual(normalizarMisiones({ completadas: [1] }), { completadas: {} });
  const n = normalizarMisiones({ completadas: { titanic: { veces: 3, ultima: '2026-11-21T10:00:00Z' }, 'MAL ID': { veces: 1 }, popa: { veces: -5, ultima: 'basura' }, x: 7 } });
  assert.deepEqual(Object.keys(n.completadas).sort(), ['popa', 'titanic']);
  assert.equal(n.completadas.popa.veces, 1); assert.equal(n.completadas.popa.ultima, null);
  const a = almacen();
  registrarMisionCompletada(a, 'titanic', Date.UTC(2026, 10, 21)); registrarMisionCompletada(a, 'titanic', Date.UTC(2026, 10, 22));
  assert.equal(cargarMisiones(a).completadas.titanic.veces, 2);
  assert.equal(registrarMisionCompletada(a, '<script>', 0).completadas['<script>'], undefined);
  assert.doesNotThrow(() => registrarMisionCompletada(null, 'titanic'));
  a.d.set(CLAVE_MISIONES, '{roto'); assert.deepEqual(cargarMisiones(a), { completadas: {} });
  assert.doesNotThrow(() => registrarMisionCompletada({ getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('y'); } }, 'popa'));
});

test('bitácora: misión cumplida y fallida (la falla también enseña); sin título no se registra', () => {
  const ok = entradaDesdeEvento('mision-completada', { titulo: 'Primer contacto con el Titanic', duracionS: 312.4, profundidadMaxM: 131.27 });
  assert.equal(ok.tipo, 'mision'); assert.equal(ok.fase, 'X'); assert.equal(ok.exito, true); assert.match(ok.titulo, /Titanic/); assert.match(ok.resultado, /312 s.*131,?\.?3? ?m|131/);
  const mal = entradaDesdeEvento('mision-fallida', { titulo: 'Inmersión prudente', motivo: 'Superaste la profundidad de diseño', profundidadMaxM: 210 });
  assert.equal(mal.exito, false); assert.match(mal.resultado, /no lograda.*Superaste/);
  assert.equal(entradaDesdeEvento('mision-completada', {}), null);
});
