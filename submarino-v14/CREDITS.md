# Créditos y licencias

| Recurso | Fuente | Licencia |
|---|---|---|
| Babylon.js 9.32.0 (`vendor/babylon/babylon.js`) | https://www.babylonjs.com · paquete npm `babylonjs` | Apache 2.0 (`vendor/babylon/LICENSE.md`) |
| Loader glTF 9.32.0 (`vendor/babylon/babylon.glTFFileLoader.min.js`) | paquete npm `babylonjs-loaders` | Apache 2.0 |
| Iconos SVG (`assets/icons/`) | Dibujados por el equipo (trazos propios) | Propios |
| Modelos `.glb` (`assets/models/`, 18 archivos) | Modelados por el equipo (geometría y texturas propias). Ninguno es marcador: lo comprueba `tests/assets/modelos-propios.test.js` | Propios |
| Portada del catálogo (`assets/images/submarino-portada.png`) | Captura del propio simulador (diseño de ejemplo en el escenario submarino) | Propia |
| Aluminio 6061-T6 y 7075-T6 | ASM Aerospace Specification Metals, fichas de material (asm.matweb.com, `ma6061t6` y `ma7075t6`) | Datos técnicos citados |
| Acero HY-80 | MIL-S-16216 (fluencia mínima 80 ksi = 552 MPa); tabla de propiedades en Wikipedia, artículo "HY-80" | Datos técnicos citados |
| Titanio Ti-6Al-4V | ASM Aerospace Specification Metals, ficha "Titanium Ti-6Al-4V (Grade 5), Annealed" | Datos técnicos citados |
| Espuma sintáctica | Patente US 6,153,294 (≈ 0,5 g/cm³ para 3000 m); Alseamar, bloque HP4000 (430 kg/m³ para 4000 m) | Datos técnicos citados |
| Densidad del agua de mar con la profundidad | Encyclopaedia Britannica, "Seawater: density of seawater and pressure" | Datos técnicos citados |
| HOV Alvin (validación física) | WHOI: ndsf.whoi.edu/alvin/specifications; hoja "Alvin One Sheet" (2022); comunicado "Newly Upgraded Alvin Sub Heads for West Coast" | Datos técnicos citados |
| Compuesto de carbono, acrílico PMMA, piezas y costos | Valores de referencia del equipo | **Sin validar** (ver `docs/FISICA.md`) |
| Código base y documentación inicial | Generado con ayuda de Claude (Anthropic) y revisado por el equipo | Ver `docs/bitacora/BITACORA.md` |

Agregar aquí cada modelo, textura o dato externo con su fuente y licencia.

## Texturas escaneadas y cielo HDRI (Poly Haven, licencia CC0)
Descargadas de https://polyhaven.com (dominio público, CC0: uso libre, también comercial, sin atribución obligatoria).
Guardadas en `assets/textures/escaneadas/` a 2K y recomprimidas en JPEG para la web.
- `gravelly_sand`, `coral_gravel`, `coral_mud_01` — fondo marino (cambia con la profundidad: arrecife, plataforma, abismo)
- `seaside_rock` — rocas del arrecife
- `rust_coarse_01` — óxido del casco del Titanic, restos y rustículas
- `rusty_painted_metal` — superestructura del Titanic y pintura de la plataforma
- `weathered_planks` — tablones de la cubierta del Titanic
- `brown_mud_02` — lodo abisal alrededor del pecio del Titanic
- `metal_grate_rusty` — rejilla de acero de las cubiertas de la plataforma
- `corrugated_iron_02` — contenedores de chapa ondulada
- `box_profile_metal_sheet` — paredes del módulo habitable
- `anti_slip_concrete` — helipuerto
- `metal_plate`, `metal_plate_02`, `rubber_tiles` — titanio, pintura y goma del submarino y del dron
- `denim_fabric` — colchonetas del interior
- `kloofendal_48d_partly_cloudy_puresky` (HDRI convertido a JPG 2K) — cielo real y reflejo sobre el mar

Modelos 3D escaneados (glTF 1K, en `assets/models/escaneados/`): `boulder_01`, `namaqualand_boulder_02`, `namaqualand_boulder_04`,
`coast_rocks_01`, `rock_07`, `rock_09` (rocas del fondo), `lambis_shell` (conchas), `barrel_03`, `wooden_crate_02`,
`old_military_crate` (restos del Titanic), `ocean_buoy` (boyas) y `lifebuoy` (salvavidas de la plataforma).
Algunas texturas de piezas pequeñas se redujeron a 1K para que todo quepa en la memoria de vídeo.
