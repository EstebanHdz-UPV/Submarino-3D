# Documentación oficial — Nautilus v12

Esta carpeta reúne la documentación operativa, técnica y académica del simulador.

## Orden recomendado de lectura

1. `../README.md`: descripción, requisitos y ejecución rápida.
2. `INSTALACION_Y_OPERACION.md`: instalación, inicio y solución de problemas.
3. `ARQUITECTURA_V12.md`: organización interna del código.
4. `CATALOGO_Y_ENSAMBLAJE.md`: piezas, puntos de montaje y diseños.
5. `FISICA.md` y `DIAGNOSTICO_FISICO.md`: modelos físicos y sus límites.
6. `TRAZADO_ESTRES_SVG.md`: análisis educativo del casco.
7. `TELEMETRIA_Y_GUARDADO.md`: persistencia y eventos.
8. `ASSETS.md`: incorporación de modelos y texturas.
9. `OBJETIVOS.md`, `RUBRICAS.md`, `LECCIONES.md`: uso académico.
10. `METODOLOGIA.md` y `bitacora/BITACORA.md`: proceso de desarrollo.

## Documentos de esta versión

| Documento | Para quién |
|---|---|
| `ARQUITECTURA_V12.md` | Desarrolladores y mantenimiento |
| `INSTALACION_Y_OPERACION.md` | Alumnos, docentes y soporte |
| `CATALOGO_Y_ENSAMBLAJE.md` | Alumnos y responsables del catálogo |
| `TELEMETRIA_Y_GUARDADO.md` | Docentes y desarrolladores |
| `ASSETS.md` | Equipo de modelado y mantenimiento |
| `CHANGELOG_V12.md` | Equipo y revisores |

## Fuente de verdad

Los JSON de `data/` son la fuente de verdad para catálogo, materiales, reglas, escenarios y constantes configurables. Esta documentación explica su uso; si un valor cambia en el JSON, debe actualizarse el documento correspondiente.

Las descripciones de la física deben leerse junto con las limitaciones expresadas en `FISICA.md` y `DIAGNOSTICO_FISICO.md`. No interpretar una estimación educativa como certificación de seguridad.
