// Reglas de ubicación de cada tipo de pieza. Todas las piezas se pueden poner donde sea, pero si quedan en un
// lugar donde no pueden funcionar se explica por qué y se aplica la consecuencia física (factor 0..1).
// posRel: x derecha e y arriba en radios del casco, z hacia la proa en medios largos. Funciones puras (sin Babylon).

/**
 * Revisa la ubicación de una pieza.
 * @param {object} part pieza del catálogo
 * @param {{x:number,y:number,z:number,zona?:string}} p posición relativa
 * @param {'interior'|'exterior'} zona dentro del casco a presión o sobre su superficie
 * @returns {{mensaje:string, factor:number}|null} null si está bien colocada
 */
export function revisarUbicacion(part, p, zona) {
  if (!part || !p || part.tipo === 'casco') return null;
  const x = Number(p.x) || 0, y = Number(p.y) || 0, z = Number(p.z) || 0, dentro = zona === 'interior';
  const mal = (mensaje, factor = 1) => ({ mensaje: `${part.nombre}: ${mensaje}`, factor });
  switch (part.tipo) {
    case 'propulsion':
      if (dentro) return mal('dentro del casco la hélice no tiene agua que empujar. No dará empuje: colócalo afuera, en la popa.', 0);
      if (z > 0.2) return mal('está en la proa. La hélice empuja contra el propio casco y el timón pierde efecto (pierde la mitad del empuje). Va en la popa.', 0.5);
      return null;
    case 'aletas':
      if (dentro) return mal('las aletas y el timón deben estar en contacto con el agua. Dentro del casco no sirven para maniobrar.', 0);
      if (z > -0.2) return mal('las aletas estabilizan y gobiernan desde la popa, como las plumas de una flecha. Adelante el submarino se vuelve inestable y casi no gira.', 0.3);
      return null;
    case 'focos':
      if (dentro) return mal('dentro del casco solo iluminan la cabina; el mar sigue a oscuras. Van afuera, en la proa.', 0.2);
      if (z < 0) return mal('en la popa alumbran hacia atrás y el piloto no ve el camino. Van en la proa.', 0.3);
      return null;
    case 'sonar':
      if (dentro) return mal('el casco bloquea las ondas de sonido. El sonar debe ir afuera, mirando al frente o al fondo.', 0.2);
      if (z < 0) return mal('en la popa el casco y las hélices tapan y ensucian la señal. Va en la proa o bajo la quilla delantera.', 0.4);
      return null;
    case 'cabina':
      if (dentro) return mal('el domo de observación es la ventana del submarino: dentro del casco no se ve nada.', 1);
      if (z < 0.3) return mal('el domo va en la proa para que el piloto vea hacia delante. En otro sitio la vista queda tapada.', 1);
      return null;
    case 'lastre':
      if (dentro) return mal('dentro del casco a presión el tanque de lastre no puede tomar ni expulsar agua del mar. Debe ir afuera, arriba.', 0);
      if (y < 0) return mal('los tanques de lastre van arriba: al vaciarlos dan flotabilidad por encima del centro de gravedad. Abajo el submarino tiende a voltearse.', 1);
      return null;
    case 'flotabilidad':
      if (dentro) return mal('dentro del casco la espuma sintáctica no desplaza agua del mar: no aporta flotabilidad adicional. Debe ir afuera, arriba.', 0);
      if (y < 0) return mal('la espuma de flotabilidad va en lo alto. Abajo sube el centro de gravedad relativo y el submarino se voltea al sumergirse.', 1);
      return null;
    case 'bateria':
      if (!dentro) return mal('fuera del casco a presión la batería se inunda y hace cortocircuito. Debe ir dentro, abajo.', 0);
      if (y > 0.3) return mal('es la pieza más pesada: arriba sube el centro de gravedad y el submarino pierde estabilidad. Va en el fondo del casco.', 1);
      return null;
    case 'lastreFijo':
      if (!dentro) return mal('fuera del casco los pesos quedan expuestos y aumentan el arrastre; deben ir dentro, en la quilla.', 1);
      if (y > 0) return mal('los pesos de compensación bajan el centro de gravedad; arriba hacen justo lo contrario y el submarino cabecea o se voltea. Van en la quilla.', 1);
      return null;
    case 'controles':
      if (!dentro) return mal('el timón y el panel de instrumentos se manejan desde la cabina. Afuera el piloto no puede usarlos.', 0);
      return null;
    case 'torre': case 'escotilla': case 'periscopio':
      if (dentro) return mal('dentro del casco no comunica con el exterior ni se puede abrir o desplegar. Debe ir afuera, en lo alto.', 0);
      if (y < 0.5) return mal('va en lo alto del casco. Abajo queda bajo el agua al salir a superficie y no se puede abrir ni usar.', 0);
      return null;
    case 'portillas':
      if (dentro) return mal('dentro del casco las portillas quedan tapadas por la pared y no dejan ver el mar. Van en los costados exteriores.', 0);
      if (Math.abs(x) < 0.5) return mal('las portillas son ventanas laterales: van en los costados del casco para ver hacia los lados.', 1);
      return null;
    case 'robot':
      if (part.robot === 'dron') {
        if (dentro) return mal('dentro del casco el mini ROV no puede salir al agua ni acoplarse. Coloca la cuna afuera, en el lomo.', 0);
        if (y < 0.6) return mal('la cuna del mini ROV va en el lomo (arriba). Abajo el dron no puede despegar ni volver a acoplarse.', 0);
        return null;
      }
      if (dentro) return mal('las herramientas y robots trabajan en el agua: dentro del casco no alcanzan nada.', 0);
      if (y > 0.2) return mal('los brazos y herramientas trabajan hacia el fondo marino: arriba no alcanzan el lecho. Van abajo, en la proa.', 0.4);
      return null;
    default: return null;
  }
}

/** Zona efectiva de una pieza colocada (la que eligió el jugador o la natural de su punto de montaje). */
export const zonaEfectiva = (slot, posRel) => posRel?.zona ?? (slot?.externo === false ? 'interior' : 'exterior');

/** Problemas de ubicación de todo el ensamblaje: [{slot, mensaje, factor}]. */
export function alertasDeUbicacion(assembly) {
  const out = [];
  for (const slot of assembly?.slots ?? []) {
    const it = assembly.get(slot.id); if (!it || slot.tipo === 'casco') continue;
    const p = it.posRel ?? slot.posRel;
    const r = revisarUbicacion(it.part, p, zonaEfectiva(slot, it.posRel));
    if (r) out.push({ slot: slot.id, ...r });
  }
  return out;
}
