# Instalación y operación — Nautilus v12

## Requisitos previos

- Node.js 18 o superior.
- Navegador moderno con WebGL2.
- Paquete del proyecto descomprimido en una carpeta local.

Los modelos y texturas pueden venir en un paquete de assets separado. Su ausencia no debe resolverse descargando archivos arbitrarios desde internet; utiliza el paquete oficial correspondiente.

## Inicio en Windows

1. Descomprime `nautilus-v12.zip`.
2. Abre la carpeta `submarino-v12`.
3. En el explorador, abre una terminal en esa carpeta.
4. Ejecuta:

```powershell
node --version
npm start
```

5. Visita `http://localhost:3000`.

## Inicio en Linux/macOS

```bash
cd submarino-v12
node --version
npm start
```

Abre `http://localhost:3000`.

## Puerto alternativo

PowerShell:
```powershell
$env:PORT=3100
npm start
```

Linux/macOS:
```bash
PORT=3100 npm start
```

## Migraciones

El servidor aplica las migraciones según su implementación al iniciar. Para ejecutarlas manualmente:

```bash
npm run migrar
node server/migraciones.js --estado
```

No borres `data/db/` para resolver un problema de migración. Primero realiza una copia de seguridad y revisa el estado de las migraciones.

## Pruebas automatizadas

```bash
npm test
```

El comando usa `node:test`. Las pruebas de modelos o texturas se pueden omitir si el paquete de assets opcionales no se encuentra en el entorno de pruebas. Comprueba el resumen TAP: distingue `pass`, `fail` y `skipped`.

## Problemas frecuentes

### La página no abre
- Confirma que `npm start` sigue ejecutándose.
- Revisa la dirección y el puerto.
- Comprueba que no haya otro proceso usando el puerto configurado.

### La escena 3D no aparece
- Usa un navegador con WebGL2 habilitado.
- Actualiza el controlador gráfico.
- Revisa la consola del navegador para identificar rutas de recursos no encontradas.

### Un modelo no se carga
- Comprueba que el asset esté en la ruta esperada por el catálogo.
- Verifica mayúsculas/minúsculas y extensión `.glb` o `.gltf`.
- Consulta `ASSETS.md`. Los recursos pueden estar fuera del ZIP de código.

### El diseño no carga
- Valida el JSON.
- Comprueba que cada `partId` exista en `data/parts.json`.
- Comprueba que los puntos existan en `data/assembly-rules.json`.
- Revisa la consola y el SLog para mensajes de compatibilidad.

### El progreso parece anterior
- Identifica si se está leyendo progreso, autoguardado o diseño de ejemplo.
- No reemplaces el diseño de referencia para limpiar una sesión de alumno.
- Consulta `TELEMETRIA_Y_GUARDADO.md` antes de borrar archivos.

## Entrega para alumno

El paquete inicial debe conservar el diseño de referencia `data/designs/ejemplo.json`, pero entregar vacíos los archivos de progreso y sesión que correspondan a la distribución limpia. No reutilices archivos personales de autoguardado como plantilla de entrega.
