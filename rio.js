/* Cauce Studio · el río de la portada.
   Vídeo real del río dibujado en WebGL a la resolución de la pantalla.
   Al cambiar de tramo, el agua "salpica" la pantalla: gotas que refractan el río,
   una onda que deforma la imagen y una neblina de gotitas que se escurre. */
(function () {
  var trav = document.querySelector('[data-trav]');
  if (!trav) return;
  var cv = trav.querySelector('.trav-c'), caps = [].slice.call(trav.querySelectorAll('.cap'));
  var barra = trav.querySelector('[data-prog]'), baja = trav.querySelector('.trav-baja');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var movil = matchMedia('(max-width: 760px)').matches;

  // vídeo fuente (oculto): se dibuja en el lienzo
  var v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.preload = 'auto'; v.crossOrigin = 'anonymous';
  var h264 = v.canPlayType('video/mp4; codecs="avc1.640028"');
  v.src = (movil ? 'rio/rio-m' : 'rio/rio-d') + (h264 ? '.mp4' : '.webm');
  v.className = 'trav-v'; v.setAttribute('aria-hidden', 'true');
  trav.querySelector('.trav-pin').appendChild(v);

  var gl = cv.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) { v.classList.add('trav-v-sola'); arrancaTextos(); intentaPlay(); return; }

  var MAXG = 56;
  var VS = 'attribute vec2 p;varying vec2 vu;void main(){vu=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;varying vec2 vu;',
    'uniform sampler2D V;uniform vec2 R;uniform vec2 VR;uniform float Z;uniform float T;',
    'uniform vec4 G[' + MAXG + '];uniform vec4 O;uniform float M;uniform float L;',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    // coordenadas de vídeo con "cover" y zoom
    'vec2 cover(vec2 s){float ra=R.x/R.y,va=VR.x/VR.y;vec2 k=ra>va?vec2(1.,va/ra):vec2(ra/va,1.);vec2 u=(s-.5)*k/Z+.5;return vec2(u.x,1.-u.y);}',
    'vec3 vid(vec2 s){return texture2D(V,cover(s)).rgb;}',
    'void main(){',
    ' vec2 s=vu; float mn=min(R.x,R.y); vec2 px=s*R;',
    // onda de impacto
    ' vec2 oc=O.xy*R; float od=length(px-oc)/mn; float ot=O.z;',
    ' float wave=sin(od*38.-ot*16.)*exp(-od*3.)*exp(-ot*2.2)*O.w;',
    ' vec2 dir=normalize(px-oc+1e-4);',
    ' s+=dir*wave*.012*vec2(mn/R.x,mn/R.y);',
    ' vec3 col=vid(s);',
    // neblina de gotitas finas en rejilla
    ' if(M>.01){',
    '  float cell=mn*.022; vec2 g=px/cell; vec2 id=floor(g); vec2 f=fract(g)-.5;',
    '  float r=h21(id); vec2 off=vec2(h21(id+3.1),h21(id+7.7))-.5;',
    '  float sz=.12+.22*h21(id+1.9); float d=length(f-off*.5)/sz;',
    '  float on=step(r,M*.32);',
    '  if(d<1.&&on>.5){vec2 n=(f-off*.5)/sz; float hh=sqrt(1.-d*d);',
    '   vec3 rc=vid(s+n*sz*cell/R*1.6); rc=rc*1.06+.03;',
    '   rc*=1.-.18*smoothstep(.7,1.,d)*(.5+.5*n.y*-1.); rc+=pow(max(dot(normalize(vec3(n,hh)),normalize(vec3(-.4,.5,.8))),0.),18.)*.7;',
    '   col=mix(col,rc,smoothstep(1.,.85,d)*M);}',
    ' }',
    // gotas grandes
    ' for(int i=0;i<' + MAXG + ';i++){vec4 q=G[i]; if(q.w<.01)continue;',
    '  vec2 c=q.xy*R; float rad=q.z*mn; vec2 dv=px-c; dv.y*=1.08; float d=length(dv)/rad; if(d>1.15)continue;',
    '  vec2 n=dv/rad; float hh=sqrt(max(1.-d*d,0.));',
    '  vec3 rc=vid(s+n*q.z*mn/R*1.9*(.55+.45*hh));',
    '  rc=rc*1.07+.035;',
    '  float edge=smoothstep(.7,1.,d); rc*=1.-.22*edge*(.6-.4*n.y);',
    '  vec3 N=normalize(vec3(n*.9,hh+.15)); float sp=pow(max(dot(N,normalize(vec3(-.45,.55,.7))),0.),40.);',
    '  rc+=sp*1.1+pow(max(dot(N,normalize(vec3(.3,-.5,.8))),0.),6.)*.08;',
    '  float a=smoothstep(1.,.92,d)*q.w;',
    '  float sh=smoothstep(1.12,1.,length(dv-vec2(0.,-rad*.08))/rad)*(1.-smoothstep(.92,1.,d))*.16*q.w;', // sombra fina alrededor
    '  col*=1.-sh; col=mix(col,rc,a);}',
    ' col=pow(col,vec3(.97))*L;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');
  function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return null; } return o; }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { v.classList.add('trav-v-sola'); arrancaTextos(); intentaPlay(); return; }
  var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['V', 'R', 'VR', 'Z', 'T', 'G', 'O', 'M', 'L'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.V, 0);

  var dpr = Math.min(window.devicePixelRatio || 1, movil ? 2 : 1.75);
  function tam() { cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); gl.viewport(0, 0, cv.width, cv.height); }
  tam(); addEventListener('resize', tam);

  // ---- gotas ----
  var gotas = [], onda = { x: .5, y: .5, t: 9, f: 0 }, niebla = 0;
  function salpica(x, y, fuerza) {
    if (reduce) return;
    fuerza = fuerza || 1;
    onda = { x: x, y: y, t: 0, f: 2.0 * fuerza }; niebla = Math.min(1, niebla + .8 * fuerza);
    var n = Math.round(32 * fuerza);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2, dist = Math.pow(Math.random(), .7) * .42;
      var r = (Math.random() < .2 ? .035 + Math.random() * .03 : .008 + Math.random() * .022);
      gotas.push({ x: x + Math.cos(ang) * dist * .75, y: y + Math.sin(ang) * dist, r: 0, rf: r, vx: Math.cos(ang) * .0006, vy: Math.sin(ang) * .0006, vida: 0, dur: 1.4 + Math.random() * 1.6, crece: .06 + Math.random() * .12 });
    }
    if (gotas.length > MAXG) gotas.splice(0, gotas.length - MAXG);
  }
  var arr = new Float32Array(MAXG * 4);

  // ---- tramos y textos ----
  var actual = 0;
  function prog() { var r = trav.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / ((trav.offsetHeight - innerHeight) || 1))); }
  function tramo(p) { return Math.min(caps.length - 1, Math.floor(p * caps.length * .999)); }
  function muestra(i, primero) {
    caps.forEach(function (c, k) { c.classList.toggle('on', k === i); c.classList.toggle('fuera', k !== i); });
    if (!primero) {
      var x = movil ? .5 : .32 + Math.random() * .1, y = movil ? .62 : .45 + (Math.random() - .5) * .1;
      salpica(x, y, 1);
    }
  }
  function arrancaTextos() { muestra(tramo(prog()), true); addEventListener('scroll', function () { var t = tramo(prog()); if (t !== actual) { actual = t; muestra(t); } }, { passive: true }); }
  arrancaTextos();

  // ---- vídeo ----
  var listo = false;
  function intentaPlay() { var p = v.play(); if (p && p.catch) p.catch(function () { addEventListener('touchstart', function u() { removeEventListener('touchstart', u); v.play(); }, { once: true }); }); }
  v.addEventListener('playing', function () { listo = true; document.documentElement.classList.add('rio-listo'); if (!salpicado) { salpicado = true; setTimeout(function () { salpica(movil ? .5 : .62, .55, 1.1); }, 350); } });
  var salpicado = false;
  intentaPlay();
  var nuevoFrame = true;
  if ('requestVideoFrameCallback' in v) { (function cb() { nuevoFrame = true; v.requestVideoFrameCallback(cb); })(); }

  // pausar cuando no se ve
  var visible = true;
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { intentaPlay(); requestAnimationFrame(frame); } else v.pause(); }).observe(trav);

  var ult = performance.now(), lentos = 0;
  function frame(now) {
    if (!visible) return;
    var dt = Math.min(.05, (now - ult) / 1000); ult = now;
    if (dt > .028) { if (++lentos > 50 && dpr > .8) { dpr -= .25; tam(); lentos = 0; } } else lentos = Math.max(0, lentos - 1);
    var p = prog();
    barra && barra.style.setProperty('--p', p.toFixed(3));
    baja && baja.style.setProperty('--bo', Math.max(0, 1 - p * 8).toFixed(2));
    if (listo && v.readyState >= 2) {
      if (nuevoFrame || !('requestVideoFrameCallback' in v)) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        nuevoFrame = false;
      }
      // simulación de gotas: crecen al caer, resbalan hacia abajo y se secan
      for (var i = gotas.length - 1; i >= 0; i--) {
        var g = gotas[i]; g.vida += dt;
        g.r += (g.rf - g.r) * Math.min(1, dt / g.crece);
        g.x += g.vx; g.y += g.vy; g.vx *= .9; g.vy *= .9;
        if (g.vida > .5 && g.rf > .02) g.y += dt * (.012 + g.rf * .6) * (.5 + Math.random());
        if (g.vida > g.dur) gotas.splice(i, 1);
      }
      arr.fill(0);
      gotas.forEach(function (g, k) { var a = Math.min(1, (g.dur - g.vida) / .6); arr[k * 4] = g.x; arr[k * 4 + 1] = 1 - g.y; arr[k * 4 + 2] = g.r; arr[k * 4 + 3] = Math.max(0, a); });
      onda.t += dt; niebla = Math.max(0, niebla - dt * .9);
      gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.VR, v.videoWidth, v.videoHeight);
      gl.uniform1f(U.Z, 1 + p * .12); gl.uniform1f(U.T, now / 1000);
      gl.uniform4fv(U.G, arr); gl.uniform4f(U.O, onda.x, 1 - onda.y, onda.t, onda.f); gl.uniform1f(U.M, niebla); gl.uniform1f(U.L, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
