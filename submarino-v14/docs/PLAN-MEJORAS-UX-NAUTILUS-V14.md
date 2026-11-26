# Plan de mejoras de experiencia de usuario — NAUTILUS v14

**Documento de planificación**  
**Base de trabajo:** `submarino-v13`  
**Estado:** Propuesta previa a implementación  
**Objetivo:** definir y priorizar las mejoras de interfaz, pilotaje, construcción, aprendizaje STEAM, accesibilidad y exploración sin perder las funciones actuales.

---

## 1. Objetivo general

Evolucionar NAUTILUS hacia una experiencia de simulación y aprendizaje submarino que sea intuitiva, inmersiva, accesible y consistente. La interfaz debe ayudar al estudiante a comprender qué puede hacer, cómo hacerlo y qué resultado obtiene, sin saturarlo con controles.

La dirección visual recomendada es **híbrida**: combinar la sensación de una cabina submarina con la claridad de una plataforma educativa.

## 2. Reglas que deben respetarse

1. **Conservar las funciones existentes.** No eliminar ni sustituir módulos de física, ensamblaje, navegación, guardado, telemetría, evaluación ni rutas STEAM.
2. **No reemplazar los assets originales.** El propietario ya dispone de modelos, texturas, imágenes y otros recursos que no se incluyeron en el ZIP por su tamaño.
3. **No cambiar rutas ni nombres de assets sin necesidad.** Antes de tocar referencias, comprobar las rutas esperadas y mantener compatibilidad con el paquete local de recursos.
4. **No inventar assets faltantes.** En el entorno de desarrollo donde no estén montados, documentar la ausencia como limitación del paquete de entrega, no como defecto del proyecto original.
5. **Evitar duplicar funcionalidades.** Antes de desarrollar una mejora, localizar si ya existe una implementación parcial o completa.
6. **Mantener compatibilidad adaptable.** Probar escritorio, tablet y móvil; contemplar teclado, ratón y controles táctiles cuando correspondan.
7. **Proteger el progreso del estudiante.** Las mejoras no deben borrar ni invalidar diseños, preferencias, telemetría o avance guardado.
8. **Validar visualmente en navegador real.** Las pruebas unitarias no sustituyen pruebas de interacción, resolución, WebGL y pantalla completa.

## 3. Área A — Navegación e interfaz

### A1. Menú lateral
- Mantener el menú contraíble.
- Añadir transición breve y no intrusiva al contraer/expandir.
- En estado contraído, conservar iconos reconocibles y etiquetas accesibles.
- Mostrar un control flotante o claramente visible para volver a abrir el menú, incluso en modo inmersivo.
- Recordar la preferencia del usuario sin impedir que pueda cambiarla.
- Marcar claramente la sección activa.
- Evitar que el menú cubra contenido esencial en resoluciones pequeñas.

### A2. Navegación entre secciones
- Recordar la última sección visitada cuando sea seguro hacerlo.
- Incorporar accesos rápidos para regresar al simulador y a la ruta de aprendizaje.
- Mostrar progreso general y progreso de la sección cuando exista información fiable.
- Mantener nombres, iconos y comportamiento consistentes en todas las pantallas.

### A3. Microinteracciones y mensajes
- Añadir estados hover, focus, activo, deshabilitado y cargando.
- Añadir descripciones emergentes a iconos cuyo significado no sea evidente.
- Usar mensajes breves y accionables para errores, guardado y confirmaciones.
- Evitar alertas del navegador para interacciones habituales si existe un patrón visual de notificaciones.
- Respetar la preferencia de movimiento reducido del sistema.

### A4. Transiciones
- Aplicar transiciones discretas al cambiar paneles y secciones.
- No animar elementos que dificulten la lectura o el control.
- Evitar transiciones que bloqueen la interacción o degraden el rendimiento del render 3D.

## 4. Área B — Modo inmersivo y pantalla completa

### B1. Diseño de pantalla completa
- El escenario 3D debe ocupar el área disponible sin columnas vacías ni márgenes inesperados.
- La combinación de menú oculto y pantalla completa debe tener reglas CSS explícitas y prioridad correcta.
- Al entrar y salir de pantalla completa, recalcular el tamaño del motor Babylon.js y de su canvas.
- Recalcular también al redimensionar la ventana, rotar el dispositivo o cambiar el tamaño de paneles.
- Evitar desbordamientos horizontales y scroll accidental.
- Mantener una salida visible y comprensible del modo inmersivo.

### B2. HUD
- Permitir mostrar/ocultar el HUD sin perder el estado de simulación.
- Permitir elegir qué instrumentos aparecen.
- Evitar que el HUD tape el submarino o las zonas de interacción.
- Adaptar la distribución del HUD a distintas relaciones de aspecto.
- Mantener tamaño, contraste y separación suficientes para lectura.

### B3. Panel de piloto manual
- Mantener accesibles los controles esenciales al entrar en pantalla completa.
- Evitar que los paneles queden fuera del viewport.
- Permitir contraer paneles secundarios sin ocultar controles críticos.
- Mostrar estados activos de teclas o controles cuando resulte útil.

### B4. Pruebas obligatorias
- Menú visible, ventana normal.
- Menú oculto, ventana normal.
- Menú visible, pantalla completa.
- Menú oculto, pantalla completa.
- HUD visible y oculto en ambos modos.
- Panel de piloto manual visible y contraído.
- Entrada y salida repetida de pantalla completa.
- Redimensionamiento durante la simulación.
- Rotación y viewport móvil.
- Comprobación del tamaño real del canvas y del área renderizada, no solo de clases CSS.

## 5. Área C — Pilotaje y simulación

### C1. Instrumentos del HUD
- Organizar profundidad, velocidad, presión, batería y estado del lastre en grupos visuales claros.
- Mostrar unidades de medida junto a cada valor.
- Diferenciar valores normales, advertencias y situaciones críticas con color y texto, no solo color.
- Evitar alarmas repetitivas o no accionables.

### C2. Navegación
- Incorporar una brújula legible.
- Mejorar la lectura del rumbo y la orientación.
- Añadir sonar con representación comprensible de objetos cercanos, siempre que la simulación disponga de datos fiables.
- Indicar claramente cuándo el sonar está activo, sin señal o fuera de alcance.

### C3. Controles
- Mostrar las teclas y acciones disponibles.
- Permitir consultar y personalizar asignaciones de teclado.
- Ajustar sensibilidad cuando el sistema de control lo permita.
- Incorporar controles táctiles adecuados para dispositivos móviles si el pilotaje móvil forma parte del alcance.
- Añadir pilotaje asistido para principiantes, sin quitar el control manual.

### C4. Cámara y pausa
- Facilitar el cambio entre cámaras existentes (interior, exterior y seguimiento, según disponibilidad).
- Añadir transiciones breves que no provoquen mareo ni retrasen el control.
- Incorporar pausa/reanudación con estado claramente visible.
- La pausa debe detener o congelar los sistemas de simulación previstos, no solo cubrir la pantalla con un panel.

## 6. Área D — Construcción y ensamblaje

- Resaltar las piezas disponibles y distinguir las ya instaladas.
- Mostrar una guía visual o silueta del punto de colocación cuando sea compatible con las reglas de ensamblaje.
- Incorporar vista previa de la pieza antes de instalarla.
- Explicar por qué una pieza no puede colocarse y cómo corregirlo.
- Añadir deshacer/rehacer para cambios de ensamblaje, con protección ante pérdida de datos.
- Mostrar progreso del ensamblaje y una lista de verificación.
- Añadir ficha contextual de cada componente: función, masa/peso, efecto esperado y relación con flotabilidad o estabilidad cuando esos datos existan.
- Mantener las reglas y validaciones de ensamblaje actuales como fuente de verdad.

## 7. Área E — Aprendizaje STEAM

### E1. Aprendizaje guiado
- Presentar instrucciones por pasos y objetivos concretos.
- Indicar qué se espera del estudiante y cómo se valida cada actividad.
- Permitir consultar las instrucciones sin abandonar la actividad.
- No desbloquear fases si las reglas pedagógicas actuales requieren completar condiciones previas.

### E2. Retos y laboratorios
- Añadir retos prácticos conectados con las fases STEAM existentes.
- Permitir experimentar con variables como profundidad, densidad, presión y lastre cuando corresponda.
- Mostrar resultados y unidades.
- Explicar la relación entre el cambio realizado y el resultado observado.
- Evitar presentar valores simulados como mediciones reales.

### E3. Retroalimentación y evaluación
- Dar retroalimentación inmediata después de respuestas o acciones evaluables.
- Explicar por qué una respuesta es correcta o incorrecta.
- Mostrar objetivos y competencias alcanzados usando datos de evaluación existentes.
- Mantener trazabilidad entre actividad, resultado y progreso guardado.

### E4. Bitácora de aprendizaje
- Registrar actividades, experimentos, descubrimientos y resultados relevantes.
- Permitir consultar el historial por fecha o fase.
- Guardar de forma segura y evitar duplicados al recargar.
- No registrar datos personales innecesarios.

## 8. Área F — Personalización y accesibilidad

- Preferencias de sensibilidad de controles, cuando aplique.
- Configuración de teclas.
- Volumen y efectos de sonido, si el proyecto los utiliza.
- Calidad gráfica baja, media y alta, si el motor y los assets lo permiten.
- Tamaño de texto y contraste.
- Respeto a `prefers-reduced-motion`.
- Foco visible y navegación por teclado.
- Etiquetas accesibles para botones e iconos.
- Contraste suficiente y estados que no dependan exclusivamente del color.
- Confirmación antes de reiniciar una expedición, borrar un diseño o descartar cambios.
- Guardado de preferencias sin sobrescribir el progreso pedagógico.

## 9. Área G — Exploración y motivación

- Misiones con objetivos claros y criterios de finalización.
- Puntos de interés submarinos.
- Descubrimiento de especies o elementos del entorno, si existen datos y assets apropiados.
- Registro de profundidad máxima y estadísticas de expedición.
- Insignias o logros vinculados a acciones verificables.
- Galería de capturas o fotografías solo si existe soporte técnico y almacenamiento apropiado.
- Historial de expediciones.
- Desafíos de ingeniería conectados con el ensamblaje y la física.

Estas funciones deben complementar el aprendizaje, no convertirlo en una colección de recompensas sin valor educativo.

## 10. Área H — Rendimiento y robustez

- Medir rendimiento antes y después de introducir efectos visuales.
- Evitar crear listeners duplicados al entrar/salir de pantalla completa o cambiar de sección.
- Liberar recursos WebGL, geometrías, materiales y texturas cuando corresponda.
- Evitar recalcular layouts en cada frame si basta con reaccionar a eventos de resize.
- Proporcionar niveles gráficos según capacidades del dispositivo.
- Mostrar un mensaje útil si WebGL no está disponible.
- Gestionar errores de carga de assets sin sustituir ni renombrar los recursos originales.
- Mantener rutas relativas y configuración compatibles con el despliegue actual.

## 11. Plan de pruebas y criterios de aceptación

### 11.1 Pruebas automatizadas
- Pruebas de estados del menú y modo inmersivo.
- Pruebas de sincronización entre clases CSS y estado de la aplicación.
- Pruebas del evento de entrada/salida de fullscreen.
- Pruebas de redimensionamiento y llamada al método de resize del motor.
- Pruebas de visibilidad y accesibilidad de controles esenciales.
- Pruebas de persistencia de preferencias.
- Pruebas de no regresión para ensamblaje, física, guardado y STEAM.

### 11.2 Pruebas de navegador real
Ejecutar con navegador compatible con WebGL y comprobar al menos estas resoluciones:

| Perfil | Resolución de referencia |
|---|---:|
| Escritorio amplio | 1920 × 1080 |
| Laptop | 1366 × 768 |
| Tablet | 1024 × 768 |
| Móvil | 390 × 844 |

En cada perfil, probar menú abierto/cerrado, fullscreen, HUD, panel de piloto y cambio de orientación cuando aplique.

### 11.3 Criterios de aceptación
- No aparece espacio vacío no intencional junto al escenario 3D.
- El canvas coincide con el área visible asignada al simulador.
- Los instrumentos y controles esenciales siguen accesibles.
- No hay scroll horizontal accidental.
- La salida de pantalla completa restaura el layout anterior.
- No se duplican eventos ni se degrada progresivamente el rendimiento.
- No se pierden diseños, preferencias ni progreso STEAM.
- No se rompen las rutas de los assets originales.

## 12. Priorización de implementación

### P0 — Bloqueantes de usabilidad
1. Pantalla completa y menú oculto.
2. Redimensionamiento correcto de Babylon.js.
3. Acceso a controles esenciales y salida de fullscreen.
4. Pruebas automatizadas y visuales de los estados combinados.
5. No regresión de las funciones existentes.

### P1 — Mejoras centrales
1. Navegación y estados activos.
2. HUD personalizable y legible.
3. Tutorial de controles y pilotaje asistido.
4. Mensajes y retroalimentación de ensamblaje.
5. Accesibilidad y preferencias.

### P2 — Profundización educativa
1. Retos STEAM y laboratorios interactivos.
2. Bitácora de aprendizaje.
3. Evaluación visual de competencias.
4. Historial de expediciones.

### P3 — Ampliación de exploración
1. Sonar avanzado.
2. Misiones y puntos de interés.
3. Descubrimientos y galería.
4. Insignias y desafíos adicionales.

## 13. Entregables esperados para v14

- Código actualizado con cambios pequeños y trazables.
- Pruebas automatizadas nuevas y existentes ejecutables.
- Guía de pruebas manuales de navegador.
- Registro de cambios y decisiones técnicas.
- Lista de funcionalidades completadas, pendientes y limitaciones.
- Confirmación de que las rutas y nombres de assets originales se conservaron.
- Evidencia de pruebas visuales en los perfiles de pantalla definidos.

## 14. Fuera de alcance / dependencias

- No se incluyen ni se regeneran los modelos 3D, texturas, imágenes o audios originales del propietario.
- No se debe asumir que los assets no existen solo porque no estén dentro del ZIP compartido.
- La integración final de recursos pesados requiere que estén disponibles en el entorno local del propietario o en el paquete de despliegue.
- No se debe cambiar la tecnología principal ni reescribir el simulador completo para implementar mejoras de interfaz.

---

## 15. Checklist general

- [ ] Revisar las funciones existentes antes de modificar.
- [ ] Corregir y validar pantalla completa + menú oculto.
- [ ] Validar resize de Babylon.js y canvas.
- [ ] Mejorar navegación y menú.
- [ ] Mejorar HUD e instrumentos.
- [ ] Mejorar controles y pilotaje asistido.
- [ ] Mejorar cámaras y pausa.
- [ ] Mejorar guía de ensamblaje.
- [ ] Añadir deshacer/rehacer de forma segura.
- [ ] Mejorar actividades y retroalimentación STEAM.
- [ ] Incorporar bitácora.
- [ ] Mejorar preferencias y accesibilidad.
- [ ] Añadir misiones y registro de expediciones.
- [ ] Revisar rendimiento y errores WebGL.
- [ ] Ejecutar pruebas automatizadas.
- [ ] Ejecutar pruebas visuales en navegador real.
- [ ] Verificar que los assets originales conservan sus rutas.
- [ ] Actualizar documentación y versión de forma consistente.

**Fin del documento.**
