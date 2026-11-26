# Nautilus v14 — Simulador de exploración submarina

Nautilus es una aplicación educativa de ensamblaje y simulación de un submarino de exploración. El alumno selecciona piezas y materiales, construye un ensamblaje, consulta libros de referencia y ejecuta pruebas en escenarios submarinos. La aplicación muestra estadísticas físicas, resultados y un trazado SVG simplificado de estrés estructural.

> **Alcance:** simulador educativo. Sus modelos físicos contienen aproximaciones y no sustituyen análisis naval profesional, ensayos, certificación ni un diseño apto para construcción real.

## Características principales

- Ensamblaje mediante catálogo y puntos de montaje.
- Catálogo de **128 piezas distribuidas en 16 categorías**.
- Selección de materiales para el casco según las opciones permitidas por cada pieza.
- Estadísticas de masa, volumen, flotabilidad, presión, estabilidad y profundidad de colapso estimada.
- Escenarios de prueba y pilotaje manual.
- Pantalla de estrés estructural con trazado SVG longitudinal.
- Libros de piezas y materiales, lecciones STEAM, objetivos y rúbricas.
- Persistencia de diseños, telemetría y registro de eventos.
- Motor Babylon.js 9.32 distribuido localmente; el código de la aplicación usa JavaScript con módulos ES.


## Mejoras de experiencia de usuario v14

- **Pantalla completa e inmersivo:** controles flotantes para abrir/cerrar el menú sin salir de la escena; el menú es un cajón con «Cerrar» en pantallas pequeñas; el motor y el HUD se redimensionan de forma agrupada.
- **Pilotaje manual:** HUD legible y configurable, teclas personalizables, pausa (`P`), asistente de profundidad y rumbo (`U` / `O`), selector de cámara con transición breve (Seguimiento / Órbita libre / Proa) y panel de pilotaje con instrumentos.
- **Sonar:** radar con lectura de distancia y rumbo del contacto y estados «contacto», «sin señal» y «sonar no instalado».
- **Aprendizaje STEAM en el pilotaje:** antes de descender el estudiante predice la presión (P = P_atm + ρ·g·h), la simulación la mide y se explica la diferencia; queda como evidencia en la bitácora y en la Ruta STEAM.
- **STEAM en todo el recorrido:** «Aprende mientras ensamblas» (concepto + lectura de tu diseño), Libro 3 de ciencia y matemáticas con enlaces directos, predicción antes de las pruebas e interpretación STEAM de los resultados.
- **Exploración:** 4 misiones cortas con guía hacia el objetivo y 6 descubrimientos del pecio con ficha educativa; el progreso se guarda en este navegador y se puede borrar en Configuración.
- **Ensamblaje:** guía de ensamblaje, deshacer/rehacer y silueta de colocación al arrastrar piezas.
- **Aprendizaje:** historial de expediciones y bitácora de aprendizaje (incluye misiones y descubrimientos).
- **Robustez:** manejo de pérdida de contexto WebGL, calidad gráfica automática y reglas anti-desborde verificadas entre 390 y 1366 px de ancho.
- Se conserva la lógica de física, reglas de ensamblaje, STEAM, guardado y telemetría. En modo espejo del docente (solo lectura) no se escribe ningún dato.

Consulta `docs/CHANGELOG_V14.md` y `docs/PLAN-MEJORAS-UX-NAUTILUS-V14.md` para el detalle y las siguientes etapas.

## Requisitos

- Node.js **18 o superior**.
- Navegador moderno compatible con WebGL2 (Chrome, Edge o Firefox actualizado).
- Sistema operativo capaz de ejecutar Node.js.
- Los modelos 3D y paquetes de texturas pueden distribuirse por separado para reducir el tamaño del ZIP. Consulta [Gestión de assets](docs/ASSETS.md).

No se requiere un framework frontend ni TypeScript. Babylon.js está incluido en `vendor/babylon/`; el servidor local sirve la aplicación y sus recursos.

## Instalación y ejecución

1. Descomprime el paquete.
2. Abre una terminal en la carpeta `submarino-v12/`.
3. Comprueba Node.js:

   ```bash
   node --version
   ```

4. Inicia el servidor:

   ```bash
   npm start
   ```

   Alternativamente:

   ```bash
   node server.js
   ```

5. Abre `http://localhost:3000` en el navegador.

El servidor está configurado para escuchar en `127.0.0.1`. Para cambiar el puerto:

**PowerShell**
```powershell
$env:PORT=3100
npm start
```

**Linux/macOS**
```bash
PORT=3100 npm start
```

La aplicación utiliza migraciones locales para preparar las tablas de proyectos y rutas de aprendizaje. Para ejecutarlas manualmente:

```bash
npm run migrar
```

Para consultar su estado:

```bash
node server/migraciones.js --estado
```

## Recorrido de uso

1. **Inicio:** entra al simulador desde la pantalla principal.
2. **Libros:** consulta el libro de piezas y el de materiales antes de ensamblar.
3. **Ensamblaje:** arrastra piezas del catálogo a los puntos de montaje o utiliza los controles de colocación. Comprueba compatibilidad y estadísticas.
4. **Diseño de referencia:** utiliza `data/designs/ejemplo.json` para cargar el diseño estándar de Nautilus.
5. **Pruebas:** selecciona un escenario y ajusta profundidad, velocidad, temperatura y corriente según los controles disponibles.
6. **Estrés estructural:** modifica la profundidad y observa el trazado SVG. La visualización es una aproximación por secciones, no FEA.
7. **Resultados:** revisa el dictamen, métricas y reporte disponibles.
8. **Pilotaje manual:** en el escenario correspondiente, utiliza el teclado y observa el HUD.

### Controles de pilotaje manual

| Tecla | Acción |
|---|---|
| W / ↑ · S / ↓ | Aumentar / reducir empuje |
| Espacio | Detener el motor |
| A / ← · D / → | Timón izquierda / derecha (requiere velocidad) |
| Z · C | Desplazamiento lateral |
| E · Q | Llenar lastre / vaciar lastre |
| B · G | Soplar lastre / soltar pesos de emergencia |
| V | Cambiar cámara (también hay selector en el panel de pilotaje) |
| P | Pausar / reanudar la simulación |
| U · O | Asistente: mantener profundidad / rumbo |
| F | Cabina: caminar por dentro / volver a pilotar |
| R · H | Reiniciar exploración / mostrar u ocultar ayuda |

Los controles pueden depender del escenario y de los componentes instalados.

## Diseño estándar y estado inicial

- Diseño de referencia: `data/designs/ejemplo.json`.
- Progreso inicial de alumno: `data/avance_rutas.json`.
- Autoguardado: `data/designs/diseno-autoguardado.json`.
- Guardado principal: `data/guardado/submarino-exploracion-3d.json`.

El progreso inicial se entrega vacío. El diseño de referencia es independiente del progreso del alumno y no debe confundirse con un autoguardado personal. Los respaldos históricos se conservan en `docs/historico/respaldos-desarrollo/`.

## Estructura del proyecto

```text
index.html                 Entrada de la aplicación
proyectos.html             Catálogo de proyectos
server.js                  Servidor local y endpoints
manifest.json              Metadatos y rutas de datos/documentación
package.json               Scripts y requisitos Node.js
server/                    Migraciones y persistencia del catálogo
vendor/babylon/            Babylon.js local y cargador glTF
src/
  core/                    Configuración, eventos, guardado, evaluación y telemetría
  modules/
    scene/                 Escena 3D, cámara, carga y vista de ensamblaje
    physics/               Presión, empuje, arrastre, estabilidad y estrés del casco
    submarine/             Catálogo, colocación, ensamblaje y estadísticas
    controls/              Controles y propulsión
    environment/            Océano, fondo, clima, fauna y efectos
    trials/                 Escenarios, ejecución y dictámenes
    books/                  Visores de libros
    ui/                     Router, HUD, pantallas y trazado SVG
  styles/                  Hojas de estilo
data/
  parts.json                Catálogo de piezas
  materials.json            Catálogo de materiales
  physics.json              Constantes físicas SI
  assembly-rules.json       Reglas y puntos de montaje
  scenarios.json            Escenarios de prueba
  books/                    Libros de piezas y materiales
  designs/                  Diseños y autoguardado
  guardado/                 Guardado principal y respaldos activos
  telemetry/                Registros JSONL
  db/                       Datos del catálogo y migraciones
docs/                       Manuales, metodología y bitácora
assets/                     Modelos, texturas, iconos e imágenes opcionales
tests/                      Pruebas automatizadas con node:test
tools/                      Herramientas auxiliares, incluido visor de modelos
```

## Pruebas automatizadas

Ejecuta desde la raíz del proyecto:

```bash
npm test
```

El proyecto utiliza el ejecutor integrado `node:test`; no requiere instalar un framework de pruebas externo.

Las pruebas de assets pueden omitirse si el paquete opcional de modelos o texturas no está presente en la distribución. Un test omitido no significa que el recurso haya sido validado: significa que no estaba disponible para esa ejecución.

## Documentación v12

| Documento | Contenido |
|---|---|
| [Índice de documentación](docs/README_V12.md) | Mapa de manuales y orden recomendado |
| [Arquitectura](docs/ARQUITECTURA_V12.md) | Capas, módulos y flujo de datos |
| [Instalación y operación](docs/INSTALACION_Y_OPERACION.md) | Preparación, ejecución y solución de problemas |
| [Catálogo de piezas](docs/CATALOGO_Y_ENSAMBLAJE.md) | Categorías, reglas y montaje |
| [Física](docs/FISICA.md) | Modelos, ecuaciones y supuestos |
| [Diagnóstico físico](docs/DIAGNOSTICO_FISICO.md) | Estabilidad y limitaciones |
| [Pruebas y estrés SVG](docs/TRAZADO_ESTRES_SVG.md) | Laboratorio y visualización |
| [Telemetría y guardado](docs/TELEMETRIA_Y_GUARDADO.md) | Eventos, archivos y privacidad local |
| [Gestión de assets](docs/ASSETS.md) | Modelos y texturas externos |
| [Objetivos](docs/OBJETIVOS.md) · [Rúbricas](docs/RUBRICAS.md) · [Lecciones](docs/LECCIONES.md) | Material académico |
| [Metodología](docs/METODOLOGIA.md) · [Bitácora](docs/bitacora/BITACORA.md) | Organización y registro de trabajo |
| [Historial v12](docs/CHANGELOG_V12.md) | Cambios de esta versión |

## Reglas técnicas del proyecto

- JavaScript puro con módulos ES; sin React, Angular ni otros frameworks.
- Sin TypeScript ni bundlers.
- Babylon.js 9 o superior; el paquete incluye la versión local 9.32.
- Modelos 3D admitidos: `.glb` y `.gltf`.
- Imágenes admitidas: PNG, JPG y WebP.
- Iconos vectoriales: SVG.
- Datos de configuración: JSON.
- No depender de CDN para ejecutar el simulador.
- Registrar cambios relevantes en la bitácora y conservar las pruebas asociadas.

## Diagnóstico desde el navegador

La aplicación expone `__submarino` en la consola para inspección durante desarrollo. Por ejemplo, si la instancia está disponible:

```javascript
__submarino.assembly.stats(
  __submarino.worldEfectivo(),
  { tipoAgua: 'mar' }
);
```

En la pantalla de configuración pueden existir opciones para exportar SLog y telemetría. Los registros del servidor se guardan en `data/telemetry/*.jsonl`.

## Créditos y fuentes

Consulta `CREDITS.md` para atribuciones de bibliotecas, datos y referencias físicas. Las aproximaciones y fuentes específicas del modelo se describen en `docs/FISICA.md`.

## Versión

**Nautilus v12** — documentación consolidada para la entrega del simulador.  
El nombre de aplicación es Nautilus; el identificador interno de proyecto y las rutas históricas pueden conservar nombres anteriores para mantener compatibilidad con datos existentes.

## Recursos visuales y paquete de assets

La distribución actual incluye iconos SVG y una portada vectorial propia en `assets/`. No incluye los modelos 3D ni las texturas originales del equipo; el simulador utiliza geometría procedural de respaldo donde está implementada. Consulta `docs/ASSETS.md` para incorporar el paquete 3D completo.

## Accesibilidad y controles rápidos

- La preferencia de menú plegado se conserva localmente.
- El botón `HUD` o la tecla `H` ocultan/muestran los instrumentos en pantalla.
- El modo inmersivo expande el escenario 3D y vuelve a medir el canvas al cambiar de tamaño.
- Los controles principales muestran foco de teclado y respetan `prefers-reduced-motion`.
