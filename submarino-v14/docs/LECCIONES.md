# Lecciones y currículo de aprendizaje del proyecto

El proyecto cuenta con dos vertientes educativas articuladas:
1. **Currículo STEAM (`data/lessons.json`):** Módulos interactivos consultables en la **Biblioteca STEAM** (`#/biblioteca`) y evaluables en la **Ruta STEAM** (`#/ruta`).
2. **Libros técnicos de consulta (`data/books/*.json`):** [Libro 1: Piezas y ensamblaje](file:///c:/Users/dream/Downloads/20_nov_2026/submarino-v12/data/books/libro-piezas.json) (22 capítulos, 128 piezas en 16 categorías) y [Libro 2: Materiales por escenario y profundidad](file:///c:/Users/dream/Downloads/20_nov_2026/submarino-v12/data/books/libro-materiales.json) (7 capítulos, 40 combinaciones de casco, presiones hasta 10 000 m).
3. **Lecciones técnicas de desarrollo (L01–L10):** Guía paso a paso para programadores que desean comprender y extender la arquitectura del simulador.

---

## Módulos curriculares STEAM (`data/lessons.json`)

### Módulo INTRO · Introducción STEAM
- **Objetivo:** Explicar cómo las cinco disciplinas STEAM colaboran para diseñar, construir y evaluar un sumergible oceanográfico.
- **Contenidos:** Reto de exploración marina (arrecifes, pecio del Titanic a 200 m y fosas abisales hasta 10 000 m); ciclo de diseño naval (investigar en los libros, idear, ensamblar 16 subsistemas, probar y mejorar); integración visual y física en tiempo real.
- **Recursos:** `index.html`, `manifest.json`, `src/main.js`, `data/books/libro-piezas.json`, `data/books/libro-materiales.json`.

### Módulo M · Matemáticas
- **Objetivo:** Aplicar cálculos de volumen, masa, presión hidrostática y velocidad para dimensionar y gobernar el submarino.
- **Contenidos:** Geometría de cilindros y esferas; conversión de unidades de presión (Pa, bar, atm); presión hidrostática manométrica y absoluta $P = P_{atm} + \int \rho(z) g dz$; cálculo de flotabilidad $B = \rho g V$; centros de gravedad y flotación; altura metacéntrica $BG$.
- **Recursos:** `src/modules/physics/Pressure.js`, `src/modules/physics/Buoyancy.js`, `src/modules/physics/HullStress.js`, `data/books/libro-materiales.json`.

### Módulo S · Ciencias
- **Objetivo:** Relacionar principios físicos y oceanográficos con la estabilidad y resistencia del sumergible.
- **Contenidos:** Principio de Arquímedes y flotabilidad neutra; tensión de membrana (von Mises) y pandeo elástico; arrastre hidrodinámico por ejes ($Cd\cdot A$) y masa añadida (+10% longitudinal, +90% transversal); par adrizante y trimado; degradación térmica de baterías por frío abisal; física de colisión con el fondo marino (`ContactoFondo.js`).
- **Recursos:** `src/modules/physics/Buoyancy.js`, `src/modules/physics/HullStress.js`, `src/modules/physics/Stability.js`, `src/modules/physics/ContactoFondo.js`, `data/books/libro-materiales.json`.

### Módulo E · Ingeniería
- **Objetivo:** Diseñar y validar una configuración que cumpla restricciones de montaje, estanqueidad y seguridad.
- **Contenidos:** Los 16 subsistemas navales en 20 puntos de montaje (casco, lastre, propulsión, domo, aletas, torre, baterías, plomo eyectable, espuma sintáctica, focos, sonar, timón interior, periscopio, portillas, escotilla y robótica/dron ROV); selección de materiales estructurales según la cota de misión; consecuencias mecánicas de piezas faltantes; dictamen en 8 escenarios de prueba.
- **Recursos:** `src/modules/submarine/Assembly.js`, `src/modules/submarine/PartsCatalog.js`, `src/modules/trials/TrialRunner.js`, `data/assembly-rules.json`, `data/books/libro-piezas.json`.

### Módulo T · Tecnología
- **Objetivo:** Utilizar herramientas digitales de renderizado 3D, simulación offline y telemetría para pilotar y diagnosticar el submarino.
- **Contenidos:** Babylon.js 9+ con materiales PBR y oleaje de Gerstner; módulos JavaScript ES puros sin dependencias; HUD en Canvas 2D con sonar acústico; controles interactivos (corte transparente de casco con tecla X, modo caminar en 1ª persona con tecla F, focos con L, despliegue del dron Mini NAUTILUS ROV con T y clima dinámico con K); telemetría JSONL.
- **Recursos:** `src/modules/scene/SceneModule.js`, `src/modules/ui/Hud.js`, `src/core/Telemetry.js`, `data/books/libro-piezas.json`.

### Módulo A · Arte y diseño
- **Objetivo:** Aplicar criterios visuales, de composición y experiencia de usuario (UX) en la ambientación marina y los instrumentos de cabina.
- **Contenidos:** Lenguaje visual náutico y colores de seguridad de alta visibilidad; gradación cinematográfica ACES y absorción selectiva de la luz; modelado histórico del pecio del Titanic a 200 m con calderas y campo de restos; fauna pelágica animada; diseño del HUD y los manuales interactivos de consulta.
- **Recursos:** `src/modules/environment/Visuals.js`, `src/modules/environment/Titanic.js`, `src/modules/ui/Hud.js`, `data/books/libro-piezas.json`.

---

## Lecciones técnicas de desarrollo (L01–L10)

### L01 · Fundamentos de Babylon.js
- **Objetivo:** Entender Engine, Scene, cámaras, luces, niebla y shaders PBR.
- **Código relacionado:** `src/modules/scene/SceneModule.js`, `src/modules/environment/Visuals.js`
- **Actividad:** Modifica la absorción de luz marina y observa cómo el espectro rojo desaparece al descender.

### L02 · Módulos ES sin bundler
- **Objetivo:** Organizar la arquitectura con import/export nativo sin bundlers ni frameworks.
- **Código relacionado:** `src/main.js`, `src/core/`
- **Actividad:** Agrega un nuevo parámetro a la configuración de Config.js y propágalo mediante EventBus.

### L03 · Modelos glTF/GLB y cargador de respaldo
- **Objetivo:** Cargar modelos .glb binarios locales, escalarlos y disponer de alternativas procedurales.
- **Código relacionado:** `src/modules/scene/ModelLoader.js`, `src/modules/scene/AssemblyView.js`
- **Actividad:** Abre `tools/visor.html` e inspecciona la jerarquía y mallas de una pieza GLB.

### L04 · Fuerzas y empuje de Arquímedes
- **Objetivo:** Calcular peso, empuje hidrostático y punto de neutralidad boyante.
- **Código relacionado:** `src/modules/physics/Buoyancy.js`, `src/modules/submarine/Ballast.js`
- **Actividad:** Calcula a mano el porcentaje de llenado neutro del diseño de ejemplo y compáralo con el simulador.

### L05 · Arrastre hidrodinámico y masa añadida
- **Objetivo:** Modelar la velocidad terminal y la resistencia inercial del agua circundante.
- **Código relacionado:** `src/modules/physics/Drag.js`, `src/modules/physics/AddedMass.js`
- **Actividad:** Duplica el área transversal de las aletas y evalúa el cambio en el radio de giro y desaceleración.

### L06 · Presión y colapso estructural del casco
- **Objetivo:** Evaluar tensión de membrana de von Mises, pandeo elástico y factor de seguridad de 1,5.
- **Código relacionado:** `src/modules/physics/Pressure.js`, `src/modules/physics/HullStress.js`
- **Actividad:** Ejecuta `tools/calcular-tablas-libros.ps1` y contrasta el colapso de un cilindro frente a una esfera de titanio.

### L07 · Estabilidad hidrostática CG/CB y trimado
- **Objetivo:** Relacionar la posición espacial de masas y volúmenes con el equilibrio de la nave.
- **Código relacionado:** `src/modules/physics/Stability.js`, `src/modules/submarine/Stats.js`
- **Actividad:** Desplaza la batería hacia proa o popa y observa la variación del ángulo estático de trimado.

### L08 · HUD en Canvas 2D, SVG y mandos interactivos
- **Objetivo:** Dibujar cuadrantes analógicos, altímetro de sonar y horizontes artificiales.
- **Código relacionado:** `src/modules/ui/Hud.js`, `src/modules/ui/Sonar.js`, `src/modules/controls/ControlsModule.js`
- **Actividad:** Añade una nueva lectura visual al HUD para reflejar el estado del dron ROV filoguiado.

### L09 · Trazabilidad y telemetría en tiempo real
- **Objetivo:** Capturar telemetría periódica, registrar eventos estandarizados y emitir reportes JSONL.
- **Código relacionado:** `src/core/SLog.js`, `src/core/Telemetry.js`, `src/core/evaluacion.js`
- **Actividad:** Inspecciona una sesión generada en `data/telemetry/` y verifica los eventos de acierto y choque.

### L10 · Metodología Kanban, Bitácora y Rúbricas STEAM
- **Objetivo:** Gestionar el ciclo de vida de desarrollo con tarjetas, Definition of Done y bitácora trazable.
- **Código relacionado:** `docs/METODOLOGIA.md`, `docs/RUBRICAS.md`, `docs/bitacora/BITACORA.md`
- **Actividad:** Registra una nueva entrada en `docs/bitacora/BITACORA.md` documentando la actualización de los libros.
