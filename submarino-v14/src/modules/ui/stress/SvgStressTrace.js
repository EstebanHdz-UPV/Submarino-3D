/**
 * Datos para el trazado SVG longitudinal del esfuerzo del casco.
 * Las razones proceden del modelo simplificado de secciones de HullStress.
 */
export function crearDatosTrazadoSvg(casco, razones) {
  if (!casco || !Array.isArray(razones) || razones.length === 0 ||
      !razones.every(Number.isFinite)) {
    throw new TypeError('Se requiere un casco y razones de esfuerzo finitas.');
  }
  const width = 720, left = 40, usable = width - 2 * left;
  const maxRatio = Math.max(...razones);
  const color = (ratio) => {
    const t = Math.max(0, Math.min(1, ratio));
    const stops = [
      { at: 0, rgb: [35, 105, 210] },
      { at: 0.55, rgb: [35, 190, 190] },
      { at: 0.8, rgb: [245, 195, 55] },
      { at: 1, rgb: [205, 48, 48] }
    ];
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1].at) i++;
    const a = stops[i], b = stops[i + 1], f = (t - a.at) / (b.at - a.at);
    return `rgb(${a.rgb.map((v, k) => Math.round(v + (b.rgb[k] - v) * f)).join(',')})`;
  };
  const segmentWidth = usable / razones.length;
  return {
    width, height: 190, left, usable, maxRatio,
    forma: casco.forma,
    segmentos: razones.map((ratio, index) => ({
      x: left + index * segmentWidth,
      width: segmentWidth + 0.5,
      ratio,
      color: color(ratio),
      index: index + 1
    }))
  };
}
