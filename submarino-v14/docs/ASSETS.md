# Gestión de assets — Nautilus v12

## Recursos incluidos en esta distribución

Este ZIP de código no contiene el paquete original de modelos 3D ni las texturas escaneadas del equipo. Para que la interfaz no dependa de ellos, se incluyen recursos vectoriales propios mínimos:

- `assets/icons/`: iconos SVG de estado, instrumentos y favicon.
- `assets/images/submarino-portada.svg`: portada ilustrada para el catálogo del proyecto.

## Recursos 3D externos pendientes

El proyecto puede cargar modelos `.glb` y `.gltf` desde `assets/models/` y texturas desde `assets/textures/`. Esas carpetas no se incluyen en este paquete. Algunos entornos, fauna, texturas y modelos escaneados utilizan rutas de esos directorios.

La ausencia de los modelos no impide necesariamente iniciar el simulador: `ModelLoader.js` construye piezas procedurales como alternativa y `Seabed.js` dispone de un lecho marino procedural. Sin embargo, esa alternativa no sustituye las mallas, texturas ni el acabado del paquete 3D original.

## Incorporar el paquete externo

1. Obtén el paquete oficial de assets del equipo.
2. Descomprímelo respetando la estructura `assets/models/` y `assets/textures/`.
3. No cambies nombres sin actualizar referencias.
4. Comprueba que los modelos sean `.glb` o `.gltf` y que las texturas tengan rutas relativas válidas.
5. Ejecuta `npm test` y revisa visualmente el simulador.

No se han fabricado ni se presentan modelos 3D externos como si fueran los originales.
