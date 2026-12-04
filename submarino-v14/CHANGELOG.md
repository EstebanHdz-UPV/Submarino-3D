# Registro de cambios NAUTILUS


## v14.1 — Integración, corrección y verificación (200 tareas de ESP-01…ESP-10)

### Cambios incompatibles (SUB-01.09)
- **API del servidor:** la identidad sale de la sesión (`nx_sesion`). `alumno_id`, `soloLectura` y `modo` enviados por el cliente ya no autorizan nada. Docente sin derecho → 403.
- **Guardado:** un archivo por proyecto y usuario (`data/guardado/<proyecto>--<usuario>.json`) con `revision`; se eliminan `data/guardado/<proyecto>.json` y `data/designs/diseno-autoguardado.json`. `revision_base` distinta → 409. Instantánea validada (≤ 256 KB, piezas y materiales existentes).
- **Avance:** `data/avance/<proyecto>--<usuario>.json` (antes `data/avance_rutas.json` común).
- **Telemetría:** `data/telemetry/<usuario>/<fecha>.jsonl`, `evento_id` obligatorio para deduplicar, `esquema: telemetria/2`.
- **localStorage:** claves `nautilus.<proyecto>.u.<usuario>.*` y `nautilus.<proyecto>.dispositivo.*`. Las claves antiguas no se migran solas: Configuración → «Importar trabajo de la versión anterior».
- **Evaluación:** sin evidencia → `puntaje: null` («Sin evidencia»). Ingeniería ya no se mide por piezas colocadas; Artes requiere revisión docente; cámaras, distancia y actividad pasan a `descriptivo`. Rúbrica 1.1.0.
- **CSS:** todos los selectores bajo `.nautilus-app` (el `<body>` de las páginas lleva esa clase).
- **Rutas:** la API se llama con rutas relativas (`api/...`); Babylon se toma de la plataforma si ya existe.
- **Documentos:** `ARQUITECTURA_V12.md` → `ARQUITECTURA.md`, `README_V12.md` → `INDICE.md`, `CHANGELOG_V12.md` → `docs/historico/v12/`.

### Nuevo
- Entrega y revisión docente (pantalla «Entrega»), consulta docente con versión actual/entregada, aviso de versión nueva.
- Estado de guardado visible, conflicto, sesión vencida y recuperación; exportar/importar trabajo.
- Lecciones aprendidas con versiones, revisión docente, búsqueda y reutilización en el grupo.
- Misiones con condiciones iniciales, repetición comparable, interpretación y relación fallo–decisión; descubrimientos «comprendidos».
- Física: unidades centralizadas, error de unidades vs conceptual, tres profundidades, comparación de materiales, CG/CB, desglose de autonomía, laboratorio con predicción.
- Herramientas: `npm run auditar`, `publicar`, `etiquetar`, `assets:verificar`, `test:completa`; CI en `.github/workflows/pruebas.yml`.
- Distribución limpia: se retiraron el diseño personal y 23 sesiones de telemetría.

## v14 — Especificaciones de integración con STEAM (documentación)

- Nueva carpeta `docs/especificaciones/`: 10 documentos (ESP-01 a ESP-10) con 200 requisitos `SUB-AA.NN` (12 C, 54 I, 69 P, 65 V), criterio de aceptación de cada uno y `MATRIZ_TRAZABILIDAD.md`.
- Borradores de contrato: `data/schemas/instantanea-v2.schema.json` y `data/schemas/entrega.schema.json` (aún no los usa el código).
- README: la instalación apunta a `submarino-v14/`; el bloque de versión declara v14; se enlazan las especificaciones; se corrige la afirmación de que el paquete no incluye modelos ni texturas.
- `manifest.json`: entradas `docs.specs`, `docs.traceability`, `data.snapshotSchema`, `data.submissionSchema`.
- Sin cambios en el código: `npm test` → 260 pruebas, 260 pasan, 0 omitidas.

## v14 — Decimonovena etapa: STEAM en ensamblaje, libros, pruebas y resultados

- **STEAM integrado en todo el recorrido (ensamblaje → libros → pruebas → resultados):**
  - **Ensamblaje — «Aprende mientras ensamblas»:** según la pieza seleccionada aparece el concepto que la explica (fórmula, pregunta para pensar, enlaces a Libro 3 y al capítulo de esa pieza en el Libro 1) y «Qué dicen los números de tu diseño»: flotabilidad neta, BG, factor de seguridad y autonomía explicados con las cifras REALES del diseño, con ✓/⚠.
  - **Libro 3 · Ciencia y matemáticas del submarino (nuevo, opcional):** 10 capítulos (método predecir-probar-explicar, presión, Arquímedes, estabilidad, resistencia y márgenes, arrastre y energía, sonido/luz/sensores, datos y error, ingeniería iterativa, arte y comunicación) con etiqueta de dimensión M·S·T·E·A, pregunta para pensar y botones «Pruébalo en el simulador». Pestaña nueva en Libros; si el archivo falta, la app sigue con 2 libros.
  - **Enlaces directos entre pantallas:** `app.abrirLibro(libro, pagina)` abre el capítulo exacto desde el ensamblaje, las pruebas y los resultados (`BookViewer.irATitulo`).
  - **Pruebas — «04 · Predice antes de probar» (opcional):** conceptos a repasar según la prueba, «¿aprobará?» y, si hay profundidad, la presión absoluta esperada (referencia calculada con la física del simulador).
  - **Resultados — «Qué dice este resultado (STEAM)»:** compara tu predicción con lo medido y explica cada criterio del dictamen (✓/✗) con su concepto, las cifras de la prueba y una idea de mejora; botón «Entender el concepto».
  - **Evidencia:** conceptos explorados (`nautilus.conceptos`), predicción de presión en bitácora (fase M) y evento `matematicas_intento` (origen «prueba»); la Ruta STEAM los suma en «Evidencias del pilotaje». En modo espejo no se escribe nada.
- Módulos nuevos: `learning/PuenteSteam.js`, `learning/AprendizajePrueba.js` (lógica pura). Sin cambios en física ni reglas de ensamblaje.
- Ajuste: el mensaje de una predicción acertada pero imprecisa (5–15 %) ya no muestra la «pista» de error; las pestañas de Libros se ajustan a 390 px.
- Tests nuevos: `tests/learning/*.test.js` (260 tests, 253 pasan, 7 omitidos por assets): todo enlace a capítulo existe, todo tipo de pieza y todo criterio de `scenarios.json` tienen contenido STEAM.

## v14 — Decimoctava etapa: ciclo STEAM predecir-observar-explicar

- **Ciclo STEAM «predecir → observar → explicar» en las misiones:** al elegir una misión que pide descender, el estudiante estima la presión absoluta (atm) a la profundidad objetivo con P = P_atm + ρ·g·h (puede omitirlo). Al llegar a esa profundidad, la simulación **mide** la presión y se muestra una tarjeta de reflexión con la diferencia y una explicación (olvidar la atmósfera, densidad constante frente a densidad que crece con la profundidad, regla de ≈ 1 atm cada 10 m). Sin puntos ni premios: es retroalimentación. Si la misión falla antes de llegar, se compara con el cálculo de la propia física de la simulación y así se indica.
- Nuevo `src/modules/trials/CicloSteam.js` (lógica pura; la referencia sale de `presionAbsolutaPa` de la física, no de un número fijo). Entrada con coma decimal validada; escribir en el campo no acciona el submarino.
- **Conexión con la Ruta STEAM y la evaluación:** el intento se registra como evento `matematicas_intento` (origen «mision», sin `completado`, para no cerrar la fase M por error), entra en la bitácora (fase M, tipo `prediccion`) y la Ruta STEAM muestra una tarjeta «Evidencias del pilotaje» (predicciones, misiones, descubrimientos). En modo espejo del docente no se escribe nada.
- Tests nuevos: `tests/trials/ciclo-steam.test.js` (251 tests, 244 pasan, 7 omitidos por assets). Matriz P0 a 1366/1024/390 px sin fallos.

## v14 — Revisión de consistencia tras la etapa 17

- **Revisión de consistencia (todas las etapas + proyecto original):** análisis estático de imports/exports, módulos sin uso, ids del DOM, ids de CSS y claves de almacenamiento; recorrido de las 11 pantallas en Chromium (0 errores JS, 0 desbordes horizontales a 1366 y 390 px); matriz P0 repetida a 1366, 1024 y 390 px (0 fallos).
- **Corregido:** misiones y descubrimientos no emitían telemetría (el resto de la app sí): ahora envían `mision-completada`, `mision-fallida` y `descubrimiento` sin marcar éxito/fallo, para no alterar los contadores de evaluación.
- **Corregido:** el progreso de exploración no tenía forma de verse ni borrarse: nueva tarjeta «Progreso de exploración» en Configuración (resumen + borrado con doble confirmación; desactivada en modo espejo).
- **Corregido:** textos desactualizados: README (mejoras v14 y tabla de teclas, que omitía P, U/O y F), introducción de la Bitácora (no mencionaba misiones ni descubrimientos) y las secciones de validación/limitaciones del changelog (decían 132 pruebas y que las mejoras estaban «pendientes»).
- Tests nuevos: `tests/ui/progreso-exploracion.test.js` (245 tests, 238 pasan, 7 omitidos por assets).

## v14 — Decimoséptima etapa: descubrimientos del pecio

- **Descubrimientos del pecio (pilotaje manual):** 6 elementos reales del modelo (casco de la proa, mástil caído, hélice, timón, calderas, campo de restos) se descubren al acercarse a ellos con el submarino (radio 20–45 m, medido con la posición real). Cada uno trae una ficha educativa breve; los no descubiertos muestran solo una pista. Sección «Descubrimientos (n/6)» en el panel de pilotaje, aviso al descubrir y entrada `descubrimiento` en la bitácora (fase Exploración).
- Nuevo `src/modules/trials/Descubrimientos.js` (lógica pura + persistencia `nautilus.descubrimientos`, validada). `Titanic.js` solo gana `puntosInteres()` (lectura de posiciones; no cambia el modelo ni las colisiones). En modo espejo del docente se avisa pero no se guarda.
- Sin fotos/galería de imágenes: no hay soporte técnico ni almacenamiento apropiado (el plan lo condiciona a eso); la «galería» es la lista de fichas.
- Tests nuevos: `tests/trials/descubrimientos.test.js` (242 tests, 235 pasan, 7 omitidos por assets).

## v14 — Decimosexta etapa: sonar con lectura y estados

- **Sonar con lectura comprensible y estados claros:** sobre el radar del HUD aparece un recuadro con el contacto principal (nombre, distancia y rumbo relativo: «80 m · 120° a la derecha»). Tres estados con texto y color: **CONTACTO** (verde, dentro del alcance), **SIN SEÑAL** (ámbar, con el contacto más cercano y su distancia) y **SONAR NO INSTALADO** (rojo). Se enciende/apaga con el instrumento «Sonar» de la configuración del HUD que ya existía.
- Nuevo `src/modules/ui/SonarLectura.js` (lógica pura, misma convención de ángulo que `Sonar.js` y las misiones); `Hud._lecturaSonar` solo dibuja. El radar y el alcance (`alcanceSonarM` de las piezas, dañado = 35 %) no cambian; los datos son los marcadores reales del pecio, no ecos inventados.
- Tests nuevos: `tests/ui/sonar-lectura.test.js` (238 tests, 231 pasan, 7 omitidos por assets).

## v14 — Decimoquinta etapa: misiones y puntos de interés; sin solapes en el HUD

- **Misiones y puntos de interés (pilotaje manual):** 4 misiones cortas en el panel de pilotaje (aceptar / abandonar) con objetivo actual, progreso y guía de distancia y rumbo relativo (derecha/izquierda) hacia el punto; la del Titanic se bloquea si el sitio no está cargado. Seguimiento en un recuadro de ≤ 3 líneas, resultado (completada / fallida) con aviso y registro en la bitácora (`mision-completada` / `mision-fallida`). Progreso guardado en `nautilus.misiones`; el modo espejo del docente no escribe nada.
- Nuevo `src/modules/trials/Misiones.js` (lógica pura: `crearMisiones`, `ProgresoMision`, `guiaHaciaPunto`, `textoSeguimiento`, persistencia). No toca física ni reglas de ensamblaje.
- **Corregido (solapes detectados en Chromium):** el recuadro de misión tapaba «Focos», «Sonido» y el panel; el HUD de canvas (fichas y alertas) quedaba bajo los botones HUD/Pilotaje/Pausa; la zona «SUPERFICIE / luz solar» quedaba bajo Pausa; con el menú abierto a 1024 px la escena mide 360 px y Pausa chocaba con «Casco» y Focos/Sonido con el panel. Ahora: `Hud._despejar` aparta fichas y alertas de los botones (rectángulos leídos del DOM, caché 250 ms), el recuadro de misión va bajo la fila de botones, y el diseño compacto se decide por el ancho de la ESCENA (`container-type:inline-size`) y no por el de la ventana; móvil apaisado tiene su propia colocación.
- Medido: 0 solapes entre 12 controles en 1366×768, 1024×768, 390×844, 844×390 y pantalla completa; matriz P0 sin fallos ni errores JS en los 4 tamaños.
- Tests nuevos: `tests/trials/misiones.test.js`, `tests/ui/hud-despeje.test.js` (233 tests, 226 pasan, 7 omitidos por assets).

## v14 — Decimocuarta etapa: silueta y vista previa de colocación en el ensamblaje

- **Vista previa de colocación en el ensamblaje:** al arrastrar una pieza sobre el submarino aparece una silueta 3D translúcida donde quedaría, con color (verde / ámbar / rojo) y un texto con símbolo (✔ ⚠ ✖) en una franja inferior del escenario (`role="status"`). Al pasar el ratón o enfocar una variante del catálogo se ve dónde quedaría en su punto de montaje antes de instalarla.
- **Sin reglas nuevas:** el estado sale de `revisarUbicacion` y de la misma resolución de posición que usa soltar (`destinoDeSoltado`, extraído de `alSoltar`); si no hay hueco libre se explica. Se avisa que una ubicación que no funciona sí se puede colocar.
- Nuevos `PlacementPreview.js` (lógica pura) y `PlacementGhost.js` (malla no seleccionable parentada al submarino). `posRelDesdePuntero` devuelve además `posM`. Se oculta al soltar, cancelar, redibujar y salir; no escribe datos.
- **Cabina, propulsor, aletas y focos:** la vista dibuja su modelo en un lugar fijo, desplazado respecto a la caja de las reglas; la silueta se corrige con ese desfase medido (coincide ≤ 6 mm con la pieza dibujada; antes 1,1 m en las aletas).
- **Corregido (previo):** 3 px de scroll horizontal en la pantalla de ensamblaje a 1024 px (la cabecera pedía 783 px). Las reglas anti-desborde ya no se limitan a ≤900 px y, hasta 1180 px, el indicador de pasos muestra solo la etiqueta del paso activo (las demás en el título).
- Test existente `assembly-drag` actualizado: `dragover` sigue llamando a `permitirSoltar` a través de `alPasarArrastre`.
- Tests nuevos: `tests/submarine/placement-preview.test.js` (222 tests, 215 pasan, 7 omitidos por assets).

## v14 — Decimotercera etapa: cámaras con transición breve y selector

- **Selector de cámara** (Seguimiento / Órbita libre / Proa) en el panel de pilotaje, con `aria-pressed`; se desactiva fuera del pilotaje manual. La tecla `V` sigue funcionando y usa la misma transición.
- **Transición breve (0,35 s)** al cambiar de cámara por orden del usuario: posición y dirección de la vista se mezclan con suavizado y camino angular corto; es solo visual (no toca física ni control). Con «reducir movimiento» del sistema el cambio es inmediato. Tocar o usar la rueda sobre la escena la cancela.
- Nuevo `src/modules/scene/CameraTransition.js` (lógica pura) y `CameraModule.cambiarConTransicion` / `cancelarTransicion` / `alCambiarModo`. No se crea cámara extra, así que el postproceso no cambia.
- Medido en Chromium (60 fps sintéticos): giro máximo por fotograma 1,3–3,7° y paso máximo 0,82 m de 10,3 m; las 5 combinaciones terminan en la pose real (≤ 1 mm, 0°). Matriz P0 repetida sin regresiones.
- Tests nuevos: `tests/core/camara-transicion.test.js` (214 tests, 207 pasan, 7 omitidos por assets).

## v14 — Duodécima etapa: matriz P0 de pantalla completa, menú, HUD y panel

- **Corregido:** en pantalla completa el botón «Menú» de la barra inmersiva tapaba el botón del HUD (mismo `top:12px`). Ahora HUD, Pilotaje y Pausa bajan bajo esa barra, igual que el panel desplegable (variante ≤560 px).
- **Corregido:** en ≤900 px el cajón del menú tapaba el botón ☰ y solo se salía eligiendo una pantalla. Ahora tiene «Cerrar menú», fondo atenuado tocable y Escape, sin tocar la preferencia guardada.
- **Verificado sin cambios (Chromium real, 5 perfiles):** canvas = escenario, capa HUD = canvas, sin scroll horizontal, la salida restaura el escenario idéntico, 3 entradas/salidas repetidas, redimensionado en simulación, 0 errores JS.
- Tests nuevos: `tests/ui/pantalla-completa.test.js` (203 tests, 196 pasan, 7 omitidos por assets).

## v14 — Undécima etapa: robustez, WebGL y pantallas pequeñas

- **WebGL:** nuevo `src/core/WebGL.js`. Si el navegador no puede crear un contexto WebGL, el arranque falla pronto con un mensaje claro (título, pasos para resolverlo, botón «Reintentar» y detalle técnico plegado) en lugar del texto técnico anterior. Otros fallos de arranque (datos, error genérico) también muestran mensaje comprensible. El mensaje se construye con DOM seguro (`textContent`), sin `innerHTML`.
- **Contexto perdido:** si ya está en la calidad gráfica más baja, se muestra un aviso con botón «Recargar» (antes no pasaba nada y la pantalla quedaba en blanco). No se recarga solo, para evitar bucles.
- **Bucle protegido:** `Loop` captura errores de `step`/`update`, los registra una vez por mensaje y sigue vivo. Un fallo de dibujo ya no congela la simulación.
- **Iconos rotos:** una imagen ausente tiene `complete = true` y ancho 0, y `drawImage` lanzaba una excepción en cada fotograma que detenía el bucle (se vio en navegador real con los assets ausentes). Nuevo `imagenLista()` / `dibujarIcono()`; el HUD los usa.
- **Menú en pantallas pequeñas (≤ 900 px):** sin preferencia guardada arranca cerrado y se cierra al navegar (sin cambiar la preferencia). Antes el cajón abierto tapaba los controles del simulador.
- **Desborde horizontal en móvil:** la barra superior de «Pruebas» (indicador de pasos) ensanchaba la página a 432 px en 390 px; ahora se encoge y el indicador hace scroll interno.
- **Zona de estado inferior:** el aviso de pausa y el indicador del asistente se apilan en un contenedor común y ya no se superponen en ningún ancho.
- Pruebas nuevas: `tests/core/robustez.test.js`. Sin cambios en assets, rutas, física, ensamblaje ni STEAM.

## v14 — Décima etapa: bitácora de aprendizaje (y corrección en el historial de expediciones)

- Nuevo `src/modules/trials/BitacoraAprendizaje.js` (lógica pura) y pantalla `Bitácora` en el grupo «Aprendizaje» del menú (ruta `#/bitacora`, icono propio, texto en `nav.bitacora`).
- Registra solo hitos, a partir de los eventos que la aplicación ya emite: cálculo de presión completado (M), experimento de flotabilidad (S), programa por bloques (T), diseño biomimético (A), cuestionarios con puntaje, pruebas de simulación (E) y expediciones de pilotaje (Exploración). Los cálculos intermedios no se registran. Cada entrada lleva resultado con unidades y estado en texto («✔ Logrado», «✖ Por mejorar», «• Registro»).
- Notas del estudiante (texto plano, máx. 280 caracteres).
- Historial por fase y por rango de fechas, agrupado por día. Guardado local en `nautilus.bitacora` (últimas 200), sin duplicados por doble disparo, sin nombres ni identificadores. Borrado con confirmación en dos pasos. En modo espejo docente no se registra nada.
- **Corrección:** la tarjeta «Historial de expediciones» de la etapa 9 mostraba «null» y «[object HTMLElement]» porque `append` nativo no aplana arreglos; se corrigió y se verificó en navegador real.
- Pruebas nuevas: `tests/trials/bitacora.test.js`. Sin cambios en assets, rutas, física, ensamblaje ni la telemetría/evaluación existentes. `docs/bitacora/BITACORA.md` (diario de desarrollo del equipo) no se tocó.

## v14 — Novena etapa: historial de expediciones

- Nuevo `src/modules/trials/ExpedicionLog.js` (lógica pura): resumen de cada salida de pilotaje manual (duración, profundidad máxima, velocidad máxima, distancia, energía usada, incidentes y uso del asistente) y almacenamiento local acotado.
- Se guarda en `localStorage` bajo `nautilus.expediciones`: últimas 30 expediciones, sin nombre ni identificadores. No guarda salidas de menos de 10 s. Un mismo id no se duplica; si se cierra la página a mitad de una salida se guarda como «interrumpida».
- Incidentes contados: colapso, energía agotada, alerta de profundidad, impactos (un golpe por episodio) e inundación (una vez por episodio).
- La pantalla «Resultados» muestra la tarjeta «Historial de expediciones» (totales y tabla de las 10 últimas, con incidentes en texto) con o sin resultado de prueba. «Borrar historial» pide confirmar con una segunda pulsación; no aparece en modo espejo docente.
- No se registra nada en modo solo lectura. No toca el progreso STEAM, las preferencias ni el diseño guardado.
- Pruebas nuevas: `tests/trials/expedicion-log.test.js`. Sin cambios en assets ni rutas.

## v14 — Octava etapa: guía de ensamblaje

- Nuevo `src/modules/submarine/AssemblyGuide.js` (solo lectura del ensamblaje y del catálogo; no cambia reglas ni `place()`).
- Tarjeta «Progreso del ensamblaje»: barra (`role="progressbar"`), conteo de piezas obligatorias y opcionales, lista de verificación con texto «Instalado» / «Falta» (no solo color), enlace a cada punto de montaje y siguiente paso sugerido.
- «Ficha» del componente instalado en el punto seleccionado: función, efecto esperado sobre flotabilidad/estabilidad/energía, material y datos con unidades (masa, volumen, empuje, capacidad, consumo, alcance, profundidad de diseño…). Solo se muestran datos que existen en el catálogo; la masa del casco se marca como estimación.
- Los rechazos de colocación conservan su mensaje original y ahora añaden cómo corregirlos (límite por categoría, tipo incorrecto, material no permitido…).
- Pruebas nuevas: `tests/submarine/assembly-guide.test.js` (incluye las 128 piezas del catálogo). Sin cambios en assets ni rutas.

## v14 — Séptima etapa: deshacer y rehacer en el ensamblaje

- Nuevo `src/modules/submarine/AssemblyHistory.js`: historial en memoria (50 pasos) de copias de `assembly.piezas`. No modifica ni valida reglas: `Assembly` sigue siendo la fuente de verdad.
- Pantalla de ensamblaje: botones «↶ Deshacer» y «↷ Rehacer» (se deshabilitan cuando no hay nada), contador de cambios y atajos Ctrl/⌘+Z, Ctrl/⌘+Y y Ctrl/⌘+Shift+Z (se retiran al salir de la pantalla).
- Se pueden deshacer colocar, sustituir, quitar, mover y cambiar material de piezas, «Empezar de cero», «Cargar ejemplo», «Restaurar guardado» y «Cargar diseño…» (protege frente a pérdida accidental).
- Los cambios rechazados por las reglas o que no modifican nada no se registran; un cambio nuevo invalida lo rehacible.
- Al deshacer/rehacer se emite `diseno_cambiado` para que el autoguardado conserve el estado, y se refresca la vista 3D.
- Bloqueado en modo solo lectura del profesor. Pruebas nuevas: `tests/submarine/assembly-history.test.js`. Sin cambios en assets ni rutas.

## v14 — Sexta etapa: pilotaje asistido para principiantes

- Nuevo `src/modules/controls/Autopilot.js`: mantener profundidad (lazo en cascada sobre el llenado de lastre) y mantener rumbo (timón con amortiguación). Solo emite órdenes del mismo tipo que el teclado; la física no cambia.
- El panel «⚙ Pilotaje» incluye «Asistente de pilotaje»: botones «Mantener profundidad (U)» y «Mantener rumbo (O)» con `aria-pressed`, y ajuste del objetivo de profundidad en pasos de 5 m.
- Indicador visible «ASISTENTE · Profundidad … · Rumbo …» mientras esté activo.
- El control manual siempre prevalece: usar lastre (Q/E) o soplar lo suelta el asistente de profundidad; usar el timón (A/D) suelta el de rumbo. Se avisa con un mensaje.
- El asistente no actúa sin energía ni tras el colapso, se desactiva al salir del pilotaje y el objetivo de profundidad se limita a un margen bajo la profundidad de diseño.
- U y O quedan reservadas en el editor de teclas y aparecen en la ayuda.
- Pruebas nuevas: `tests/physics/autopilot.test.js` (simulaciones con la física real). Sin cambios en assets ni rutas.

## v14 — Quinta etapa: pausa de la simulación

- `Loop` incorpora `setPausa()` / `alternarPausa()` / `pausaUsuario`. En pausa no se ejecutan pasos de física, lectura de controles, batería ni telemetría de trayectoria; la escena se sigue dibujando.
- Botón «⏸ Pausa» (solo en pilotaje manual), tecla P y aviso visible «PAUSA · la simulación está detenida» con botón «▶ Reanudar».
- Al reanudar no se acumula tiempo pausado. Al salir del pilotaje la pausa se cancela sola.
- Se registran los eventos de telemetría `simulacion-pausada` y `simulacion-reanudada`.
- P queda reservada en el editor de teclas y aparece en la ayuda de controles.
- Pruebas nuevas: `tests/core/pausa.test.js`. Sin cambios en assets ni rutas.

## v14 — Cuarta etapa: teclas de pilotaje personalizables

- Nuevo módulo `src/modules/controls/KeyBindings.js` (lógica pura) y `ControlsModule.setTeclas()`.
- El panel «⚙ Pilotaje» incluye «Teclas de pilotaje»: 8 acciones (acelerar, frenar, timón, lateral, lastre) reasignables a letras A–Z o números 0–9.
- Se rechazan teclas con otra función (V, R, H, F, I, L, M, K, X, T, B, G, Espacio) y duplicados, con mensaje que explica el motivo.
- Botón «Restablecer teclas». Esc cancela una captura o cierra el panel.
- Preferencia en `nautilus.teclas` (independiente de `nautilus.piloto` y `nautilus.hud`). Las flechas siguen activas.
- La tecla elegida se traduce al código original: física, mando virtual y caminar por la cabina no cambian.
- La ayuda de controles lista «Tus teclas» cuando hay cambios.
- Pruebas nuevas: `tests/physics/key-bindings.test.js`. Sin cambios en assets ni rutas.

## v14 — Tercera etapa: HUD legible y personalizable

- Nuevo módulo `src/modules/ui/HudConfig.js` (lógica pura): lista de instrumentos, normalización, persistencia y niveles de lectura.
- El panel «⚙ Pilotaje» incluye ahora «Instrumentos visibles»: batería, velocidad, profundidad, presión, motor, lastre, horizonte, brújula, escala de profundidad y sonar.
- La elección se guarda en `localStorage` bajo `nautilus.hud` (independiente de `nautilus.piloto` y de `nautilus.hud-oculto`). Por defecto se ven todos, igual que antes.
- Los instrumentos grandes se reacomodan sin dejar huecos; los indicadores laterales se apilan según lo visible.
- Profundidad, presión, batería y lastre muestran la etiqueta AVISO o CRÍTICO y borde de color: el estado ya no depende solo del color. Se usan los mismos umbrales que las alertas existentes.
- El lastre muestra también su porcentaje.
- No se duplicó el botón HUD ni la tecla H (ya existían); no se tocó física, ensamblaje, STEAM ni assets.

## v14 — Segunda etapa: pilotaje y ajustes de control

- Se añadió un ajuste de sensibilidad del acelerador para el pilotaje manual (0.5× a 2.0×).
- La preferencia se guarda en `localStorage` bajo `nautilus.piloto` y se restaura al iniciar.
- El control aparece durante el pilotaje manual y no altera los parámetros de física ni los controles de timón/lastre.
- El panel incluye etiqueta accesible, valor visible, foco al abrir y cierre automático al salir del pilotaje.
- Se agregaron pruebas para límites, respuesta del acelerador y separación de órdenes de timón/lastre.
- No se cambiaron nombres ni rutas de assets.

