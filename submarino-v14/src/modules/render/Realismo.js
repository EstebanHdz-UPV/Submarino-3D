// Realismo de superficies (solo aspecto): un "plugin" de material PBR que genera en la GPU, por píxel y sin
// texturas extra, el detalle fino de cada superficie: losetas anecoicas y desgaste del casco, metal pintado
// con desconchones, bronce pulido de la hélice, piel de peces, medusas, oleaje del mar, cáusticas de luz
// y absorción selectiva del color bajo el agua. Al ser procedural no se pixela al acercar la cámara.

/** Estado global que los shaders leen en cada fotograma (lo actualiza main.js). */
export const Reloj = {
  t: 0,            // tiempo (s)
  caustica: 0,     // intensidad de las cáusticas (0 sobre el agua o en lo profundo)
  absorcion: 0,    // coeficiente de absorción del agua (1/m); 0 con la cámara sobre el agua
  superficieY: 0,  // altura de la superficie del mar (y de Babylon)
  oleaje: 1,       // escala del oleaje
  detalle: 1,      // 1 = detalle procedural completo; 0 = simplificado (equipos lentos)
  casco: [0, -9999, 0, 0, 0, 0, 1, 0], // centro xyz + radio, eje xyz + medio largo: el mar no se dibuja dentro del submarino
  climaOleaje: 1, espuma: 0, lluvia: 0, // estado del clima visual (Clima.js)
  sol: [0.45, 0.741, 0.498, 1] // dirección hacia el sol (xyz) e intensidad: luz que atraviesa las olas
};

// Las mismas 7 ondas de Gerstner que dibuja el shader del mar (dirección x, z, longitud m, amplitud m).
const ONDAS = [[1.0, 0.35, 48, 0.55], [0.7, 1.0, 27, 0.32], [-0.4, 1.0, 14, 0.17], [1.0, -0.6, 8.5, 0.09], [-1.0, -0.2, 4.6, 0.045], [0.85, 0.55, 72, 0.7], [0.2, -1.0, 2.8, 0.022]]
  .map(([x, z, L, A]) => { const n = Math.hypot(x, z), k = 6.28318 / L; return { dx: x / n, dz: z / n, k, c: Math.sqrt(9.81 / k), A }; });
/** Altura de la superficie del mar (m) en (x, z): coincide con lo que se ve, para que los objetos floten sobre la ola real. */
export function alturaOla(x, z, t = Reloj.t, escala = Reloj.oleaje) {
  let y = 0;
  for (const o of ONDAS) y += o.A * escala * Math.sin(o.k * (o.dx * x + o.dz * z - o.c * t));
  return y;
}

// Tipos de superficie (RD_TIPO) y de animación de vértices (RD_ANIM).
export const TIPO = { ninguno: 0, casco: 1, pintura: 2, oscuro: 3, bronce: 4, cromo: 5, generico: 6, suelo: 7, industrial: 8, rejilla: 9, roca: 10, carbono: 11, titanio: 12, gelcoat: 13, titanic: 14, pez: 20, medusa: 21, manta: 22, tiburon: 23, tortuga: 24, ballena: 25, calamar: 26, rape: 27, bentos: 28, mar: 30 };
export const ANIM = { ninguna: 0, pez: 1, medusa: 2, manta: 3, olas: 4, aletas: 5, cetaceo: 6, brazos: 7, tentaculos: 8 };

const GLSL_RUIDO = `
float r_hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float r_hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float r_noise3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(r_hash13(i),r_hash13(i+vec3(1.,0.,0.)),f.x),mix(r_hash13(i+vec3(0.,1.,0.)),r_hash13(i+vec3(1.,1.,0.)),f.x),f.y),
             mix(mix(r_hash13(i+vec3(0.,0.,1.)),r_hash13(i+vec3(1.,0.,1.)),f.x),mix(r_hash13(i+vec3(0.,1.,1.)),r_hash13(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
float r_fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*r_noise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s/.9375; }
float r_fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*r_noise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s/.875; }
`;

const GLSL_FRAG = `
// Cáusticas: luz del sol enfocada por las olas (patrón periódico animado).
float r_caustica(vec2 uv, float time){
  vec2 p = mod(uv*6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = .005;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.5 / float(n+1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0/length(vec2(p.x / (sin(i.x+t)/inten), p.y / (cos(i.y+t)/inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.5);
}
// Relieve por gradiente de superficie (sin tangentes): perturba la normal con una altura h (m).
vec3 r_bump(vec3 N, vec3 pos, float h, float k){
  vec3 dpdx=dFdx(pos), dpdy=dFdy(pos);
  float dhx=dFdx(h)*k, dhy=dFdy(h)*k;
  vec3 r1=cross(dpdy,N), r2=cross(N,dpdx);
  float det=dot(dpdx,r1);
  vec3 g=sign(det)*(dhx*r1+dhy*r2);
  return normalize(abs(det)*N - g);
}
// Coordenadas 2D de un plano de proyección según la normal dominante (triplanar simple).
vec2 r_plano(vec3 p, vec3 n){ vec3 a=abs(n); return a.x>a.y && a.x>a.z ? p.zy : (a.y>a.z ? p.xz : p.xy); }
float rdRoughG = -1.0; float rdMetalG = -1.0; vec3 rdEmisG = vec3(0.0);
`;

// Los uniformes viven en el bloque UBO del material (los declara Babylon a partir de getUniforms).

// ------------------------------------------------------------------ vértices
const VERT_DEF = `#ifdef RDETALLE
varying vec3 rdObj; varying vec3 rdLoc; varying vec3 rdNrm; varying vec3 rdEsc; varying float rdOla;
${GLSL_RUIDO}
#endif`;

const VERT_POS = `#ifdef RDETALLE
rdOla = 0.0;
#if RD_ANIM > 0
#ifdef INSTANCES
vec3 rdIP = world3.xyz;
#else
vec3 rdIP = world[3].xyz;
#endif
float rdPh = dot(rdIP, vec3(0.37, 0.11, 0.53));
#endif
#if RD_ANIM == 1
  // Pez: onda lateral que crece hacia la cola (natación carangiforme).
  float rdTail = smoothstep(0.3, -0.5, positionUpdated.z);
  float rdW = sin(rdTiempo*rdAnim.x - positionUpdated.z*rdAnim.y + rdPh);
  positionUpdated.x += rdW * rdAnim.z * (0.12 + rdTail*rdTail*1.2);
#endif
#if RD_ANIM == 2
  // Medusa: la campana late y los tentáculos ondulan con retraso.
  float rdPul = sin(rdTiempo*rdAnim.x + rdPh);
  if (positionUpdated.y > -0.08) {
    float k = 1.0 + 0.13*rdPul*smoothstep(0.45, 0.0, positionUpdated.y);
    positionUpdated.xz *= k; positionUpdated.y *= 1.0 - 0.10*rdPul;
  } else {
    float prof = -positionUpdated.y;
    positionUpdated.x += sin(rdTiempo*1.3 - prof*2.6 + rdPh + positionUpdated.z*4.0) * 0.12 * prof;
    positionUpdated.z += cos(rdTiempo*1.1 - prof*2.2 + rdPh*1.7 + positionUpdated.x*4.0) * 0.12 * prof;
    positionUpdated.xz *= 1.0 + 0.08*sin(rdTiempo*rdAnim.x + rdPh - 0.8);
  }
#endif
#if RD_ANIM == 3
  // Manta: aleteo de las alas, más amplio en las puntas.
  float ax = abs(positionUpdated.x);
  positionUpdated.y += sin(rdTiempo*rdAnim.x - ax*1.6 + rdPh) * rdAnim.z * pow(ax, 1.5);
  positionUpdated.y += sin(rdTiempo*rdAnim.x*0.5 - positionUpdated.z*3.0 + rdPh) * 0.03 * smoothstep(-0.2, -0.6, positionUpdated.z);
#endif
#if RD_ANIM == 5
  // Tortuga: las aletas (fuera del caparazón) baten arriba y abajo; las delanteras más que las traseras.
  float axT = abs(positionUpdated.x) - rdAnim.w;
  if (axT > 0.0) {
    float del = step(0.0, positionUpdated.z);
    float bat = sin(rdTiempo * rdAnim.x + rdPh + (1.0 - del) * 1.4);
    positionUpdated.y += bat * axT * rdAnim.z * mix(0.45, 1.0, del);
    positionUpdated.z -= abs(bat) * axT * 0.25 * del;
  }
#endif
#if RD_ANIM == 6
  // Cetáceos (delfín, ballena): ondulación VERTICAL que crece hacia la aleta caudal.
  float colaC = smoothstep(0.15, -0.5, positionUpdated.z);
  positionUpdated.y += sin(rdTiempo * rdAnim.x - positionUpdated.z * rdAnim.y + rdPh) * rdAnim.z * (0.05 + colaC * colaC * 1.4);
#endif
#if RD_ANIM == 7
  // Calamar: brazos ondulantes detrás del manto y aletas laterales que se agitan.
  if (positionUpdated.z < -0.05) {
    float lz = -positionUpdated.z;
    positionUpdated.x += sin(rdTiempo * 2.2 - lz * 7.0 + rdPh + positionUpdated.y * 9.0) * 0.06 * lz;
    positionUpdated.y += cos(rdTiempo * 1.9 - lz * 6.0 + rdPh + positionUpdated.x * 9.0) * 0.06 * lz;
  }
  if (abs(positionUpdated.x) > 0.08 && positionUpdated.z > 0.25) positionUpdated.y += sin(rdTiempo * 5.0 + rdPh) * (abs(positionUpdated.x) - 0.08) * 0.6;
#endif
#if RD_ANIM == 8
  // Anémonas y algas del bentos: los tentáculos se mecen con la corriente (más en la punta).
  float hA = max(0.0, positionUpdated.y - rdAnim.w);
  positionUpdated.x += sin(rdTiempo * rdAnim.x + rdPh + positionUpdated.z * 8.0) * hA * hA * rdAnim.z;
  positionUpdated.z += cos(rdTiempo * rdAnim.x * 0.8 + rdPh + positionUpdated.x * 8.0) * hA * hA * rdAnim.z;
#endif
#if RD_ANIM == 4
  // Oleaje: suma de ondas de Gerstner en coordenadas del mundo.
  vec2 wp = positionUpdated.xz + rdIP.xz;
  float fade = clamp(1.0 - length(positionUpdated.xz)/2200.0, 0.0, 1.0);
  vec3 dsp = vec3(0.0); vec3 tx = vec3(1.0,0.0,0.0); vec3 tz = vec3(0.0,0.0,1.0);
  vec4 ondas[7];
  ondas[5] = vec4(normalize(vec2(0.85, 0.55)), 72.0, 0.7);   // mar de fondo largo (swell)
  ondas[6] = vec4(normalize(vec2(0.2, -1.0)), 2.8, 0.022);    // rizos cortos
  ondas[0] = vec4(normalize(vec2(1.0, 0.35)), 48.0, 0.55);
  ondas[1] = vec4(normalize(vec2(0.7, 1.0)), 27.0, 0.32);
  ondas[2] = vec4(normalize(vec2(-0.4, 1.0)), 14.0, 0.17);
  ondas[3] = vec4(normalize(vec2(1.0, -0.6)), 8.5, 0.09);
  ondas[4] = vec4(normalize(vec2(-1.0, -0.2)), 4.6, 0.045);
  for (int i = 0; i < 7; i++) {
    vec2 d = ondas[i].xy; float L = ondas[i].z; float A = ondas[i].w * rdAnim.z * fade;
    float k = 6.28318 / L; float c = sqrt(9.81 / k); float Q = min(0.6, 0.13 / max(k * A, 1e-4)); // crestas afiladas sin bucles
    float f = k * (dot(d, wp) - c * rdTiempo);
    float cf = cos(f), sf = sin(f);
    dsp.x += Q*A*d.x*cf; dsp.z += Q*A*d.y*cf; dsp.y += A*sf;
    tx += vec3(-Q*A*k*d.x*d.x*sf, A*k*d.x*cf, -Q*A*k*d.x*d.y*sf);
    tz += vec3(-Q*A*k*d.x*d.y*sf, A*k*d.y*cf, -Q*A*k*d.y*d.y*sf);
  }
  positionUpdated += dsp;
#ifdef NORMAL
  normalUpdated = normalize(cross(tz, tx));
#endif
  rdOla = dsp.y / max(rdAnim.z, 0.05);
#endif
#endif`;

const VERT_FIN = `#ifdef RDETALLE
vec3 rdS = vec3(length(finalWorld[0].xyz), length(finalWorld[1].xyz), length(finalWorld[2].xyz));
rdEsc = rdS; rdLoc = positionUpdated; rdObj = positionUpdated * rdS;
#ifdef NORMAL
rdNrm = normalize(normalUpdated / max(rdS, vec3(1e-4)));
#else
rdNrm = vec3(0.0, 1.0, 0.0);
#endif
#endif`;

// ------------------------------------------------------------------ fragmentos
const FRAG_DEF = `#ifdef RDETALLE
varying vec3 rdObj; varying vec3 rdLoc; varying vec3 rdNrm; varying vec3 rdEsc; varying float rdOla;
${GLSL_RUIDO}
${GLSL_FRAG}
#endif`;

const FRAG_SUPERFICIE = `#ifdef RDETALLE
{
vec3 P = rdObj; vec3 Nn = normalize(rdNrm);
float dist = length(vPositionW - vEyePosition.xyz);
float fadeD = clamp(1.0 - dist / 45.0, 0.0, 1.0);
float H = 0.0; float bumpK = 0.0;
#if RD_TIPO == 1
  // ---- Casco: losetas anecoicas de goma sobre pintura naval, línea de flotación, sal y bioincrustación.
  float Rh = 0.5 * max(rdEsc.x, rdEsc.y);
  vec2 uvT = rdParams.w > 0.5 ? vec2(atan(P.y, P.x) * Rh, P.z) : r_plano(P, Nn);
  vec2 ts = vec2(0.66, 0.44);
  vec2 g = uvT / ts; float fila = floor(g.y); g.x += 0.5 * mod(fila, 2.0);
  vec2 celda = floor(g); vec2 f = fract(g);
  vec2 e = min(f, 1.0 - f) * ts; float borde = min(e.x, e.y);
  float junta = 1.0 - smoothstep(0.003, 0.009, borde);
  float rnd = r_hash12(celda + 17.0);
  float bisel = smoothstep(0.0, 0.035, borde);
  float bajo = smoothstep(0.05 * Rh, -0.35 * Rh, P.y);           // 1 en la panza
  vec3 col = rdColA.rgb * (0.86 + 0.28 * rnd);
  if (rnd > 0.965) col *= 0.62;                                   // losetas reemplazadas (más nuevas y negras)
  col = mix(col, rdColB.rgb * (0.9 + 0.2 * rnd), bajo * rdParams.x); // pintura antiincrustante bajo la flotación
  float sal = smoothstep(0.55, 0.9, r_noise3(vec3(uvT.x * 7.0, P.y * 0.55, P.z * 0.4)) * (0.6 + 0.6 * r_fbm3(P * 1.3)));
  col = mix(col, vec3(0.42, 0.44, 0.45), sal * 0.28 * (1.0 - bajo));   // chorreones de sal en la parte alta
  float bio = smoothstep(0.52, 0.78, r_fbm(P * 1.6 + 3.0)) * (0.35 + 0.65 * bajo);
  col = mix(col, vec3(0.13, 0.15, 0.08), bio * 0.55);                  // bioincrustación verde-parda
  col *= mix(1.0, 0.35, junta);
  float mancha = r_fbm3(P * 0.7);
  col *= 0.82 + 0.3 * mancha;
  surfaceAlbedo = col;
  rdRoughG = clamp(0.58 + 0.22 * rnd - sal * 0.1 + bio * 0.2 + junta * 0.2, 0.2, 1.0); rdMetalG = 0.0;
  H = bisel * 0.006 + (r_noise3(P * 22.0) - 0.5) * 0.0012 + bio * 0.002; bumpK = 1.0;
#endif
#if RD_TIPO == 2
  // ---- Metal pintado (timones, carenados): pintura mate con desconchones que dejan ver el acero.
  float n1 = r_fbm(P * 3.0);
  float chip = smoothstep(0.63 - rdParams.y * 0.15, 0.66 - rdParams.y * 0.15, r_fbm(P * 6.0 + 11.0));
  float rasg = smoothstep(0.92, 1.0, r_noise3(vec3(P.x * 2.0, P.y * 90.0, P.z * 2.0))) * 0.8;
  vec3 pint = rdColA.rgb * (0.8 + 0.4 * n1);
  vec3 metal = vec3(0.52, 0.52, 0.5) * (0.8 + 0.3 * r_noise3(P * 40.0));
  float m = max(chip, rasg);
  float sucio = smoothstep(0.45, 0.8, r_fbm3(P * 1.1 + 5.0));
  surfaceAlbedo = mix(mix(pint, pint * vec3(0.7, 0.66, 0.55), sucio * 0.6), metal, m);
  rdRoughG = mix(0.62 + 0.2 * n1, 0.32, m); rdMetalG = m;
  H = (1.0 - chip) * 0.0012 - rasg * 0.0004 + (r_noise3(P * 30.0) - 0.5) * 0.0006; bumpK = 1.0;
#endif
#if RD_TIPO == 3
  // ---- Metal oscuro: acero pavonado con marcas de mecanizado, grasa y arañazos.
  float n1 = r_fbm(P * 4.0);
  float ray = smoothstep(0.88, 1.0, r_noise3(vec3(P.x * 120.0, P.y * 3.0, P.z * 3.0)));
  float grasa = smoothstep(0.5, 0.85, r_fbm3(P * 2.2 + 7.0));
  vec3 base = surfaceAlbedo * rdColA.rgb * (0.75 + 0.5 * n1);
  surfaceAlbedo = mix(base, base * 0.45, grasa) + ray * 0.08;
  rdRoughG = clamp(0.38 + 0.25 * n1 + grasa * 0.25 - ray * 0.2, 0.08, 1.0); rdMetalG = 0.85;
  H = (r_noise3(P * 50.0) - 0.5) * 0.0005 - ray * 0.0003; bumpK = 1.0;
#endif
#if RD_TIPO == 4
  // ---- Bronce níquel-aluminio de la hélice: pulido radial, pátina verdosa en los bordes.
  float ang = atan(P.y, P.x); float rad = length(P.xy);
  float pul = r_noise3(vec3(ang * 3.0, rad * 140.0, P.z * 2.0));
  float pat = smoothstep(0.58, 0.85, r_fbm(P * 9.0));
  vec3 bron = vec3(0.80, 0.56, 0.33) * (0.85 + 0.25 * pul);
  surfaceAlbedo = mix(bron, vec3(0.32, 0.42, 0.33), pat * 0.55);
  rdRoughG = clamp(0.18 + 0.18 * pul + pat * 0.4, 0.05, 1.0); rdMetalG = mix(1.0, 0.3, pat);
  H = (pul - 0.5) * 0.0004; bumpK = 1.0;
#endif
#if RD_TIPO == 5
  // ---- Acero inoxidable cepillado.
  float cep = r_noise3(vec3(P.x * 2.0, P.y * 2.0, P.z * 260.0));
  surfaceAlbedo = vec3(0.72, 0.73, 0.75) * (0.9 + 0.15 * cep);
  rdRoughG = 0.12 + 0.18 * cep; rdMetalG = 1.0;
#endif
#if RD_TIPO == 6
  // ---- Pintura genérica sobre la textura original: suciedad, desgaste en cantos y manchas de óxido.
  float n1 = r_fbm(P * 2.5);
  float oxido = smoothstep(0.66, 0.8, r_fbm(P * 5.0 + 23.0)) * rdParams.y;
  float sucio = smoothstep(0.4, 0.85, r_fbm3(P * 1.3 + 2.0));
  surfaceAlbedo = surfaceAlbedo * (0.78 + 0.4 * n1);
  surfaceAlbedo = mix(surfaceAlbedo, surfaceAlbedo * vec3(0.62, 0.6, 0.52), sucio * 0.55);
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.30, 0.13, 0.05), oxido);
  rdRoughG = clamp(0.5 + 0.25 * n1 + oxido * 0.3, 0.1, 1.0);
  H = (r_noise3(P * 26.0) - 0.5) * 0.0008 + oxido * 0.0008; bumpK = 1.0;
#endif
#if RD_TIPO == 7 || RD_TIPO == 10
  // ---- Lecho marino abisal. A cualquier distancia: manchas grandes de limo, arena y sedimento oscuro (rompen la
  //      repetición de la textura). De cerca: nódulos de manganeso, madrigueras, rastros de animales, conchas y ripples.
  vec3 W = vPositionW;
  float gran = r_fbm3(vec3(W.xz * 0.018, 0.0));
  float limo = smoothstep(0.35, 0.7, r_fbm3(vec3(W.xz * 0.045, 3.0)));
#if RD_TIPO == 7
  vec3 tonoLimo = vec3(0.36, 0.33, 0.27), tonoArena = vec3(0.62, 0.55, 0.42), tonoOscuro = vec3(0.2, 0.19, 0.17);
  vec3 baseL = mix(tonoArena, tonoLimo, limo);
  baseL = mix(baseL, tonoOscuro, smoothstep(0.55, 0.8, gran) * 0.7);
  surfaceAlbedo = mix(surfaceAlbedo, surfaceAlbedo * baseL * 2.1, 0.75);
#endif
  rdRoughG = 0.9;
  if (dist < 70.0 && rdLuz.w > 0.5) {
  float n1 = r_fbm(W * 0.35);
  float n2 = r_noise3(W * 6.0);
  float grieta = 1.0 - smoothstep(0.0, 0.035, abs(r_fbm3(W * 0.9) - 0.5));
#if RD_TIPO == 7
  // ripples cuya dirección gira suavemente, más marcados en la arena que en el limo
  float angR = r_noise3(vec3(W.xz * 0.02, 7.0)) * 3.0;
  vec2 dirR = vec2(cos(angR), sin(angR));
  float rip = sin(dot(W.xz, dirR) * 4.2 + r_fbm3(W * 0.5) * 5.0) * 0.5 + 0.5; rip = rip * rip * (1.0 - limo * 0.8);
  // nódulos de manganeso (negros, redondeados) sobre el limo
  vec2 cn = floor(W.xz * 1.6); vec2 fn = fract(W.xz * 1.6) - 0.5; float hn = r_hash12(cn);
  vec2 off = vec2(r_hash12(cn + 3.1), r_hash12(cn + 7.7)) - 0.5;
  float dn = length(fn - off * 0.5), radN = 0.12 + 0.18 * r_hash12(cn + 1.3);
  float nodulo = (1.0 - smoothstep(radN * 0.75, radN, dn)) * step(0.55, hn) * limo;
  // madrigueras (agujeros con borde) y rastros serpenteantes de animales del fondo
  vec2 cm = floor(W.xz * 0.35); vec2 fm = fract(W.xz * 0.35) - 0.5; float hm = r_hash12(cm + 11.0);
  float dm = length(fm - (vec2(r_hash12(cm + 2.0), r_hash12(cm + 5.0)) - 0.5) * 0.6);
  float agujero = (1.0 - smoothstep(0.03, 0.05, dm)) * step(0.7, hm), monticulo = (1.0 - smoothstep(0.05, 0.13, dm)) * step(0.7, hm) * (1.0 - agujero);
  float rastro = (1.0 - smoothstep(0.0, 0.06, abs(sin(W.x * 0.7 + sin(W.z * 0.45) * 2.0) * 3.0 - (W.z - floor(W.z / 9.0) * 9.0 - 4.5) * 0.7))) * step(0.6, r_noise3(vec3(W.xz * 0.05, 1.0)));
  // fragmentos de conchas (motas claras)
  float concha = smoothstep(0.92, 0.97, r_noise3(W * 14.0)) * (1.0 - limo * 0.5);
  surfaceAlbedo *= (0.85 + 0.25 * n1) * (0.92 + 0.12 * n2);
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.03, 0.028, 0.026), nodulo);
  surfaceAlbedo *= 1.0 - agujero * 0.75 - rastro * 0.18;
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.8, 0.78, 0.7), concha * 0.7);
  H = rip * 0.03 + nodulo * 0.045 + monticulo * 0.035 - agujero * 0.05 - rastro * 0.01 + n2 * 0.004;
  rdRoughG = clamp(0.88 - nodulo * 0.35 + 0.08 * n2, 0.0, 1.0); rdMetalG = nodulo * 0.3;
#else
  surfaceAlbedo *= (0.7 + 0.45 * n1) * (0.9 + 0.15 * n2);
  surfaceAlbedo *= 1.0 - grieta * 0.55;
  // costra de sedimento en las caras que miran arriba
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.35, 0.32, 0.26), smoothstep(0.55, 0.9, normalW.y) * 0.6);
  H = n1 * 0.12 + n2 * 0.01 - grieta * 0.04;
  rdRoughG = clamp(0.82 + 0.15 * n2, 0.0, 1.0);
#endif
  bumpK = 1.0;
  }
#endif
#if RD_TIPO == 8
  // ---- Acero industrial de la plataforma: pintura amarilla, chorreones de óxido, zona de salpicadura y algas.
  vec3 W = vPositionW;
  float n1 = r_fbm(W * 0.8);
  float chorro = smoothstep(0.6, 0.85, r_noise3(vec3(W.x * 3.5, W.y * 0.25, W.z * 3.5)) * (0.5 + n1));
  float chip = smoothstep(0.66, 0.7, r_fbm(W * 3.5 + 4.0));
  float moj = smoothstep(rdLuz.z + 2.5, rdLuz.z - 0.5, W.y);
  float algas = smoothstep(rdLuz.z + 0.8, rdLuz.z - 3.0, W.y) * (0.5 + 0.5 * r_fbm3(W * 1.4));
  vec3 txI = surfaceAlbedo; float ltI = dot(txI, vec3(0.3, 0.59, 0.11)); float rojoI = smoothstep(0.03, 0.15, txI.r - txI.b);
  vec3 col = rdColA.rgb * (0.82 + 0.3 * n1) * (0.6 + 0.8 * ltI);
  col = mix(col, txI * vec3(1.1, 0.8, 0.6), rojoI * 0.8);                 // óxido real del escaneo de pintura vieja
  col = mix(col, vec3(0.36, 0.16, 0.06), chorro * 0.75);
  col = mix(col, vec3(0.16, 0.15, 0.14), chip);
  col = mix(col, col * 0.45, moj);
  col = mix(col, vec3(0.08, 0.13, 0.06), algas * 0.85);
  surfaceAlbedo = col;
  rdRoughG = clamp(0.55 + 0.25 * n1 - moj * 0.35 + algas * 0.2, 0.08, 1.0); rdMetalG = chip * 0.7;
  H = (1.0 - chip) * 0.002 + algas * r_noise3(W * 8.0) * 0.01; bumpK = 1.0;
#endif
#if RD_TIPO == 9
  // ---- Cubierta de rejilla metálica con franjas de seguridad.
  vec3 W = vPositionW;
  vec2 gq = W.xz / 0.06; vec2 q = fract(gq);
  float barra = max(step(0.8, q.x), step(0.8, q.y));
  vec2 fw = fwidth(gq); float aa = clamp(1.0 - max(fw.x, fw.y) * 2.5, 0.0, 1.0);
  barra = mix(0.36, barra, aa); // a distancia la rejilla se promedia (sin muaré)
  // en la cara lateral de la cubierta no hay rejilla: viga maciza
  barra = mix(barra, 1.0, step(abs(normalW.y), 0.5));
  float n1 = r_fbm3(W * 0.5);
  vec3 col = mix(vec3(0.05), rdColA.rgb * (0.75 + 0.4 * n1), barra);
  surfaceAlbedo = col;
  rdRoughG = 0.55 + 0.3 * n1; rdMetalG = 0.6 * barra;
  H = barra * 0.01; bumpK = 0.6;
#endif
#if RD_TIPO == 11
  // ---- Fibra de carbono: sarga 2x2 de mechas de 12 mm bajo resina brillante (coordenadas cilíndricas del casco).
  float Rc = 0.5 * max(rdEsc.x, rdEsc.y);
  vec2 uvC = vec2(atan(P.y, P.x) * Rc, P.z) / 0.012;
  vec2 cC = floor(uvC); vec2 fC = fract(uvC);
  float tw = step(mod(cC.x + cC.y, 4.0), 1.5);
  float hilo = mix(fC.y, fC.x, tw);
  float fib = 0.5 + 0.5 * sin(hilo * 3.14159);
  vec2 fwC = fwidth(uvC); float aaC = clamp(1.0 - max(fwC.x, fwC.y) * 0.9, 0.0, 1.0);
  float vrC = r_noise3(P * 3.0);
  surfaceAlbedo = vec3(0.022, 0.024, 0.028) * (0.85 + 0.3 * vrC) * mix(1.0, 0.55 + 0.9 * fib * (0.75 + 0.25 * tw), aaC);
  rdRoughG = mix(0.32, 0.18 + 0.3 * (1.0 - fib), aaC); rdMetalG = 0.0;
  H = (fib - 0.5) * 0.0005 * aaC; bumpK = 1.0;
#endif
#if RD_TIPO == 14
  // ---- Casco del Titanic tras un siglo: pintura negra comida por óxido, chorreones de "rustículas" naranjas,
  //      remaches en hileras, franjas de planchas, antiincrustante rojo bajo la flotación y una costra de sedimento.
  float vertical = r_noise3(vec3(P.z * 1.6, P.y * 0.12, P.x * 1.6));
  float chorreon = smoothstep(0.55, 0.85, vertical * (0.6 + 0.6 * r_fbm3(P * 0.25))) * smoothstep(rdParams.y - 9.0, rdParams.y, P.y);
  float parche = smoothstep(0.5, 0.75, r_fbm(P * 0.35));
  float plancha = 1.0 - smoothstep(0.0, 0.05, abs(fract(P.y / 1.8) - 0.5) * 1.8 - 0.86);
  float cuaderna = 1.0 - smoothstep(0.0, 0.04, abs(fract(P.z / 0.9) - 0.5) * 0.9 - 0.42);
  float remache = (1.0 - smoothstep(0.03, 0.06, length(vec2(fract(P.z / 0.3) - 0.5, (fract(P.y / 1.8 + 0.05) - 0.5) * 6.0)) * 0.3)) * step(abs(fract(P.y / 1.8) - 0.5), 0.07);
  vec3 negro = vec3(0.035, 0.033, 0.03) * (0.8 + 0.4 * r_noise3(P * 4.0));
  vec3 oxido = mix(vec3(0.32, 0.12, 0.04), vec3(0.55, 0.27, 0.09), r_noise3(P * 6.0));
  vec3 colT = mix(negro, oxido, max(chorreon, parche * 0.75));
  colT = mix(colT, vec3(0.28, 0.07, 0.04) * (0.8 + 0.3 * parche), step(P.y, rdParams.x) * 0.9);
  colT = mix(colT, vec3(0.32, 0.29, 0.24), smoothstep(rdParams.z + 1.5, rdParams.z - 0.5, P.y) * 0.85);
  colT *= 1.0 - plancha * 0.35 - cuaderna * 0.15;
  colT = mix(colT, vec3(0.22, 0.1, 0.05), remache * 0.6);
  vec3 texT = surfaceAlbedo; float lt = dot(texT, vec3(0.3, 0.59, 0.11));
  surfaceAlbedo = mix(colT * (0.55 + 0.9 * lt), texT * vec3(0.95, 0.85, 0.8), max(chorreon, parche) * 0.65); // óxido real escaneado en chorreones y parches
  rdRoughG = clamp(0.62 + 0.3 * chorreon + 0.1 * parche, 0.0, 1.0); rdMetalG = 0.25 * (1.0 - max(chorreon, parche));
  H = -plancha * 0.012 + remache * 0.01 + chorreon * 0.02 * r_noise3(P * 12.0) + parche * 0.01; bumpK = 1.0;
#endif
#if RD_TIPO == 12
  // ---- Titanio mecanizado: marcas de torneado concéntricas, tono gris cálido satinado.
  float rT = length(P.xy);
  float torno = r_noise3(vec3(rT * 260.0, P.z * 4.0, 0.0));
  float manch = r_fbm3(P * 2.5);
  surfaceAlbedo = vec3(0.6, 0.59, 0.57) * (0.88 + 0.12 * torno) * (0.92 + 0.12 * manch);
  rdRoughG = 0.24 + 0.16 * torno + 0.1 * manch; rdMetalG = 1.0;
  H = (torno - 0.5) * 0.0002; bumpK = 1.0;
#endif
#if RD_TIPO == 13
  // ---- Gelcoat blanco del carenado: muy liso, suciedad leve en zonas bajas y juntas de panel.
  float n1 = r_fbm3(P * 1.4);
  float junta = 1.0 - smoothstep(0.003, 0.008, abs(fract(P.z / 1.15 + 0.5) - 0.5) * 1.15);
  float bajoG = smoothstep(0.0, -0.6, P.y);
  vec3 col = rdColA.rgb * (0.95 + 0.06 * n1);
  col = mix(col, col * vec3(0.78, 0.78, 0.74), (bajoG * 0.5 + smoothstep(0.62, 0.85, n1) * 0.35) * rdParams.y * 3.0);
  col *= 1.0 - junta * 0.45;
  surfaceAlbedo = col; rdRoughG = 0.22 + 0.15 * n1 + junta * 0.2; rdMetalG = 0.0;
  H = -junta * 0.0015; bumpK = 1.0;
#endif
#if RD_TIPO >= 20 && RD_TIPO < 30
  // ---- Fauna: contrasombreado, escamas, ojos y patrones de cada especie (coordenadas locales del animal).
  vec3 L = rdLoc;
  float dorso = smoothstep(-0.10, 0.12, L.y);
  vec3 col = mix(rdColB.rgb, rdColA.rgb, dorso);
#if RD_TIPO == 20
  float lado = smoothstep(0.0, 0.05, abs(L.x));
  vec2 es = vec2(L.z * 70.0, L.y * 85.0 + 0.5 * mod(floor(L.z * 70.0), 2.0));
  vec2 ef = fract(es) - 0.5; float esc = smoothstep(0.5, 0.1, length(ef));
  col *= 0.88 + 0.18 * esc * lado;
  float pat = rdParams.x;
  if (pat > 0.5 && pat < 1.5) { // franjas verticales blancas con borde negro
    float bz = abs(fract(L.z * 2.6 + 0.15) - 0.5);
    col = mix(col, vec3(0.02), 1.0 - smoothstep(0.13, 0.16, bz));
    col = mix(col, vec3(0.97), 1.0 - smoothstep(0.09, 0.11, bz));
  } else if (pat > 1.5 && pat < 2.5) { // franja horizontal brillante
    float fy = abs(L.y - 0.035);
    col = mix(col, rdColC.rgb, 1.0 - smoothstep(0.018, 0.028, fy));
  } else if (pat > 2.5 && pat < 3.5) { // motas en el lomo
    float mt = smoothstep(0.62, 0.7, r_noise3(L * vec3(30.0, 30.0, 26.0)));
    col = mix(col, rdColC.rgb, mt * dorso);
  } else if (pat > 3.5 && pat < 4.5) { // pez león: bandas rojas y blancas inclinadas
    float bz = abs(fract(L.z * 9.0 + L.y * 3.5) - 0.5);
    col = mix(rdColB.rgb, rdColA.rgb, smoothstep(0.16, 0.24, bz));
  } else if (pat > 4.5 && pat < 5.5) { // pez mariposa: antifaz negro por el ojo y ocelo falso junto a la cola
    col = mix(col, rdColC.rgb, 1.0 - smoothstep(0.03, 0.04, abs(L.z - rdParams.y)));
    float oc = length(vec2(L.z + 0.2, L.y - 0.07));
    col = mix(col, rdColC.rgb, 1.0 - smoothstep(0.045, 0.055, oc)); col = mix(col, vec3(0.95), (1.0 - smoothstep(0.055, 0.065, oc)) * smoothstep(0.045, 0.055, oc));
    col *= 0.9 + 0.1 * smoothstep(0.3, 0.5, abs(fract((L.z - L.y) * 14.0) - 0.5));
  } else if (pat > 5.5 && pat < 6.5) { // barracuda: barras oscuras en «V» sobre el lomo plateado
    float bz = abs(fract(L.z * 7.0 - abs(L.y) * 4.0) - 0.5);
    col = mix(col, rdColC.rgb, (1.0 - smoothstep(0.08, 0.14, bz)) * dorso * 0.8);
  } else if (pat > 6.5 && pat < 7.5) { // pez ángel: franjas curvas concéntricas
    float bz = abs(fract(length(vec2(L.z - 0.35, L.y)) * 9.0) - 0.5);
    col = mix(col, rdColC.rgb, 1.0 - smoothstep(0.1, 0.16, bz));
  }
  float colaT = smoothstep(-0.33, -0.45, L.z);
  col = mix(col, rdColC.rgb, colaT * 0.65);
  // ojo: iris dorado, pupila negra
  float dOjo = length(vec2(L.z - rdParams.y, L.y - 0.03));
  float iris = 1.0 - smoothstep(0.034, 0.040, dOjo);
  float pupila = 1.0 - smoothstep(0.018, 0.023, dOjo);
  col = mix(col, vec3(0.75, 0.6, 0.25), iris * lado);
  col = mix(col, vec3(0.005), pupila * lado);
  rdRoughG = mix(0.22, 0.05, iris); rdMetalG = mix(0.15, 0.55, (1.0 - dorso) * lado) * (1.0 - iris);
  if (rdParams.z > 0.5) { // fotóforos (peces abisales)
    vec2 fq = vec2(L.z * 22.0, 0.0); float fz = abs(fract(fq.x) - 0.5);
    float foto = (1.0 - smoothstep(0.12, 0.2, fz)) * (1.0 - smoothstep(0.012, 0.02, abs(L.y + 0.075))) * step(-0.38, L.z) * step(L.z, 0.35);
    rdEmisG += rdColC.rgb * foto * 2.2;
  }
#endif
#if RD_TIPO == 21
  // medusa: canales radiales y gónadas, borde luminoso
  float ang = atan(L.z, L.x);
  float canal = 1.0 - smoothstep(0.0, 0.08, abs(sin(ang * 4.0)));
  float gon = (1.0 - smoothstep(0.03, 0.06, abs(length(L.xz) - 0.16))) * step(0.0, L.y);
  col = rdColA.rgb * (0.7 + 0.5 * canal) + rdColC.rgb * gon * 0.8;
  vec3 V = normalize(vEyePosition.xyz - vPositionW);
  float fres = pow(1.0 - abs(dot(normalW, V)), 2.5);
  rdEmisG += rdColC.rgb * (0.25 + 1.4 * fres + gon * 0.8) * (0.75 + 0.25 * sin(rdTiempo * 2.0 + vPositionW.x));
  rdRoughG = 0.15; rdMetalG = 0.0;
#endif
#if RD_TIPO == 22
  // manta: dorso negro con manchas de hombro, vientre blanco
  float vientre = step(rdNrm.y, -0.15);
  float hombro = smoothstep(0.25, 0.1, length(vec2(abs(L.x) - 0.28, L.z - 0.05) * vec2(1.0, 1.6)));
  col = mix(rdColA.rgb * (0.8 + 0.3 * r_noise3(L * 18.0)), vec3(0.85), hombro * 0.35);
  col = mix(col, rdColB.rgb, vientre);
  rdRoughG = 0.45; rdMetalG = 0.0;
#endif
#if RD_TIPO == 24
  // tortuga: caparazón con escudos poligonales (marrón/oliva con vetas), piel moteada en cabeza y aletas
  float caparazon = step(abs(L.x), 0.42) * step(-0.02, L.y);
  vec2 sq = vec2(L.x * 7.0, L.z * 6.0); vec2 cq = floor(sq + 0.5 * vec2(mod(floor(sq.y), 2.0), 0.0)); vec2 fq = fract(sq + 0.5 * vec2(mod(floor(sq.y), 2.0), 0.0)) - 0.5;
  float esc = smoothstep(0.5, 0.38, max(abs(fq.x), abs(fq.y)));
  float veta = r_noise3(vec3(L.xz * 40.0, r_hash12(cq) * 9.0));
  vec3 capC = mix(rdColA.rgb * 0.45, rdColA.rgb * (0.8 + 0.5 * veta), esc);
  float mota = smoothstep(0.55, 0.62, r_noise3(L * 38.0));
  vec3 piel = mix(rdColB.rgb, rdColB.rgb * 0.35, mota);
  col = mix(piel, capC, caparazon);
  col = mix(col, vec3(0.85, 0.78, 0.55), step(L.y, -0.04) * step(abs(L.x), 0.35) * 0.6);
  rdRoughG = mix(0.6, 0.35, caparazon); rdMetalG = 0.0;
#endif
#if RD_TIPO == 25
  // ballena jorobada: dorso gris-negro, surcos ventrales claros, aletas pectorales blancas, cicatrices
  float pliegues = (0.5 + 0.5 * sin(L.x * 260.0)) * step(L.y, -0.03) * step(-0.05, L.z);
  float pect = step(0.16, abs(L.x));
  vec3 dorsoB = rdColA.rgb * (0.8 + 0.3 * r_noise3(L * 30.0));
  col = mix(rdColB.rgb * (0.85 + 0.15 * pliegues), dorsoB, smoothstep(-0.06, 0.02, L.y));
  col = mix(col, vec3(0.86, 0.87, 0.85), pect * 0.85);
  col = mix(col, vec3(0.75, 0.75, 0.72), smoothstep(0.9, 0.97, r_noise3(vec3(L.x * 25.0, L.y * 25.0, L.z * 140.0))) * 0.7);
  rdRoughG = 0.42; rdMetalG = 0.0;
#endif
#if RD_TIPO == 26
  // calamar: rojizo translúcido con cromatóforos que laten y reflejos iridiscentes
  float cromo = smoothstep(0.55, 0.8, r_noise3(L * 55.0 + vec3(0.0, 0.0, rdTiempo * 0.6)));
  col = mix(rdColB.rgb, rdColA.rgb, cromo) * (0.8 + 0.25 * sin(rdTiempo * 3.0 + L.z * 20.0));
  vec3 Vc = normalize(vEyePosition.xyz - vPositionW);
  float iri = pow(1.0 - abs(dot(normalW, Vc)), 3.0);
  rdEmisG += vec3(0.1, 0.25, 0.45) * iri * 0.6;
  rdRoughG = 0.25; rdMetalG = 0.0;
#endif
#if RD_TIPO == 27
  // rape abisal: piel oscura rugosa; el señuelo de la caña brilla (bioluminiscencia)
  col = rdColA.rgb * (0.6 + 0.6 * r_noise3(L * 45.0));
  float senuelo = step(0.3, L.y) * step(0.32, L.z);
  rdEmisG += rdColC.rgb * senuelo * (2.5 + 1.2 * sin(rdTiempo * 2.6));
  col = mix(col, rdColC.rgb, senuelo);
  rdRoughG = 0.7; rdMetalG = 0.0;
#endif
#if RD_TIPO == 28
  // bentos (estrellas, erizos, anémonas, cangrejos): de la base al extremo, con granulado
  float hB = clamp(L.y * rdParams.x + 0.5, 0.0, 1.0);
  col = mix(rdColA.rgb, rdColB.rgb, hB) * (0.75 + 0.45 * r_noise3(L * 60.0));
  rdRoughG = 0.65; rdMetalG = 0.0;
  if (rdParams.y > 0.5) rdEmisG += rdColB.rgb * hB * hB * 0.35; // puntas fluorescentes de las anémonas
#endif
#if RD_TIPO == 23
  // tiburón: gris azulado con línea nítida de contrasombreado y puntas de aleta oscuras
  float linea = smoothstep(-0.02, 0.02, L.y + 0.02 * sin(L.z * 12.0));
  col = mix(rdColB.rgb, rdColA.rgb * (0.85 + 0.25 * r_noise3(L * 25.0)), linea);
  col *= 1.0 - 0.5 * smoothstep(0.2, 0.32, L.y);
  rdRoughG = 0.48; rdMetalG = 0.0;
#endif
  surfaceAlbedo = col;
#endif
#if RD_TIPO == 30
  // ---- Mar: espuma en las crestas y luz que atraviesa la ola.
  { // nada de agua dentro del casco (vista en primera persona o casco transparente)
    vec3 dv = vPositionW - rdCasco0.xyz; float ta = dot(dv, rdCasco1.xyz); vec3 pe = dv - ta * rdCasco1.xyz;
    float tc = max(0.0, abs(ta) - rdCasco1.w);
    if (dot(pe, pe) + tc * tc < rdCasco0.w * rdCasco0.w) discard;
  }
  vec2 Wm = vPositionW.xz; float tm = rdTiempo;
  // ondulación fina (capilares) en dos capas que se cruzan con el viento: brillos que titilan como en el mar real
  float rip = r_noise3(vec3(Wm * 0.85 + vec2(tm * 0.32, tm * 0.18), tm * 0.25));
  if (dist < 140.0) rip += 0.55 * r_noise3(vec3(Wm * 2.4 - vec2(tm * 0.27, tm * 0.41), tm * 0.4));   // de lejos no se distinguen
  if (dist < 45.0) rip += 0.25 * r_noise3(vec3(Wm * 6.5 + vec2(tm * 0.6, -tm * 0.5), tm * 0.7));
  normalW = r_bump(normalW, vPositionW, rip * 0.07, clamp(1.0 - dist / 160.0, 0.0, 1.0));
  // espuma: en las crestas, con vetas alargadas por el viento y burbujas que se disuelven
  float cresta = smoothstep(0.45, 1.0, rdOla);
  float espuma = 0.0;
  if (cresta > 0.002) { // el ruido de la espuma solo se calcula en las crestas
    float vetas = r_fbm3(vec3(Wm.x * 0.9 + Wm.y * 0.35, Wm.y * 2.6 - Wm.x * 0.4, tm * 0.22));
    float burbujas = dist < 60.0 ? smoothstep(0.55, 0.75, r_noise3(vec3(Wm * 9.0, tm * 0.6))) : 0.5;
    espuma = cresta * smoothstep(0.5 - rdClima.x * 0.28, 0.78 - rdClima.x * 0.2, vetas) * (0.65 + 0.35 * burbujas);
  }
  // temporal: rizos de viento y franjas de espuma arrastradas por el viento
  if (rdClima.x > 0.01) espuma = max(espuma, rdClima.x * smoothstep(0.62, 0.8, r_fbm3(vec3(Wm.x * 0.25 + Wm.y * 0.08 - tm * 0.4, Wm.y * 1.4, tm * 0.15))) * 0.7);
  // lluvia: anillos de impacto de las gotas sobre la superficie
  if (rdClima.y > 0.01 && dist < 60.0) {
    vec2 cg = floor(Wm * 1.3); vec2 fg = fract(Wm * 1.3) - 0.5; float hg = r_hash12(cg);
    float fase = fract(tm * 1.6 + hg * 7.0), rr = fase * 0.55, dg = length(fg - (vec2(r_hash12(cg + 4.0), r_hash12(cg + 9.0)) - 0.5) * 0.5);
    float anillo = (1.0 - smoothstep(0.0, 0.05, abs(dg - rr))) * (1.0 - fase) * step(hg, rdClima.y);
    normalW = normalize(normalW + vec3(fg.x, 0.0, fg.y) * anillo * 1.5);
  }
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.02, 0.16, 0.3), cresta * 0.6);    // la luz atraviesa la cresta (verde-turquesa)
  if (vEyePosition.y > rdLuz.z) {
    // dispersión subsuperficial: el sol detrás de la ola la ilumina por dentro (turquesa translúcido)
    vec3 Ve = normalize(vPositionW - vEyePosition.xyz);
    float contra = pow(clamp(dot(Ve, normalize(vec3(rdSol.x, 0.25, rdSol.z))), 0.0, 1.0), 4.0);
    float alto = smoothstep(-0.2, 1.0, rdOla);
    float sss = (contra * 0.9 + 0.15) * alto * rdSol.w * (1.0 - rdClima.x * 0.6) * clamp(1.0 - dist / 900.0, 0.0, 1.0);
    rdEmisG += vec3(0.02, 0.13, 0.24) * sss;
    // color: turquesa cerca y bajo el sol, azul profundo y saturado hacia el horizonte
    float lejos = smoothstep(30.0, 600.0, dist);
    surfaceAlbedo = mix(surfaceAlbedo, vec3(0.002, 0.018, 0.075), lejos * 0.6);
  }
  surfaceAlbedo *= 1.0 - rdClima.x * 0.35;                                       // con mal tiempo el mar se ve más oscuro y plomizo
  surfaceAlbedo = mix(surfaceAlbedo, vec3(0.9, 0.93, 0.93), espuma * 0.8);
  alpha = mix(alpha, 1.0, espuma * 0.85);
  rdRoughG = mix(0.03 + 0.04 * rip, 0.6, espuma);
  // vista desde abajo: ventana de Snell (cielo brillante en un cono de ~48°) y reflexión total interna alrededor
  if (vEyePosition.y < rdLuz.z - 0.05) {
    vec3 Vs = normalize(vEyePosition.xyz - vPositionW);
    float cosV = abs(Vs.y);
    float ventana = smoothstep(0.6, 0.72, cosV);
    float borde = (1.0 - smoothstep(0.0, 0.06, abs(cosV - 0.66))) * 0.8;      // anillo luminoso en el borde de la ventana
    surfaceAlbedo = mix(vec3(0.0, 0.06, 0.09), vec3(0.55, 0.8, 0.88), ventana);
    rdEmisG += vec3(0.55, 0.85, 0.95) * (ventana * (0.9 + 0.6 * rip) + borde) * 1.1;
    alpha = mix(0.9, 0.6, ventana);
    rdRoughG = mix(0.02, 0.08, ventana);
  }
#endif
if (bumpK > 0.0) normalW = r_bump(normalW, vPositionW, H, bumpK * fadeD * rdParams.z);
}
#endif`;

const FRAG_RUGOSIDAD = `#ifdef RDETALLE
if (rdRoughG >= 0.0) metallicRoughness.g = rdRoughG;
if (rdMetalG >= 0.0) metallicRoughness.r = rdMetalG;
#endif`;

const FRAG_FINAL = `#ifdef RDETALLE
#if RD_CAUST == 1
{
  float prof = rdLuz.z - vPositionW.y;
  if (prof > 0.0 && prof < 70.0 && rdLuz.x > 0.001) {
    float c = r_caustica(vPositionW.xz / 6.0, rdTiempo * 0.55) * 1.4;
    float arriba = clamp(normalW.y * 0.85 + 0.15, 0.0, 1.0);
    finalColor.rgb += surfaceAlbedo * c * arriba * rdLuz.x * exp(-prof / 22.0) * smoothstep(0.0, 1.5, prof);
  }
}
#endif
finalColor.rgb += rdEmisG;
if (rdLuz.y > 0.0) { float d = length(vPositionW - vEyePosition.xyz); finalColor.rgb *= exp(-d * rdLuz.y * vec3(1.0, 0.32, 0.18)); }
#endif`;

let _n = 0;
/**
 * Plugin de detalle para un PBRMaterial.
 * opts: { tipo, anim, caustica, colA, colB, colC (arrays rgb), params [x,y,z,w], animParams [x,y,z,w] }
 *  params.z = fuerza del relieve (1 por defecto).
 */
// La clase se crea al primer uso: así el módulo se puede importar sin BABYLON (pruebas en Node).
const crearClase = () => class DetallePlugin extends BABYLON.MaterialPluginBase {
  constructor(material, opts = {}) {
    super(material, `Detalle${++_n}`, 250, { RDETALLE: false, RD_TIPO: 0, RD_ANIM: 0, RD_CAUST: 0 }, true, true, true);
    this.tipo = opts.tipo ?? 0; this.anim = opts.anim ?? 0; this.caustica = opts.caustica !== false;
    const v4 = (a, d) => { const r = [...(a ?? d)]; while (r.length < 4) r.push(1); return r; };
    this.colA = v4(opts.colA, [0.05, 0.05, 0.055]); this.colB = v4(opts.colB, [0.25, 0.06, 0.04]); this.colC = v4(opts.colC, [1, 1, 1]);
    this.params = v4(opts.params, [0, 0, 1, 0]); if (opts.params == null) this.params[2] = 1;
    this.animParams = v4(opts.animParams, [6, 6, 0.05, 0]);
    // el detalle de rugosidad/metal solo existe en el flujo metal-rugosidad
    if (material.metallic == null) material.metallic = 0;
    if (material.roughness == null) material.roughness = 0.5;
  }
  getClassName() { return 'DetallePlugin'; }
  isCompatible(lang) { return lang === BABYLON.ShaderLanguage.GLSL; }
  prepareDefines(defines) { defines.RDETALLE = true; defines.RD_TIPO = this.tipo; defines.RD_ANIM = this.anim; defines.RD_CAUST = this.caustica ? 1 : 0; }
  getUniforms() {
    return {
      ubo: [
        { name: 'rdTiempo', size: 1, type: 'float' }, { name: 'rdLuz', size: 4, type: 'vec4' },
        { name: 'rdColA', size: 4, type: 'vec4' }, { name: 'rdColB', size: 4, type: 'vec4' }, { name: 'rdColC', size: 4, type: 'vec4' },
        { name: 'rdParams', size: 4, type: 'vec4' }, { name: 'rdAnim', size: 4, type: 'vec4' },
        { name: 'rdCasco0', size: 4, type: 'vec4' }, { name: 'rdCasco1', size: 4, type: 'vec4' }, { name: 'rdClima', size: 4, type: 'vec4' }, { name: 'rdSol', size: 4, type: 'vec4' }
      ]
    };
  }
  bindForSubMesh(ubo) {
    ubo.updateFloat('rdTiempo', Reloj.t);
    ubo.updateFloat4('rdLuz', Reloj.caustica, Reloj.absorcion, Reloj.superficieY, Reloj.detalle);
    ubo.updateFloat4('rdColA', ...this.colA); ubo.updateFloat4('rdColB', ...this.colB); ubo.updateFloat4('rdColC', ...this.colC);
    ubo.updateFloat4('rdParams', ...this.params);
    const c = Reloj.casco; ubo.updateFloat4('rdCasco0', c[0], c[1], c[2], c[3]); ubo.updateFloat4('rdCasco1', c[4], c[5], c[6], c[7]);
    ubo.updateFloat4('rdClima', Reloj.espuma, Reloj.lluvia, 0, 0); const s = Reloj.sol; ubo.updateFloat4('rdSol', s[0], s[1], s[2], s[3]);
    const a = this.animParams; ubo.updateFloat4('rdAnim', a[0], a[1], this.anim === ANIM.olas ? a[2] * Reloj.oleaje : a[2], a[3]);
  }
  getCustomCode(shaderType) {
    if (shaderType === 'vertex') return { CUSTOM_VERTEX_DEFINITIONS: VERT_DEF, CUSTOM_VERTEX_UPDATE_POSITION: VERT_POS, CUSTOM_VERTEX_MAIN_END: VERT_FIN };
    return { CUSTOM_FRAGMENT_DEFINITIONS: FRAG_DEF, CUSTOM_FRAGMENT_UPDATE_ALPHA: FRAG_SUPERFICIE, CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: FRAG_RUGOSIDAD, CUSTOM_FRAGMENT_BEFORE_FOG: FRAG_FINAL };
  }
};
let _Clase = null;

/** Aplica (una sola vez) el detalle a un material PBR. Devuelve el plugin o null si no es PBR. */
export function aplicarDetalle(mat, opts) {
  if (!mat || mat.getClassName?.() !== 'PBRMaterial') return null;
  if (mat._detalle) return mat._detalle;
  try { _Clase ??= crearClase(); mat._detalle = new _Clase(mat, opts); } catch (e) { console.warn('Detalle no aplicado', mat.name, e); return null; }
  return mat._detalle;
}
