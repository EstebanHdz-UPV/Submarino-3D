// Pantalla de carga: datos curiosos que rotan, motas de luz y barra de progreso (window.__progreso).
// Datos curiosos mientras carga (rotan cada pocos segundos).
(function () {
  var tips = [
    'A 10 m de profundidad la presión ya es el doble que en la superficie: +1 atm cada 10 m.',
    'El rojo es el primer color que absorbe el agua: a 20 m casi todo se ve azul-verdoso.',
    'Por debajo de 200 m empieza la zona del crepúsculo: allí ya no llega luz suficiente para la fotosíntesis.',
    'Los propulsores eléctricos de un sumergible como el NAUTILUS mueven 10 toneladas a unos 3 nudos.',
    'La fibra de carbono es ligera y resistente, pero las cargas de presión repetidas pueden delaminarla.',
    'Las fumarolas hidrotermales expulsan agua a más de 350 °C; el agua no hierve por la enorme presión.',
    'Muchos animales abisales producen su propia luz: se llama bioluminiscencia.',
    'Pulsa L para encender o apagar los focos y V para cambiar de cámara.'
  ];
  var i = Math.floor(Math.random() * tips.length), el = document.getElementById('cg-tip');
  function siguiente() { if (!el) return; el.classList.remove('cg-in'); void el.offsetWidth; el.textContent = tips[i++ % tips.length]; el.classList.add('cg-in'); }
  siguiente(); window.__cgTips = setInterval(siguiente, 4200);
  var motas = document.querySelector('.cg-motas');
  for (var k = 0; k < 40; k++) { var m = document.createElement('i'); m.style.left = (Math.random() * 100) + '%'; m.style.animationDelay = (-Math.random() * 14) + 's'; m.style.animationDuration = (9 + Math.random() * 9) + 's'; m.style.opacity = (0.2 + Math.random() * 0.6).toFixed(2); motas.appendChild(m); }
  window.__progreso = function (p, txt) {
    var b = document.querySelector('.cg-barra'); if (b) { b.style.setProperty('--p', Math.max(0, Math.min(100, p)) + '%'); b.setAttribute('aria-valuenow', Math.round(p)); }
    if (txt) { var e = document.getElementById('cg-estado'); if (e) e.textContent = txt; }
  };
})();
