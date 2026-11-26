# Arquitectura — Nautilus v12

## Visión general

Nautilus se organiza en una aplicación cliente JavaScript con módulos ES, un servidor local Node.js, datos JSON y recursos locales. Babylon.js proporciona la escena 3D y la carga de modelos glTF/GLB.

## Capas

### 1. Interfaz y navegación
Ubicación: `src/modules/ui/` y `src/styles/`.

Incluye router, pantallas de inicio, ensamblaje, biblioteca, libros, pruebas, resultados, configuración y estrés estructural. La interfaz solicita operaciones a los módulos de dominio y presenta sus resultados.

### 2. Dominio del submarino
Ubicación: `src/modules/submarine/`.

- `PartsCatalog.js`: consulta el catálogo.
- `Placement.js` y `Ubicacion.js`: validación y resolución de ubicaciones.
- `Assembly.js`: estado de piezas colocadas y serialización.
- `AssemblyDiagnostics.js`: diagnóstico del ensamblaje.
- `Stats.js`: estadísticas físicas agregadas.
- `Battery.js`, `Ballast.js` y `MissingParts.js`: comportamiento de subsistemas.

### 3. Física
Ubicación: `src/modules/physics/`.

Incluye presión, flotabilidad, arrastre, masa añadida, estabilidad, corrientes, contacto con el fondo y esfuerzo/colapso del casco. Las constantes configurables se encuentran en `data/physics.json`; materiales y geometrías se definen en sus catálogos.

### 4. Escena y representación
Ubicación: `src/modules/scene/`, `src/modules/environment/` y `src/modules/render/`.

Construye la escena Babylon.js, cámara, entorno, vista del ensamblaje y carga de modelos. La representación visual no debe considerarse por sí sola una validación física.

### 5. Pruebas y resultados
Ubicación: `src/modules/trials/`.

`Scenarios.js` define acceso a escenarios; `TrialRunner.js` ejecuta las pruebas; `StateValidation.js`, `Verdict.js` y `MissionReport.js` apoyan validación, dictamen e informe.

### 6. Servicios transversales
Ubicación: `src/core/`.

Incluye configuración, unidades, EventBus, SLog, telemetría, bucle principal, evaluación y guardado.

### 7. Servidor y persistencia
Ubicación: `server.js` y `server/`.

El servidor local sirve archivos y expone las operaciones de persistencia implementadas. Las migraciones preparan las tablas de datos del catálogo. No asumir que el identificador interno de proyecto debe renombrarse para cambiar el nombre visible de la aplicación.

## Flujo de datos simplificado

```text
data/*.json
    ↓
Catálogos y configuración
    ↓
Ensamblaje / reglas de montaje
    ↓
Stats + módulos de física
    ↓
Pantallas, pruebas y diagnóstico
    ↓
Resultados / SLog / telemetría / guardado
```

## Contratos de datos

- `data/parts.json`: tipos, identificadores, geometría y propiedades de piezas.
- `data/materials.json`: propiedades de materiales.
- `data/physics.json`: constantes y parámetros del modelo físico en SI.
- `data/assembly-rules.json`: puntos de montaje y compatibilidad.
- `data/scenarios.json`: escenarios y condiciones.
- `data/designs/*.json`: diseños serializados.
- `data/telemetry.schema.json`: contrato de eventos/telemetría, cuando se use.

Mantener sincronizados los catálogos, libros de consulta, documentación y pruebas al añadir o modificar piezas.

## Límites de arquitectura

- La escena Babylon.js no debe contener la única implementación de reglas físicas.
- Los cálculos de dominio deben poder probarse sin renderizar la escena cuando sea posible.
- Los datos de assets opcionales no deben confundirse con los datos esenciales de física o ensamblaje.
- Evitar introducir dependencias de red/CDN en el flujo de ejecución local.
