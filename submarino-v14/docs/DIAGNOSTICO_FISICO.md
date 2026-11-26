# Diagnóstico físico y fallas de ensamblaje

## Alcance añadido

- Cada variante del catálogo incluye `propiedadesFisicas`: masa seca de referencia, volumen desplazado, densidad, área de arrastre, profundidad de operación y centro de masa relativo.
- `Stats.computeStats` consolida masa, volumen exterior desplazado, centro de gravedad y contribuciones de masa por componente.
- Se calculan márgenes metacéntricos longitudinal y transversal (`gmLongM`, `gmTransM`) además de BG y trimado. Los márgenes ya no quedan inicializados en cero: se derivan de los segundos momentos del volumen desplazado y de la separación vertical CB−CG.
- El taller muestra alertas de flotabilidad, llenado neutro imposible, centro de gravedad elevado, trimado, desplazamiento lateral, piezas limitantes y componentes obligatorios ausentes.
- La prueba comparativa ejecuta el motor dinámico en condición nominal y con una falla inducida (fuga y velocidad angular inicial de balanceo/cabeceo). El agua acumulada aumenta la masa y desplaza el centro de gravedad hacia la zona inferior del casco.

## Uso

En **Ensamblaje**, abre el panel **Diagnóstico y simulación de seguridad**:
1. `Simular fuga y desbalance` ejecuta 20 s con fallas inducidas.
2. `Probar condición nominal` ejecuta 20 s sin esas fallas.
3. Corrige el montaje y vuelve a ejecutar la condición nominal para comparar los resultados.

## Hipótesis y límites

Los valores de catálogo que no existían se estiman a partir de la envolvente visual (factor geométrico 0,28); las densidades faltantes se derivan de masa/volumen cuando es posible. Las masas de casco se recalculan con material y geometría seleccionados. La prueba de fuga usa una tasa de referencia de 0,45 kg/s, limitada por la capacidad de inundación del modelo. Las velocidades angulares iniciales son perturbaciones didácticas.

Este módulo es una simulación educativa de ingeniería con parámetros aproximados, no un análisis CFD/FEA ni una certificación de seguridad de un submarino real. Antes de usar valores para diseño físico, deben calibrarse con geometría, materiales, ensayos y normas aplicables.


## Cálculo de estabilidad metacéntrica (v12)

Convención del simulador: los vectores del cuerpo son `[adelante, izquierda, arriba]` y el eje vertical positivo apunta hacia arriba. Por ello `bgM = CBz − CGz` es positivo cuando el centro de flotación está por encima del centro de gravedad.

- `BM_transversal = I_volumen,roll / V_desplazado`.
- `BM_longitudinal = I_volumen,cabeceo / V_desplazado`.
- `GM_transversal = BM_transversal + bgM`.
- `GM_longitudinal = BM_longitudinal + bgM`.

Para el casco cilíndrico se usan los segundos momentos geométricos del volumen: `I_roll = V·r²/2` y `I_pitch = V·(L²/12 + r²/4)`. Para el casco esférico se usa `I = 2·V·r²/5`. Los apéndices exteriores aportan su volumen desplazado como una contribución concentrada en la posición del componente; después se traslada el momento al centro de flotación mediante el teorema de ejes paralelos.

**Alcance:** es una estimación metacéntrica educativa para el cuerpo sumergido, coherente con la geometría simplificada disponible. No incluye la forma distribuida detallada de cada apéndice, superficies libres internas, compresibilidad estructural ni validación experimental. No debe interpretarse como certificación naval ni como sustituto de CFD/FEA.
