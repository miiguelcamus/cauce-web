(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var cl = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var movil = matchMedia('(max-width: 760px)').matches;

  var burger = $('.burger'), menu = $('#menu');
  if (burger) burger.addEventListener('click', function () {
    var a = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!a)); menu.classList.toggle('abierto', !a);
  });
  var cab = $('.cab');
  function onCab() { cab.classList.toggle('sol', scrollY > 30); }
  addEventListener('scroll', onCab, { passive: true }); onCab();

  function prog(el) { var r = el.getBoundingClientRect(); return cl(-r.top / ((el.offsetHeight - innerHeight) || 1), 0, 1); }
  var tareas = [];

  // Trabajos flotando: se abren hacia fuera al bajar
  var esc = $('[data-esc]');
  if (esc && !reduce && !movil) {
    var fls = $$('.esc-pin > .fl', esc), cc = $('.esc-c', esc);
    tareas.push(function () {
      var r0 = esc.getBoundingClientRect(); if (r0.bottom < 0 || r0.top > innerHeight) return; var p = prog(esc), w = innerWidth, h = innerHeight;
      fls.forEach(function (f) {
        if (!f._p) { var cs = getComputedStyle(f); f._p = [parseFloat(f.dataset.v), parseFloat(cs.getPropertyValue('--x')) / 100 - .42, parseFloat(cs.getPropertyValue('--y')) / 100 - .42]; }
        var v = f._p[0], x = f._p[1], y = f._p[2];
        f.style.setProperty('--tx', (x * w * .22 * p * v).toFixed(1) + 'px');
        f.style.setProperty('--ty', (y * h * .3 * p * v - p * 90 * v).toFixed(1) + 'px');
        f.style.setProperty('--s', (1 + p * .08 * v).toFixed(3));
      });
      cc.style.transform = 'translateY(' + (-p * 30).toFixed(1) + 'px)';
    });
  }

  var pend = false, sigue = false;
  function tick() { pend = false; sigue = false; tareas.forEach(function (f) { if (f() === true) sigue = true; }); if (sigue) pedir(); }
  function pedir() { if (!pend) { pend = true; requestAnimationFrame(tick); } }
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir); pedir();

  // Formulario de muestra → WhatsApp
  var f = $('[data-muestra]');
  if (f) f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { return (f.elements[n].value || '').trim(); }, err = $('[data-error]', f);
    if (!v('negocio')) { err.textContent = 'Escribe el nombre de tu negocio.'; err.hidden = false; f.elements.negocio.focus(); return; }
    err.hidden = true;
    var L = ['Hola, Miguel. Quiero ver una muestra de la web para mi negocio.', '• Negocio: ' + v('negocio')];
    if (v('ciudad')) L.push('• Ciudad: ' + v('ciudad'));
    if (v('enlace')) L.push('• Instagram / Google: ' + v('enlace'));
    if (v('idea')) L.push('• Me gustaría: ' + v('idea'));
    window.open('https://wa.me/34620078486?text=' + encodeURIComponent(L.join('\n')), '_blank', 'noopener');
  });
})();
