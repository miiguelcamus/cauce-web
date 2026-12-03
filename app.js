(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var cl = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  var burger = $('.burger'), menu = $('#menu');
  if (burger) burger.addEventListener('click', function () {
    var a = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!a)); menu.classList.toggle('abierto', !a);
  });
  var cab = $('.cab');
  function onCab() { cab.classList.toggle('sol', scrollY > 30); }
  addEventListener('scroll', onCab, { passive: true }); onCab();

  /* ---------- Secuencia de fotogramas del río ---------- */
  var N = 112;
  var movil = matchMedia('(max-width: 760px)').matches;
  var dir = movil ? 'rio/m/' : 'rio/d/';
  var frames = new Array(N), cargados = 0;
  function src(i) { return dir + String(i + 1).padStart(3, '0') + '.webp'; }
  function carga(i, cb) {
    if (frames[i]) { cb && cb(); return; }
    var im = new Image(); im.decoding = 'async';
    im.onload = function () { frames[i] = im; cargados++; cb && cb(); pedir(); };
    im.src = src(i);
  }
  // orden de carga: primero, luego saltos cada vez más finos (se puede recorrer enseguida)
  var orden = [0]; [32, 16, 8, 4, 2, 1].forEach(function (p) { for (var i = 0; i < N; i += p) if (orden.indexOf(i) < 0) orden.push(i); });
  var lienzos = $$('[data-rio]');
  if (lienzos.length) {
    var k = 0;
    (function sig() { if (k >= orden.length) return; var i = orden[k++]; carga(i, function () { setTimeout(sig, 0); }); })();
    (function sig2() { if (k >= orden.length) return; var i = orden[k++]; carga(i, function () { setTimeout(sig2, 0); }); })();
  }
  function cercano(i) {
    if (frames[i]) return frames[i];
    for (var d = 1; d < N; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
    return null;
  }
  function pinta(cv, idx, zoom) {
    var im = cercano(cl(Math.round(idx), 0, N - 1)); if (!im) return;
    var dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var c = cv.getContext('2d'), s = Math.max(cv.width / im.width, cv.height / im.height) * (zoom || 1);
    var iw = im.width * s, ih = im.height * s;
    c.imageSmoothingQuality = 'high';
    c.drawImage(im, (cv.width - iw) / 2, (cv.height - ih) / 2, iw, ih);
    if (cv._ult !== im) { cv._ult = im; }
  }

  function prog(el) { var r = el.getBoundingClientRect(); return cl(-r.top / ((el.offsetHeight - innerHeight) || 1), 0, 1); }
  var tareas = [];

  // Travesía de la portada: el río avanza con el scroll y los textos van cambiando
  var trav = $('[data-trav]');
  if (trav) {
    var cv = $('[data-rio]', trav), caps = $$('.cap', trav), barra = $('[data-prog]', trav), baja = $('.trav-baja', trav);
    var pAct = 0;
    tareas.push(function () {
      var p = prog(trav);
      pAct += (p - pAct) * (reduce ? 1 : .18);
      pinta(cv, pAct * (N - 1), 1 + pAct * .08);
      barra.style.setProperty('--p', pAct.toFixed(3));
      baja.style.setProperty('--bo', cl(1 - p * 8, 0, 1).toFixed(2));
      var n = caps.length, seg = 1 / n;
      caps.forEach(function (c, i) {
        var a = (p - i * seg) / seg;            // 0..1 dentro de su tramo
        var o = i === 0 ? cl(1 - (a - .55) / .3, 0, 1) : (i === n - 1 ? cl(a / .25, 0, 1) : cl(Math.min(a / .25, (1 - a) / .3), 0, 1));
        if (i === 0 && a < 0) o = 1;
        c.style.setProperty('--co', o.toFixed(3));
        c.style.setProperty('--cy', ((1 - o) * (a < .5 ? 30 : -30)).toFixed(1) + 'px');
        c.classList.toggle('on', o > .5);
      });
      return Math.abs(p - pAct) > .0005;
    });
  }

  // Cabeceras interiores: el río se mueve un poco al bajar
  $$('.int-cab [data-rio]').forEach(function (cv) {
    var base = +cv.dataset.frame || 0;
    tareas.push(function () { var r = cv.parentNode.getBoundingClientRect(); if (r.bottom < 0) return; var p = cl(-r.top / r.height, 0, 1); pinta(cv, base + p * 20, 1.02 + p * .06); });
  });

  // Trabajos flotando: se abren hacia fuera al bajar
  var esc = $('[data-esc]');
  if (esc && !reduce && !movil) {
    var fls = $$('.esc-pin > .fl', esc), cc = $('.esc-c', esc);
    tareas.push(function () {
      var p = prog(esc), w = innerWidth, h = innerHeight;
      fls.forEach(function (f) {
        var cs = getComputedStyle(f), v = parseFloat(f.dataset.v), x = parseFloat(cs.getPropertyValue('--x')) / 100 - .42, y = parseFloat(cs.getPropertyValue('--y')) / 100 - .42;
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
