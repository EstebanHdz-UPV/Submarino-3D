# Trazado SVG de estrés estructural — Nautilus v12

## Propósito

La pantalla **Estrés estructural** presenta un trazado SVG longitudinal del casco. El dibujo se actualiza cuando el usuario modifica la profundidad en el control de análisis.

El trazado complementa el mapa 3D que ya proporciona `DamageFx`; no lo reemplaza.

## Datos y flujo

1. `StressScreen.js` obtiene las estadísticas del ensamblaje.
2. `HullStress.js` calcula la razón de esfuerzo por sección mediante `seccionesEsfuerzo`.
3. `SvgStressTrace.js` transforma las razones en segmentos y colores SVG.
4. `StressScreen.js` construye el SVG mediante `document.createElementNS`.
5. El cambio de profundidad vuelve a calcular las razones y reconstruye el trazado.

## Escala cromática

- Azul: razón baja.
- Turquesa: razón intermedia.
- Amarillo: razón elevada.
- Rojo: razón próxima o superior al límite de colapso.

La escala de color se limita visualmente a 0–100 % para mantener legibilidad. El valor numérico original no se recorta: si supera 100 %, el rótulo de máximo lo indica y la pantalla informa la condición de falla.

## Geometrías

- Casco cilíndrico: se divide en secciones longitudinales desde popa hasta proa.
- Casco esférico: se representa con un indicador circular coloreado por la razón máxima.

## Modelo y limitaciones

El trazado representa el modelo simplificado por secciones descrito en `HullStress.js`. Considera presión hidrostática, razón respecto a la presión crítica y factores aproximados de concentración en extremos y uniones.

**No es un análisis de elementos finitos (FEA), no calcula una distribución tridimensional real de tensiones y no sustituye ensayos, certificación naval ni análisis estructural profesional.** Debe utilizarse como recurso educativo para comparar condiciones de simulación.

## Pruebas

`tests/ui/stress-svg-trace.test.js` comprueba la distribución de secciones, el rechazo de entradas inválidas y la saturación cromática sin alterar el valor numérico reportado.
