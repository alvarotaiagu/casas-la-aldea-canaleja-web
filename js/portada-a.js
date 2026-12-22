/* ------------------------------------------------------------------
   Casas La Aldea · portada A «Amapolas»
   Portada del boceto (ref/bocetos/a.html, js/a.js, css/a.css), en módulo.

   Un prado de amapolas (las del sello) dibujado en canvas, que se mece con
   el viento. Al bajar, la cámara sube: el prado cae, se sueltan pétalos y
   aparece Canaleja desde el aire.
   Respecto al boceto, las amapolas tienen más oficio: hojas recortadas en la
   base de cada mata, como las del grabado del sello; matas de varias plantas
   con alturas distintas; flores de perfil (la copa) y de frente (cuatro
   pétalos alrededor del centro negro con su corona de estambres).
   Gesto propio (§5 bis): el dedo o el ratón dejan rachas de viento por donde
   pasan (sin frenar el scroll vertical: touch-action pan-y).
   Ninguna flor pisa el texto: en su columna paran justo debajo (se mide en la
   página; raiz.rojoEnTexto() lo cuenta en píxeles para verificar.mjs).

   Exporta HTML y montar(seccion) → desmontar(). Con movimiento reducido, el
   prado quieto en una sola pantalla. Calidad automática y tope de DPR 1,5.
   ------------------------------------------------------------------ */
import { vista, quieto as esQuieto, suave, lineal, mezcla, progreso, recursos, tonoCabecera, ponerHTML } from './portada-comun.js';

export const HTML = `<!-- PORTADA A -->
<div class="pa">
  <div class="pa-escena">
    <div class="pa-cielo" aria-hidden="true"></div>
    <div class="pa-aire">
      <img src="img/aldea-aire-2048.webp" srcset="img/aldea-aire-1280.webp 1280w, img/aldea-aire-2048.webp 2048w" sizes="140vw" alt="Canaleja desde el aire: el pueblo blanco entre campos de cereal, con la sierra de Alcaraz detrás" width="2048" height="922" loading="lazy" decoding="async">
    </div>
    <canvas class="pa-prado" aria-hidden="true"></canvas>
    <div class="pa-texto-1">
      <h1 id="titulo-portada">Casas La Aldea</h1>
      <p>Cinco casas de piedra con piscina climatizada, entre amapolas y olivos de Canaleja, a 5&nbsp;km de Alcaraz.</p>
      <a class="boton" href="#casas">Ver las casas</a>
    </div>
    <p class="pista pa-pista" aria-hidden="true">Pasa el dedo por las amapolas</p>
    <div class="pa-texto-2" aria-hidden="true">
      <p class="pa-grande">Esto es Canaleja.</p>
      <p>Una aldea de Alcaraz entre campos de cereal y la sierra. Las cinco casas están en la calle El Rollo, con jardín y piscina para todas.</p>
    </div>
  </div>
</div>
<!-- /PORTADA A -->`;

const ROJOS = ['#C2301F', '#D23A22', '#B3271A', '#DA4A2A', '#A8241A'];
const COLS = 48;

export function montar(seccion) {
  const r = recursos('a');
  const quieto = esQuieto();
  const raiz = ponerHTML(seccion, HTML, 'pa');
  const $ = s => raiz.querySelector(s);
  const escena = $('.pa-escena'), lienzo = $('.pa-prado'), aire = $('.pa-aire'), aireImg = aire.querySelector('img');
  const t1 = $('.pa-texto-1'), t2 = $('.pa-texto-2'), pista = $('.pa-pista');
  const ctx = lienzo.getContext('2d');
  raiz.classList.toggle('pa-quieta', quieto);
  let tono = null;
  const pideTono = t => { if (t !== tono) { tono = t; tonoCabecera(t); } };
  pideTono('oscura');

  // azar con semilla: el mismo prado en cada visita y en cada captura
  let semilla = 20090;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;

  let W = 0, H = 0, dpr = 1, u = 1, plantas = [], hojas = [], hierbas = [], petalos = [], sueloArriba = 0, texto = null;
  const racha = new Float32Array(COLS);
  let lento = 0, cuadros = 0, ultimo = 0, rebajado = false;

  function monta() {
    W = vista.ancho; H = vista.alto;
    dpr = Math.min(devicePixelRatio || 1, rebajado ? 1 : 1.5);
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    u = Math.min(1.4, Math.max(.72, Math.min(W, H * 1.3) / 900));
    semilla = 20090;
    // ninguna flor sube por encima del texto: en su columna paran justo debajo de él; fuera de ella
    // (a la derecha, en pantallas anchas) suben más y hacen el primer plano de la portada
    const txIzq = t1.offsetLeft - 34, txDer = t1.offsetLeft + t1.offsetWidth + 34;
    const txBajo = t1.offsetTop + t1.offsetHeight + 18;
    texto = { x: t1.offsetLeft, y: t1.offsetTop, w: t1.offsetWidth, h: t1.offsetHeight };
    sueloArriba = Math.max(H * .55, txBajo - 10);
    const enColumna = x => x > txIzq && x < txDer;
    const techoDe = x => (enColumna(x) ? Math.max(H * .56, txBajo) : H * .3);

    plantas = []; hojas = [];
    const factor = rebajado ? .7 : 1;
    // matas: varias plantas juntas, de alturas distintas, con hojas recortadas en la base
    const nMatas = Math.round((10 + W / 70) * factor);
    for (let m = 0; m < nMatas; m++) {
      const z = Math.pow(azar(), 1.35);
      const cx = azar() * (W + 60) - 30;
      const s = mezcla(.5, 1.6, z) * u;
      const techo = techoDe(cx);
      let base = mezcla(H * .64, H * 1.04, z);
      if (enColumna(cx)) base = Math.max(base, techo + (60 + 40 * z) * s);
      // hojas de la mata: de dos a cuatro, abiertas en abanico
      const nh = 2 + Math.floor(azar() * 3);
      for (let k = 0; k < nh; k++) {
        const ang = (k / Math.max(1, nh - 1) - .5) * 1.5 + (azar() - .5) * .3;
        hojas.push({ x: cx + (azar() - .5) * 10 * s, base: base + 4 * s, largo: (34 + azar() * 30) * s, ang, z: z - .001, fase: azar() * 6.28, s });
      }
      const n = 2 + Math.floor(azar() * 4);
      for (let k = 0; k < n; k++) {
        const x = cx + (azar() - .5) * 46 * s;
        const alto = (95 + azar() * 140) * s * (enColumna(x) ? 1 : 1.12);
        const largo = Math.min(alto, base - techoDe(x) - 34 * s);
        if (largo < 30 * s) continue;
        plantas.push(planta(x, base + (azar() - .5) * 6 * s, s, largo, z + k * .0001));
      }
    }
    // y unas sueltas, para que el prado no sean solo islas
    const sueltas = Math.round((14 + W / 40) * factor);
    for (let i = 0; i < sueltas; i++) {
      const z = Math.pow(azar(), 1.5);
      const x = azar() * (W + 40) - 20;
      const s = mezcla(.45, 1.3, z) * u;
      let base = mezcla(H * .62, H * 1.03, z);
      if (enColumna(x)) base = Math.max(base, techoDe(x) + (50 + 30 * z) * s);
      const largo = Math.min((90 + azar() * 110) * s, base - techoDe(x) - 34 * s);
      if (largo < 30 * s) continue;
      plantas.push(planta(x, base, s, largo, z));
    }
    plantas.sort((a, b) => a.z - b.z);
    hojas.sort((a, b) => a.z - b.z);

    hierbas = [];
    const nh = Math.round(W / 4.5);
    for (let i = 0; i < nh; i++) {
      const z = azar();
      const x = azar() * W, largo = mezcla(18, 90, z) * u * (.6 + azar() * .7);
      let base = mezcla(H * .6, H * 1.02, z);
      if (enColumna(x)) base = Math.max(base, txBajo + largo);
      hierbas.push({ x, base, largo, z, fase: azar() * 6.28, tono: azar() });
    }
    hierbas.sort((a, b) => a.z - b.z);
    petalos = [];
    const flores = plantas.filter(p => p.tipo === 'perfil' || p.tipo === 'frente');
    for (let i = 0; i < 34 && flores.length; i++) {
      const p = flores[Math.floor(azar() * flores.length)];
      petalos.push({ x: p.x, y: p.base - p.largo, vx: (azar() - .5) * W * .5, sube: .9 + azar() * .9, gira: (azar() - .5) * 14, tam: (5 + azar() * 7) * u * (.6 + p.z), color: p.color, retraso: azar() * .25 });
    }
  }
  function planta(x, base, s, largo, z) {
    const rr = azar();
    return {
      x, base, s, largo, z,
      tipo: rr < .36 ? 'perfil' : rr < .62 ? 'frente' : rr < .86 ? 'capullo' : 'cabeza',
      fase: azar() * 6.28, cara: azar(), color: ROJOS[Math.floor(azar() * ROJOS.length)],
      giro: (azar() - .5) * .5, curva: (azar() - .5) * .25,
    };
  }

  // viento: una ola lenta, otra rápida y las rachas que deja el dedo
  function viento(x, fase, t) {
    const c = Math.min(COLS - 1, Math.max(0, Math.floor(x / W * COLS)));
    return .05 * Math.sin(t * 1.05 + x * .006 + fase) + .025 * Math.sin(t * 2.4 + x * .013) + racha[c];
  }

  /* la hoja de la amapola: un nervio con lóbulos recortados a los dos lados, más ancha a media altura */
  function hoja(h, t) {
    const v = viento(h.x, h.fase, t) * .35;
    const a = h.ang + v, L = h.largo, n = 5;
    const dx = Math.sin(a), dy = -Math.cos(a), px = -dy, py = dx;
    const punto = (k, w) => [h.x + dx * L * k + px * w, h.base + dy * L * k + py * w];
    const izq = [], der = [];
    for (let i = 0; i < n; i++) {
      const k0 = i / n, k1 = (i + .55) / n;
      const ancho = L * .2 * Math.sin(Math.PI * Math.min(1, (k1 + .08))) * (1 - .35 * k1);
      izq.push(punto(k0 + .04, ancho * .3), punto(k1, ancho));
      der.push(punto(k0 + .04, -ancho * .3), punto(k1 + .06, -ancho * .95));
    }
    ctx.beginPath();
    ctx.moveTo(h.x, h.base);
    for (const [x, y] of izq) ctx.lineTo(x, y);
    const [ax, ay] = punto(1.04, 0); ctx.lineTo(ax, ay);
    for (let i = der.length - 1; i >= 0; i--) ctx.lineTo(der[i][0], der[i][1]);
    ctx.closePath();
    ctx.fillStyle = h.z > .5 ? '#3F4A26' : '#56603A';
    ctx.fill();
    // el nervio, más claro
    ctx.beginPath(); ctx.moveTo(h.x, h.base); ctx.lineTo(ax, ay);
    ctx.strokeStyle = 'rgba(160, 170, 110, .45)'; ctx.lineWidth = Math.max(.6, .9 * h.s); ctx.stroke();
  }

  function petaloCopa(R, ang, sq, color, sombra) {
    ctx.save(); ctx.rotate(ang); ctx.scale(1, sq);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-R * .95, -R * .15, -R * 1.05, -R * 1.25, -R * .15, -R * 1.18);
    ctx.bezierCurveTo(R * .05, -R * 1.32, R * .35, -R * 1.1, R * .3, -R * .9);
    ctx.bezierCurveTo(R * .55, -R * .5, R * .35, -R * .1, 0, 0);
    ctx.fillStyle = color; ctx.fill();
    if (sombra) { ctx.fillStyle = 'rgba(70, 8, 6, .28)'; ctx.fill(); }
    ctx.restore();
  }
  function centroNegro(R, y, sq) {
    // el centro negro con su corona de estambres, como en el grabado del sello
    ctx.fillStyle = '#1E1614';
    ctx.beginPath(); ctx.ellipse(0, y, R * .24, R * .17 * sq + R * .05, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#2B2420';
    for (let k = 0; k < 7; k++) { const a = -2.6 + k * .55; ctx.beginPath(); ctx.arc(Math.cos(a) * R * .34, y + Math.sin(a) * R * .2 * sq, R * .05 + .4, 0, 6.283); ctx.fill(); }
  }
  /* de perfil: la copa del boceto */
  function florPerfil(p, x, y, ang) {
    const R = 15 * p.s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang * 1.2 + p.giro);
    const sq = .5 + p.cara * .45;
    const grad = ctx.createRadialGradient(0, -R * .2, R * .1, 0, -R * .4, R * 1.3);
    grad.addColorStop(0, '#5E0E09'); grad.addColorStop(.35, p.color); grad.addColorStop(1, '#E2573A');
    petaloCopa(R * 1.05, -.95, sq, grad, true);
    petaloCopa(R * 1.05, .95, sq, grad, true);
    petaloCopa(R, -.3, sq, grad, false);
    petaloCopa(R, .35, sq, grad, false);
    centroNegro(R, -R * .42 * sq, sq);
    ctx.restore();
  }
  /* de frente: cuatro pétalos redondos que se montan, arrugados en el borde, y el centro con su corona */
  function florFrente(p, x, y, ang) {
    const R = 14 * p.s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang * .8 + p.giro);
    ctx.scale(1, .72 + .26 * p.cara);   // un poco ladeada: se ve desde arriba y algo de lado
    const grad = ctx.createRadialGradient(0, 0, R * .15, 0, 0, R * 1.25);
    grad.addColorStop(0, '#4A0A07'); grad.addColorStop(.28, p.color); grad.addColorStop(1, '#E05A3C');
    for (let k = 0; k < 4; k++) {
      const a = p.giro * 2 + k * Math.PI / 2 + (k % 2 ? .12 : -.08);
      ctx.save(); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(R * .55, -R * .2, R * 1.15, -R * .5, R * 1.02, R * .12);
      ctx.bezierCurveTo(R * .98, R * .62, R * .4, R * .7, 0, 0);
      ctx.fillStyle = grad; ctx.fill();
      if (k % 2) { ctx.fillStyle = 'rgba(70, 8, 6, .18)'; ctx.fill(); }
      ctx.restore();
    }
    // la mancha oscura de la base de los pétalos y el centro
    ctx.fillStyle = 'rgba(30, 8, 6, .55)';
    ctx.beginPath(); ctx.arc(0, 0, R * .3, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#3B4A2A';
    ctx.beginPath(); ctx.arc(0, 0, R * .17, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1E1614';
    for (let k = 0; k < 10; k++) { const a = k * .628; ctx.beginPath(); ctx.arc(Math.cos(a) * R * .27, Math.sin(a) * R * .27, R * .045 + .35, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  function capullo(p, x, y, ang) {
    // el capullo cuelga del tallo, que se dobla como un cayado
    const R = 9 * p.s;
    const hx = x + Math.sin(ang + 1.9) * R * 1.6, hy = y + R * .9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.sin(ang + 1.2) * R * 2, y - R * .9, hx, hy);
    ctx.stroke();
    ctx.save(); ctx.translate(hx, hy + R * .7); ctx.rotate(ang * .6);
    ctx.fillStyle = '#56603A'; ctx.beginPath(); ctx.ellipse(0, 0, R * .62, R, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(194, 48, 31, .85)'; ctx.beginPath(); ctx.ellipse(R * .12, R * .45, R * .22, R * .42, .2, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function cabeza(p, x, y, ang) {
    const R = 6 * p.s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#6E7247'; ctx.beginPath(); ctx.ellipse(0, -R * .7, R * .62, R * .85, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#3B3F26'; ctx.fillRect(-R * .7, -R * 1.62, R * 1.4, R * .28);
    ctx.restore();
  }

  function pinta(t, q) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // el campo: del ocre del horizonte al olivo de la tierra
    const suelo = ctx.createLinearGradient(0, sueloArriba, 0, H);
    suelo.addColorStop(0, 'rgba(217, 190, 151, 0)'); suelo.addColorStop(.18, '#C9B07F');
    suelo.addColorStop(.55, '#8F8A56'); suelo.addColorStop(1, '#4F5630');
    ctx.fillStyle = suelo; ctx.fillRect(0, sueloArriba, W, H - sueloArriba);

    // hierba y espigas, en dos tandas de color para no cambiar de estilo en cada brizna
    for (const tanda of [0, 1]) {
      ctx.beginPath();
      for (const h of hierbas) {
        if ((h.tono > .55) !== !!tanda) continue;
        const v = viento(h.x, h.fase, t) * 1.4;
        ctx.moveTo(h.x, h.base);
        ctx.quadraticCurveTo(h.x + v * h.largo * .4, h.base - h.largo * .6, h.x + v * h.largo, h.base - h.largo);
      }
      ctx.strokeStyle = tanda ? 'rgba(160, 140, 80, .8)' : 'rgba(92, 104, 56, .75)';
      ctx.lineWidth = 1.1 * u; ctx.stroke();
    }

    // de atrás adelante: hojas y plantas mezcladas por profundidad
    ctx.lineCap = 'round';
    let ih = 0;
    for (const p of plantas) {
      while (ih < hojas.length && hojas[ih].z <= p.z) hoja(hojas[ih++], t);
      const v = viento(p.x, p.fase, t) * (1.1 - p.z * .35) + p.curva * .2;
      const tipX = p.x + Math.sin(v) * p.largo, tipY = p.base - Math.cos(v) * p.largo;
      ctx.strokeStyle = p.z > .5 ? '#3E4A27' : '#56603A';
      ctx.lineWidth = Math.max(.8, 1.5 * p.s);
      ctx.beginPath(); ctx.moveTo(p.x, p.base);
      ctx.quadraticCurveTo(p.x + Math.sin(v * .45 + p.curva) * p.largo * .5, p.base - p.largo * .55, tipX, tipY);
      ctx.stroke();
      if (p.tipo === 'perfil') florPerfil(p, tipX, tipY, v);
      else if (p.tipo === 'frente') florFrente(p, tipX, tipY, v);
      else if (p.tipo === 'capullo') capullo(p, tipX, tipY, v);
      else cabeza(p, tipX, tipY, v);
    }
    while (ih < hojas.length) hoja(hojas[ih++], t);

    // al subir la cámara se sueltan pétalos y vuelan hacia arriba (atados al scroll: van y vuelven)
    if (q > .06 && q < .85) {
      for (const pe of petalos) {
        const k = Math.max(0, (q - .06 - pe.retraso * .3) / .55);
        if (k <= 0) continue;
        const x = pe.x + pe.vx * k + Math.sin(t * 1.3 + pe.gira) * 12 * u;
        const y = pe.y - H * pe.sube * k;
        ctx.save(); ctx.translate(x, y); ctx.rotate(pe.gira * k + t * .4); ctx.scale(1, .55 + .45 * Math.sin(t * 2 + pe.gira));
        ctx.fillStyle = pe.color; ctx.globalAlpha = Math.min(1, 1.6 - k);
        ctx.beginPath(); ctx.ellipse(0, 0, pe.tam, pe.tam * .7, 0, 0, 6.283); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  let ultimaQ = -1;
  function coloca(q) {
    if (Math.abs(q - ultimaQ) < 1e-4) return;
    ultimaQ = q;
    const caida = suave(.08, .62, q);
    lienzo.style.transform = `translate3d(0, ${(caida * H * .85).toFixed(1)}px, 0) scale(${(1 + caida * .35).toFixed(3)})`;
    const sube = suave(.12, .6, q);
    aire.style.clipPath = `inset(${((1 - sube) * 100).toFixed(2)}% 0 0 0)`;
    aireImg.style.transform = `scale(${(1.3 - .3 * sube).toFixed(3)})`;
    const fuera = lineal(.03, .22, q);
    t1.style.opacity = (1 - fuera).toFixed(3);
    t1.style.transform = `translate3d(0, ${(-fuera * 70).toFixed(1)}px, 0)`;
    t1.style.visibility = fuera > .99 ? 'hidden' : '';
    const dentro = suave(.62, .8, q);
    t2.style.opacity = dentro.toFixed(3);
    t2.style.transform = `translate3d(0, ${((1 - dentro) * 30).toFixed(1)}px, 0)`;
    t2.style.visibility = dentro < .01 ? 'hidden' : '';
    t2.setAttribute('aria-hidden', dentro > .5 ? 'false' : 'true');
    pideTono(sube > .97 ? 'clara' : 'oscura');
    if (q > .03) pista.classList.add('fuera');
  }

  // el dedo (o el ratón) deja rachas de viento por donde pasa; no frena el scroll vertical
  let px = null;
  r.on(lienzo, 'pointermove', e => {
    if (px !== null) {
      const dx = e.clientX - px;
      const c = Math.floor(e.clientX / W * COLS);
      for (let k = -4; k <= 4; k++) {
        const i = c + k; if (i < 0 || i >= COLS) continue;
        racha[i] = Math.max(-.7, Math.min(.7, racha[i] + dx * .0045 * (1 - Math.abs(k) / 5)));
      }
      if (Math.abs(dx) > 2) pista.classList.add('fuera');
    }
    px = e.clientX;
  });
  r.on(lienzo, 'pointerleave', () => { px = null; });
  r.on(lienzo, 'pointerdown', e => { px = e.clientX; });
  function amaina() {
    for (let i = 0; i < COLS; i++) racha[i] *= .94;
    for (let i = 1; i < COLS - 1; i++) racha[i] = racha[i] * .8 + (racha[i - 1] + racha[i + 1]) * .1;
  }

  /** píxeles rojos de amapola dentro del rectángulo del texto (para verificar.mjs: tiene que dar 0) */
  raiz.rojoEnTexto = () => {
    if (!texto) return -1;
    const x = Math.max(0, Math.floor(texto.x * dpr)), y = Math.max(0, Math.floor(texto.y * dpr));
    const w = Math.min(lienzo.width - x, Math.ceil(texto.w * dpr)), h = Math.min(lienzo.height - y, Math.ceil(texto.h * dpr));
    if (w <= 0 || h <= 0) return -1;
    const d = ctx.getImageData(x, y, w, h).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] > 150 && d[i + 1] < 95 && d[i + 2] < 85) n++;
    return n;
  };

  const rehaz = () => { monta(); ultimaQ = -1; if (quieto) pinta(0, 0); };
  monta();
  r.alCambiar(rehaz);
  // con la letra buena el texto cambia de alto: se vuelve a plantar el prado
  document.fonts.ready.then(() => { if (r.vivo) rehaz(); });

  if (quieto) {
    pinta(0, 0);
  } else {
    coloca(0);
    r.continuo(escena, ms => {
      const t = ms / 1000;
      // calidad automática: si 90 cuadros seguidos van lentos, menos plantas y DPR 1
      if (ultimo) { if (ms - ultimo > 24) lento++; cuadros++; }
      ultimo = ms;
      if (!rebajado && cuadros === 90) { if (lento > 45) { rebajado = true; monta(); } lento = 0; cuadros = 0; }
      const q = progreso(raiz);
      amaina();
      pinta(t, q);
      coloca(q);
    });
  }
  raiz.dataset.lista = 'a';

  return function desmontar() {
    r.liberar();
    delete raiz.rojoEnTexto;
    raiz.remove();
  };
}
