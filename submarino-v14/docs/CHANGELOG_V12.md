# Historial de cambios — Nautilus v12

Este documento registra la consolidación de la entrega v12 respecto al paquete de desarrollo utilizado como base.

## Cambios documentados en esta entrega

### Identidad y referencia
- Nombre visible del producto y documentación: **Nautilus**.
- Se conserva el identificador interno histórico del proyecto para no romper referencias de persistencia y catálogo.
- `data/designs/ejemplo.json` se establece como diseño de referencia Nautilus.

### Diseño y ensamblaje
- Se documenta el catálogo auditado de 128 piezas en 16 categorías.
- Se documentan los puntos de montaje y el flujo de compatibilidad.
- Se distingue el diseño de referencia del progreso y autoguardado del alumno.

### Física
- Se documentan las variables de estabilidad metacéntrica y sus hipótesis.
- Se mantiene la advertencia de que los cálculos son aproximaciones educativas.
- Se describe el cálculo de presión, flotabilidad, arrastre y esfuerzo del casco conforme a `docs/FISICA.md`.

### Pruebas de estrés
- Se documenta el trazado SVG longitudinal y su relación con los resultados simplificados de `HullStress.js`.
- Se explicita que no es un análisis de elementos finitos.

### Distribución
- Se documenta la distribución separada de assets opcionales para reducir el ZIP.
- Se documenta la limpieza del estado inicial y la conservación de respaldos históricos.

### Documentación
- README principal reescrito para Nautilus v12.
- Añadidos manuales de arquitectura, instalación, catálogo, telemetría y assets.
- Añadido índice de documentación v12.

## Verificación de esta entrega

La suite ejecutada desde la raíz del proyecto con `npm test` reportó:

- 128 pruebas contabilizadas.
- 121 aprobadas.
- 0 fallidas.
- 7 omitidas porque el paquete de modelos/texturas opcionales no estaba incluido en el ZIP reducido.

Este resultado corresponde a la ejecución realizada al preparar la documentación. Si se incorporan cambios de código posteriores, debe repetirse la suite.

### Mejora de interfaz · visualización de pruebas y piloto manual
- Se agregó un control en la barra superior para ocultar y mostrar el sidebar, ampliando el espacio útil del simulador.
- Se agregó modo pantalla completa mediante la Fullscreen API del navegador; también puede activarse desde los controles del piloto manual.
- Durante el piloto manual en pantalla completa, los controles de reinicio, cambio de cámara y finalización permanecen disponibles como panel flotante sobre la escena 3D.
- La salida de pantalla completa (incluida la tecla Escape del navegador) restaura la interfaz sin alterar el estado de la simulación.
