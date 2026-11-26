# Telemetría y guardado — Nautilus v12

## Componentes

- `src/core/Telemetry.js` y `src/core/telemetria.js`: registro y envío de eventos según la implementación.
- `src/core/EventBus.js`: distribución de eventos.
- `src/core/SLog.js`: registro de actividad y diagnóstico.
- `src/core/guardado.js`: persistencia y restauración del diseño.
- `data/telemetry/`: registros JSONL del servidor.
- `data/telemetry.schema.json`: esquema de referencia de telemetría.

## Eventos educativos

La telemetría contempla eventos estandarizados de intentos de matemáticas, intentos de ciencias, colocación de objetos y ejecución de programas. Los eventos pueden incluir contexto del proyecto, fase, parámetros de cálculo y resultado.

Consulta el esquema JSON y los tests `tests/core/telemetry.test.js` y `tests/core/d1-eventos-estandarizados.test.js` para el contrato efectivo. No añadas campos incompatibles sin actualizar esquema y pruebas.

## Archivos de sesión

| Archivo | Función |
|---|---|
| `data/designs/ejemplo.json` | Diseño de referencia |
| `data/designs/diseno-autoguardado.json` | Sesión/autoguardado de diseño |
| `data/guardado/submarino-exploracion-3d.json` | Guardado principal |
| `data/avance_rutas.json` | Progreso de rutas de aprendizaje |
| `data/telemetry/*.jsonl` | Eventos registrados por sesión |

Los respaldos históricos de desarrollo se guardan en `docs/historico/respaldos-desarrollo/`.

## Preparar una entrega limpia

- Mantén el diseño de referencia.
- Limpia progreso de rutas para el alumno nuevo.
- Limpia los autoguardados que deban iniciar vacíos.
- Conserva los respaldos históricos fuera de las carpetas activas.
- No incluyas telemetría de alumnos anteriores en una distribución de aula.

## Privacidad y tratamiento

La telemetría del paquete se almacena localmente en los archivos de datos configurados por el servidor. Antes de compartir una distribución, revisa los JSONL para comprobar que no contengan datos personales de sesiones reales.

No se debe afirmar que los registros se transmiten a un servicio remoto si no existe una integración explícita configurada.
