# Catálogo y ensamblaje — Nautilus v12

## Catálogo

El catálogo `data/parts.json` declara 128 piezas organizadas en 16 categorías:

1. casco
2. propulsion
3. lastre
4. cabina
5. aletas
6. torre
7. bateria
8. lastreFijo
9. flotabilidad
10. focos
11. sonar
12. controles
13. periscopio
14. portillas
15. escotilla
16. robot

El catálogo contiene ocho variantes por categoría en la versión auditada para esta entrega. Para conocer el identificador, nombre, archivo visual y propiedades exactas, consulta directamente `data/parts.json`; no dupliques el catálogo manualmente en otro JSON.

## Reglas de montaje

`data/assembly-rules.json` define los puntos de montaje, tipos admitidos y restricciones. La compatibilidad debe validarse usando los identificadores y reglas del archivo, no únicamente por el nombre visible de una pieza.

El módulo `src/modules/submarine/Placement.js` valida la operación de colocación. `Assembly.js` mantiene el ensamblaje y permite exportarlo/importarlo.

## Flujo de ensamblaje recomendado

1. Selecciona un casco compatible.
2. Consulta sus materiales permitidos y selecciona uno válido.
3. Añade los subsistemas requeridos por el escenario.
4. Coloca piezas en puntos compatibles.
5. Comprueba que no existan ubicaciones inválidas ni solapamientos reportados.
6. Revisa masa, volumen, centro de gravedad, centro de flotación y márgenes de estabilidad estimados.
7. Ejecuta un diagnóstico antes de iniciar una prueba.

## Diseño estándar Nautilus

El diseño de referencia está en `data/designs/ejemplo.json`. Está destinado a demostrar un ensamblaje de referencia con componentes del catálogo y puntos de montaje válidos.

El diseño de referencia no es el progreso inicial del alumno. El progreso de rutas se administra en `data/avance_rutas.json`, y los archivos de sesión/autoguardado se encuentran en sus respectivas carpetas.

Para comprobar el diseño:

```bash
npm test
```

Las pruebas de ensamblaje y estadísticas verifican estructura, identificadores, serialización y propiedades numéricas. La inspección de un diseño no equivale a una certificación física real.

## Añadir una pieza nueva

1. Asigna un `id` único y estable en `data/parts.json`.
2. Define `tipo`, nombre, descripción y propiedades físicas.
3. Declara materiales permitidos si corresponde.
4. Añade o modifica puntos/reglas en `data/assembly-rules.json`.
5. Actualiza el libro correspondiente en `data/books/`.
6. Añade el asset `.glb`/`.gltf` al paquete de recursos y confirma la ruta.
7. Añade pruebas de catálogo, compatibilidad, montaje y estadísticas.
8. Actualiza esta documentación y la bitácora.

No inventes masas, volúmenes ni profundidades certificadas. Si se usan valores didácticos estimados, indícalo en la ficha de la pieza.
