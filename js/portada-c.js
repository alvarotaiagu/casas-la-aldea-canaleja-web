/* ------------------------------------------------------------------
   Casas La Aldea · portada C «Agua templada» (la de por defecto)
   Portada del boceto (ref/bocetos/c.html, js/c.js, css/c.css), en módulo.

   La piscina de noche con agua de verdad: una malla de alturas en la CPU
   (200 × 90) que rebota en el borde del vaso (sale de img/agua-mascara.png)
   y un sombreador WebGL que desvía la foto según las olas. Encima, el tiempo
   de ahora en Canaleja (Open-Meteo): con 12 °C o menos y la piscina en su
   temporada de climatizada sale vapor del agua; si nieva, nieva. Sin dato,
   no se pinta nada. ?tiempo=nieve lo fuerza para revisarlo.

   Gesto propio (§5 bis): tocar el agua deja ondas (el dedo o el ratón).
   Al bajar, la cámara se acerca al agua y aparece la frase de su Instagram.
   Sin WebGL, o con movimiento reducido, la foto queda quieta (plan B); el
   dato del tiempo sigue saliendo.

   Exporta HTML y montar(seccion) → desmontar(). El HTML va también, tal
   cual, en index.html entre sus marcas (la foto es el LCP de la web).
   ------------------------------------------------------------------ */
import { vista, quieto as esQuieto, suave, lineal, progreso, tiempo, recursos, tonoCabecera, ponerHTML } from './portada-comun.js';

export const HTML = `<!-- PORTADA C -->
<div class="pc">
  <div class="pc-escena">
    <div class="pc-foto">
      <img class="pc-img" src="img/piscina-noche-2048.webp" srcset="img/piscina-noche-1280.webp 1280w, img/piscina-noche-2048.webp 2048w" sizes="230vw" alt="La piscina de Casas La Aldea de noche, iluminada de azul, con la cubierta recogida al fondo y sombrillas de brezo" width="2048" height="922" fetchpriority="high">
      <canvas class="pc-agua" aria-hidden="true"></canvas>
      <canvas class="pc-frio" aria-hidden="true"></canvas>
    </div>
    <div class="pc-texto-1">
      <p class="ahora pc-ahora" hidden><span class="termometro" aria-hidden="true"></span><span class="pc-ahora-texto"></span></p>
      <h1 id="titulo-portada">Casas La Aldea</h1>
      <p class="pc-sub">Cinco casas de piedra en Canaleja, a 5&nbsp;km de Alcaraz, con una piscina cubierta y climatizada de octubre a junio.</p>
      <a class="boton claro" href="#casas">Ver las casas</a>
    </div>
    <p class="pista pc-pista" aria-hidden="true">Toca el agua</p>
    <figure class="pc-texto-2" aria-hidden="true">
      <blockquote><p>«Hoy nieva en Canaleja y la piscina calentita».</p></blockquote>
      <figcaption>De su Instagram, el 9 de marzo de 2024. De octubre a junio la piscina va cubierta y climatizada; en verano, al aire libre.</figcaption>
    </figure>
  </div>
</div>
<!-- /PORTADA C -->`;

const PROP = 2048 / 922, PX = .43, PY = .70;   // el mismo encuadre que object-position en portada-c.css
const GW = 200, GH = 90;

export function montar(seccion) {
  const r = recursos('c');
  const quieto = esQuieto();
  const raiz = ponerHTML(seccion, HTML, 'pc');
  const html = document.documentElement;
  const $ = s => raiz.querySelector(s);
  const escena = $('.pc-escena'), foto = $('.pc-foto'), img = $('.pc-img'), lienzo = $('.pc-agua'), frio = $('.pc-frio');
  const t1 = $('.pc-texto-1'), t2 = $('.pc-texto-2'), pista = $('.pc-pista');
  const ahora = $('.pc-ahora'), ahoraTexto = $('.pc-ahora-texto');
  raiz.classList.toggle('pc-quieta', quieto);
  tonoCabecera('clara');

  let W = vista.ancho, H = vista.alto, caja = [0, 0, 1, 1];
  function encuadre() {
    W = vista.ancho; H = vista.alto;
    if (W / H > PROP) { const dh = W / PROP; caja = [0, (H - dh) * PY, W, dh]; }
    else { const dw = H * PROP; caja = [(W - dw) * PX, 0, dw, H]; }
  }
  encuadre();
  const aFoto = (x, y) => [(x - caja[0]) / caja[2], (y - caja[1]) / caja[3]];
  const aPantalla = (u, v) => [caja[0] + u * caja[2], caja[1] + v * caja[3]];

  /* ---------- el tiempo de ahora: texto, vapor y nieve ---------- */
  const mes = new Date().getMonth();             // 0 = enero
  const climatizada = mes >= 9 || mes <= 5;      // de octubre a junio, según sus preguntas frecuentes
  let vapor = false, nieve = false;
  tiempo().then(t => {
    if (!r.vivo || !t) return;                   // sin dato, no se pinta nada inventado
    ahoraTexto.textContent = t.real
      ? `Ahora en Canaleja: ${t.temp} °C${t.nieve ? ', nevando' : ''}`
      : 'Vista de prueba: nevando en Canaleja';
    ahora.hidden = false;
    vapor = (climatizada && t.temp <= 12) || !t.real;
    nieve = t.nieve;
    if ((vapor || nieve) && !quieto) arrancaFrio();
  });

  /* ---------- malla de alturas ---------- */
  let actual = new Float32Array(GW * GH), previa = new Float32Array(GW * GH);
  const vaso = new Float32Array(GW * GH);         // 1 dentro del agua, 0 fuera: las olas rebotan en el borde
  const bytes = new Uint8Array(GW * GH);
  const celdasAgua = [];
  function paso() {
    for (let y = 1; y < GH - 1; y++) {
      for (let x = 1; x < GW - 1; x++) {
        const i = y * GW + x;
        const n = (actual[i - 1] + actual[i + 1] + actual[i - GW] + actual[i + GW]) * .5 - previa[i];
        previa[i] = n * .984 * vaso[i];
      }
    }
    const tmp = actual; actual = previa; previa = tmp;
  }
  function gota(u, v, fuerza, radio = 2.5) {
    const cx = u * GW, cy = v * GH;
    for (let y = Math.floor(cy - radio); y <= Math.ceil(cy + radio); y++) {
      for (let x = Math.floor(cx - radio); x <= Math.ceil(cx + radio); x++) {
        if (x < 1 || y < 1 || x >= GW - 1 || y >= GH - 1) continue;
        const d = Math.hypot(x - cx, y - cy) / radio; if (d > 1) continue;
        const i = y * GW + x; actual[i] -= fuerza * (.5 + .5 * Math.cos(d * Math.PI)) * vaso[i];
      }
    }
  }

  /* ---------- WebGL ---------- */
  let gl = null, texAlt, loc = {}, dpr = 1, rebajado = false;
  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FS = `precision mediump float;
    uniform sampler2D uFoto, uMasc, uAlt; uniform vec4 uCaja; uniform vec2 uPaso; uniform float uT, uDpr, uAltoPx;
    float alt(vec2 uv){ return (texture2D(uAlt, uv).r - .5) * 2.; }
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uAltoPx - gl_FragCoord.y) / uDpr;
      vec2 uv = (p - uCaja.xy) / uCaja.zw;
      float m = texture2D(uMasc, uv).r;
      float hx = alt(uv + vec2(uPaso.x, 0.)) - alt(uv - vec2(uPaso.x, 0.));
      float hy = alt(uv + vec2(0., uPaso.y)) - alt(uv - vec2(0., uPaso.y));
      vec3 c = texture2D(uFoto, uv + vec2(hx, hy) * .03 * m).rgb;
      vec3 n = normalize(vec3(-hx * 5., -hy * 5., 1.));
      float brillo = pow(max(dot(n, normalize(vec3(-.35, -.55, .75))), 0.), 36.);
      float ca = sin(uv.x * 95. + uT * 1.2 + sin(uv.y * 64. - uT)) * sin(uv.y * 72. - uT * 1.05 + sin(uv.x * 48. + uT * .7));
      c += m * (brillo * .5 * vec3(.85, 1., 1.) + ca * ca * .045 * vec3(.55, .95, 1.));
      gl_FragColor = vec4(c, 1.);
    }`;
  function textura(fuente, formato) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (fuente) gl.texImage2D(gl.TEXTURE_2D, 0, formato, formato, gl.UNSIGNED_BYTE, fuente);
    return t;
  }
  function preparaGL(mascara) {
    gl = lienzo.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return false;
    const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uFoto', 'uMasc', 'uAlt', 'uCaja', 'uPaso', 'uT', 'uDpr', 'uAltoPx']) loc[n] = gl.getUniformLocation(prog, n);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0); textura(img, gl.RGB);
    gl.activeTexture(gl.TEXTURE1); textura(mascara, gl.LUMINANCE);
    gl.activeTexture(gl.TEXTURE2); texAlt = textura(null);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, GW, GH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.uniform1i(loc.uFoto, 0); gl.uniform1i(loc.uMasc, 1); gl.uniform1i(loc.uAlt, 2);
    gl.uniform2f(loc.uPaso, 1.5 / GW, 1.5 / GH);
    // el vaso, leído de la máscara a la resolución de la malla
    const c = document.createElement('canvas'); c.width = GW; c.height = GH;
    const cc = c.getContext('2d'); cc.drawImage(mascara, 0, 0, GW, GH);
    const d = cc.getImageData(0, 0, GW, GH).data;
    for (let i = 0; i < GW * GH; i++) { vaso[i] = d[i * 4] > 140 ? 1 : 0; if (vaso[i]) celdasAgua.push(i); }
    return true;
  }
  function tamano() {
    encuadre();
    dpr = Math.min(devicePixelRatio || 1, rebajado ? 1 : 1.5);   // tope de DPR
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    if (gl) gl.viewport(0, 0, lienzo.width, lienzo.height);
    frio.width = Math.round(W); frio.height = Math.round(H);
  }
  function pintaAgua(t) {
    for (let i = 0; i < GW * GH; i++) { const h = Math.max(-1, Math.min(1, actual[i] * .5)); bytes[i] = 128 + h * 127; }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texAlt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.uniform4f(loc.uCaja, caja[0], caja[1], caja[2], caja[3]);
    gl.uniform1f(loc.uT, t); gl.uniform1f(loc.uDpr, dpr); gl.uniform1f(loc.uAltoPx, lienzo.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- el dedo y el ratón dejan ondas; quieto, cae una gota de vez en cuando ---------- */
  let zoom = 1;
  function puntoFoto(e) {
    // deshace el zoom del scroll (transform-origin 43 % 76 % de la foto)
    const ox = W * .43, oy = H * .76;
    return aFoto(ox + (e.clientX - ox) / zoom, oy + (e.clientY - oy) / zoom);
  }
  let ultimoX = null, ultimoY = null;
  const fueraPista = () => pista.classList.add('fuera');
  r.on(lienzo, 'pointerdown', e => { const [u, v] = puntoFoto(e); gota(u, v, 1.4, 3); fueraPista(); ultimoX = e.clientX; ultimoY = e.clientY; });
  r.on(lienzo, 'pointermove', e => {
    if (ultimoX !== null && Math.hypot(e.clientX - ultimoX, e.clientY - ultimoY) > 6) {
      const [u, v] = puntoFoto(e); gota(u, v, .35, 2.2); fueraPista();
      ultimoX = e.clientX; ultimoY = e.clientY;
    } else if (ultimoX === null) { ultimoX = e.clientX; ultimoY = e.clientY; }
  });
  r.on(lienzo, 'pointerleave', () => { ultimoX = null; });
  let proximaGota = 1.2;

  /* ---------- vapor y nieve (canvas 2D, dentro de la foto para que acompañen al zoom) ---------- */
  let fctx = null, bocanadas = [], copos = [], frioActivo = false, sprite = null;
  function arrancaFrio() {
    if (frioActivo) return; frioActivo = true;
    fctx = frio.getContext('2d');
    sprite = document.createElement('canvas'); sprite.width = sprite.height = 64;
    const s = sprite.getContext('2d'), g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(225, 240, 245, .9)'); g.addColorStop(1, 'rgba(225, 240, 245, 0)');
    s.fillStyle = g; s.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 150; i++) copos.push({ x: Math.random(), y: Math.random(), r: .8 + Math.random() * 2.2, v: .25 + Math.random() * .6, f: Math.random() * 6.28 });
  }
  function pintaFrio(t) {
    if (!frioActivo) return;
    fctx.clearRect(0, 0, W, H);
    const u = Math.min(1.3, Math.max(.6, W / 1200));
    if (vapor && celdasAgua.length) {
      if (bocanadas.length < 70 && Math.random() < .6) {
        const i = celdasAgua[Math.floor(Math.random() * celdasAgua.length)];
        const [x, y] = aPantalla((i % GW) / GW, Math.floor(i / GW) / GH);
        bocanadas.push({ x, y, vida: 0, dura: 4 + Math.random() * 3, deriva: (Math.random() - .3) * 14 });
      }
      for (const b of bocanadas) {
        b.vida += 1 / 60;
        const k = b.vida / b.dura, tam = (28 + k * 120) * u;
        fctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k)) * .12;
        fctx.drawImage(sprite, b.x + b.deriva * k * u * 4 + Math.sin(t + b.y) * 8 - tam / 2, b.y - k * 160 * u - tam / 2, tam, tam);
      }
      bocanadas = bocanadas.filter(b => b.vida < b.dura);
    }
    if (nieve) {
      fctx.globalAlpha = .85; fctx.fillStyle = '#F2F6F8';
      for (const c of copos) {
        c.y += c.v / H * 2.2; if (c.y > 1.02) { c.y = -.02; c.x = Math.random(); }
        fctx.beginPath(); fctx.arc(c.x * W + Math.sin(t * .8 + c.f) * 14, c.y * H, c.r, 0, 6.283); fctx.fill();
      }
    }
    fctx.globalAlpha = 1;
  }

  /* ---------- el scroll: la cámara baja al agua y aparece la frase de su Instagram ---------- */
  let ultimaQ = -1;
  function coloca(q) {
    if (Math.abs(q - ultimaQ) < 1e-4) return;
    ultimaQ = q;
    zoom = 1 + (quieto ? 0 : suave(.05, .7, q)) * .38;
    foto.style.transform = `scale(${zoom.toFixed(3)})`;
    const fuera = quieto ? 0 : lineal(.03, .2, q);
    t1.style.opacity = (1 - fuera).toFixed(3);
    t1.style.transform = `translate3d(0, ${(-fuera * 60).toFixed(1)}px, 0)`;
    t1.style.visibility = fuera > .99 ? 'hidden' : '';
    const dentro = quieto ? 0 : suave(.5, .7, q);
    t2.style.opacity = dentro.toFixed(3);
    t2.style.transform = `translate3d(0, ${((1 - dentro) * 30).toFixed(1)}px, 0)`;
    t2.style.visibility = dentro < .01 ? 'hidden' : '';
    t2.setAttribute('aria-hidden', dentro > .5 ? 'false' : 'true');
    if (q > .03) fueraPista();
  }

  tamano();
  r.alCambiar(() => { tamano(); ultimaQ = -1; coloca(progreso(raiz)); });
  coloca(0);

  if (quieto) {
    raiz.classList.add('pc-sin-agua');
    raiz.dataset.lista = 'c';
  } else {
    const mascara = new Image();
    mascara.src = 'img/agua-mascara.png';
    Promise.all([img.decode(), mascara.decode()]).then(() => {
      if (!r.vivo) return;
      if (!preparaGL(mascara)) { raiz.classList.add('pc-sin-agua'); gl = null; }
      else { tamano(); raiz.classList.add('pc-con-agua'); }
      raiz.dataset.lista = 'c';
    }).catch(() => { if (r.vivo) { raiz.classList.add('pc-sin-agua'); raiz.dataset.lista = 'c'; } });

    let ultimo = 0, lentos = 0, cuadros = 0;
    r.continuo(escena, ms => {
      const t = ms / 1000;
      // calidad automática: si 90 cuadros seguidos van lentos, DPR 1
      if (ultimo) { if (ms - ultimo > 24) lentos++; cuadros++; }
      ultimo = ms;
      if (!rebajado && cuadros === 90) { if (lentos > 45) { rebajado = true; tamano(); } lentos = 0; cuadros = 0; }
      coloca(progreso(raiz));
      if (gl) {
        if (t > proximaGota && celdasAgua.length) {
          const i = celdasAgua[Math.floor(Math.random() * celdasAgua.length)];
          gota((i % GW) / GW, Math.floor(i / GW) / GH, .5, 2);
          proximaGota = t + 1.6 + Math.random() * 1.8;
        }
        paso();
        pintaAgua(t);
      }
      pintaFrio(t);
    });
  }
  html.classList.toggle('pc-montada', true);

  return function desmontar() {
    r.liberar();
    if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); gl = null; }
    raiz.remove();
    html.classList.remove('pc-montada');
  };
}
