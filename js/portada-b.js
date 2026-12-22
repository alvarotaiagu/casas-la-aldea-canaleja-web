/* ------------------------------------------------------------------
   Casas La Aldea · portada B «La luz de ahora»
   Portada del boceto (ref/bocetos/b.html, js/b.js, css/b.css), en módulo.

   Canaleja desde el aire con la luz real del momento: el <head> calcula la
   altura del sol en Canaleja y elige una de las tres fotos (día, atardecer
   o noche con estrellas y farolas) antes de pintar (window.FOTO_LUZ y la
   clase luz-dia|luz-tarde|luz-noche en <html>). ?luz=dia|tarde|noche la fuerza.
   Gesto propio (§5 bis): la lámina se arrastra de lado con el dedo, con
   inercia (el scroll vertical sigue siendo del navegador: touch-action pan-y).
   Al bajar, la vista se acerca a la aldea y desde la chincheta se abre una
   lente con la piscina; la foto de la lente siempre cubre la pantalla, así
   que nunca queda hueco (también en el móvil).

   Exporta HTML y montar(seccion) → desmontar(). Con movimiento reducido, la
   foto quieta en una sola pantalla.
   ------------------------------------------------------------------ */
import { vista, quieto as esQuieto, suave, lineal, mezcla, progreso, tiempo, sol, recursos, tonoCabecera, ponerHTML } from './portada-comun.js';

export const HTML = `<!-- PORTADA B -->
<div class="pb">
  <div class="pb-escena">
    <div class="pb-panorama">
      <div class="pb-lamina">
        <img class="pb-foto" sizes="180vw" alt="Canaleja desde el aire: casas blancas entre campos verdes y rojizos, con la sierra de Alcaraz al fondo" width="2048" height="922" draggable="false" fetchpriority="high">
        <script>(function (i) { var s = window.FOTO_LUZ || 'img/aldea-aire-2-1280.webp 1280w, img/aldea-aire-2-2048.webp 2048w'; i.srcset = s; i.src = s.split(' ')[0]; })(document.currentScript.previousElementSibling);</script>
        <canvas class="pb-estrellas" aria-hidden="true"></canvas>
        <span class="pb-chincheta" aria-hidden="true"><i></i></span>
      </div>
    </div>
    <div class="pb-lente" aria-hidden="true">
      <img src="img/piscina-aerea-1280.webp" srcset="img/piscina-aerea-1280.webp 1280w, img/piscina-aerea-2048.webp 2048w" sizes="100vw" alt="" width="1280" height="622" loading="lazy" decoding="async">
    </div>
    <div class="pb-texto-1">
      <p class="ahora pb-ahora"><span class="disco" aria-hidden="true"></span><span class="pb-ahora-texto">Canaleja, ahora</span></p>
      <h1 id="titulo-portada">Casas La Aldea</h1>
      <p class="pb-sub">Cinco casas de piedra con piscina en Canaleja, a 5&nbsp;km de Alcaraz. La foto tiene la luz que hace allí ahora mismo.</p>
      <a class="boton claro" href="#casas">Ver las casas</a>
    </div>
    <div class="pb-texto-2" aria-hidden="true">
      <p class="pb-grande">Y en una de esas calles, la piscina.</p>
      <p>Cubierta y climatizada de octubre a junio; al aire libre en verano. Con jardín, barbacoas y parque infantil.</p>
    </div>
    <p class="pista pb-pista" aria-hidden="true">Arrastra la foto a los lados</p>
  </div>
</div>
<!-- /PORTADA B -->`;

const CX = .46, CY = .64;          // la aldea en la foto (medido sobre la rejilla del boceto)
const PISCINA = [.22, .8];         // la piscina en la foto aérea del jardín

function momentoAhora() {
  const h = document.documentElement;
  for (const m of ['noche', 'tarde', 'dia']) if (h.classList.contains('luz-' + m)) return m;
  const forzado = new URLSearchParams(location.search).get('luz');
  if (['dia', 'tarde', 'noche'].includes(forzado)) return forzado;
  const a = sol();
  return a < -4 ? 'noche' : a < 8 ? 'tarde' : 'dia';
}

export function montar(seccion) {
  const r = recursos('b');
  const quieto = esQuieto();
  const raiz = ponerHTML(seccion, HTML, 'pb');
  const $ = s => raiz.querySelector(s);
  const escena = $('.pb-escena'), panorama = $('.pb-panorama'), lamina = $('.pb-lamina'), foto = $('.pb-foto');
  const lente = $('.pb-lente'), lenteImg = lente.querySelector('img'), lienzo = $('.pb-estrellas');
  const t1 = $('.pb-texto-1'), t2 = $('.pb-texto-2'), pista = $('.pb-pista'), texto = $('.pb-ahora-texto');
  raiz.classList.toggle('pb-quieta', quieto);
  tonoCabecera('clara');

  const momento = momentoAhora();
  raiz.classList.add('pb-' + momento);
  const sufijo = momento === 'dia' ? '' : '-' + momento;
  // la foto con la luz de ahora (el <head> ya la eligió en window.FOTO_LUZ; si no, aquí)
  if (!foto.getAttribute('src')) {
    const s = window.FOTO_LUZ || `img/aldea-aire-2${sufijo}-1280.webp 1280w, img/aldea-aire-2${sufijo}-2048.webp 2048w`;
    foto.srcset = s; foto.src = s.split(' ')[0];
  }

  // el dato de ahora: la luz (siempre, es cálculo) y la temperatura (si Open-Meteo contesta)
  const forzada = new URLSearchParams(location.search).has('luz');
  const nombre = { dia: 'de día', noche: 'de noche', tarde: new Date().getHours() < 12 ? 'amaneciendo' : 'atardeciendo' }[momento];
  texto.textContent = forzada ? `Canaleja ${{ dia: 'de día', noche: 'de noche', tarde: 'al atardecer' }[momento]}` : `Ahora en Canaleja: ${nombre}`;
  if (!forzada) tiempo().then(t => { if (r.vivo && t && t.real) texto.textContent += `, ${t.temp} °C`; });

  /* ---------- medidas ---------- */
  let W, H, lw, x = 0, v = 0;
  const limita = n => Math.min(0, Math.max(W - lw, n));
  function mide() {
    W = vista.ancho; H = vista.alto;
    lw = lamina.offsetWidth;
    x = limita(W * .5 - lw * CX);
    pintaCielo();
  }

  /* ---------- estrellas y farolas: solo de noche, una vez (se escalan con la lámina) ---------- */
  function pintaCielo() {
    if (momento !== 'noche') { lienzo.hidden = true; return; }
    const w = lamina.offsetWidth, h = lamina.offsetHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr);
    const c = lienzo.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let s = 2009; const az = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 260; i++) {
      const y = Math.pow(az(), 1.6) * h * .1, rr = az() < .08 ? 1.3 : .55 + az() * .5;
      c.fillStyle = `rgba(230, 236, 255, ${(.35 + az() * .6) * (1 - y / (h * .1))})`;
      c.beginPath(); c.arc(az() * w, y, rr, 0, 6.283); c.fill();
    }
    // farolas: puntos cálidos dentro del caserío (polígono medido sobre la foto)
    const caserio = [[.2, .7], [.3, .52], [.55, .5], [.78, .53], [.78, .68], [.6, .72], [.33, .75]];
    const dentro = (px, py) => {
      let d = false;
      for (let i = 0, j = caserio.length - 1; i < caserio.length; j = i++) {
        const [xi, yi] = caserio[i], [xj, yj] = caserio[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) d = !d;
      }
      return d;
    };
    let puestas = 0;
    while (puestas < 34) {
      const px = .2 + az() * .58, py = .5 + az() * .25;
      if (!dentro(px, py)) continue;
      puestas++;
      const gx = px * w, gy = py * h, R = (6 + az() * 10) * (h / 900);
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, R);
      g.addColorStop(0, 'rgba(255, 214, 150, .95)'); g.addColorStop(.25, 'rgba(255, 184, 100, .45)'); g.addColorStop(1, 'rgba(255, 170, 80, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(gx, gy, R, 0, 6.283); c.fill();
    }
  }

  /* ---------- arrastre con inercia (el scroll vertical sigue siendo del navegador) ---------- */
  let agarre = null, ultX = 0, ultT = 0;
  r.on(panorama, 'pointerdown', e => {
    if (progreso(raiz) > .05) return;
    agarre = e.pointerId; ultX = e.clientX; ultT = e.timeStamp; v = 0;
    panorama.classList.add('pb-agarrado');
  });
  r.on(window, 'pointermove', e => {
    if (agarre !== e.pointerId) return;
    const dx = e.clientX - ultX, dt = Math.max(1, e.timeStamp - ultT);
    x = limita(x + dx); v = dx / dt * 16; ultX = e.clientX; ultT = e.timeStamp;
    if (Math.abs(dx) > 1) pista.classList.add('fuera');
    if (quieto) coloca(progreso(raiz), true);
  });
  const suelta = e => { if (agarre === e.pointerId) { agarre = null; panorama.classList.remove('pb-agarrado'); } };
  r.on(window, 'pointerup', suelta); r.on(window, 'pointercancel', suelta);

  let ultima = '';
  function coloca(q, forzar) {
    const clave = q.toFixed(4) + '|' + x.toFixed(1);
    if (!forzar && clave === ultima) return;
    ultima = clave;
    const z = quieto ? 0 : suave(.05, .55, q);
    const centra = quieto ? 0 : suave(.03, .35, q);
    const xc = mezcla(x, limita(W * .5 - lw * CX), centra);
    const esc = 1 + z * 1.05;
    lamina.style.transform = `translate3d(${xc.toFixed(1)}px, 0, 0) scale(${esc.toFixed(3)})`;
    // con transform-origin en la chincheta, su sitio en pantalla no cambia al escalar
    const cx = xc + lw * CX, cy = H * CY;
    const rad = quieto ? 0 : suave(.42, .78, q) * Math.hypot(W, H);
    lente.style.clipPath = `circle(${rad.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    // la piscina de la foto de la lente cae en el centro del círculo, y la foto siempre cubre la pantalla
    const k = Math.max(W / 1280, H / 622) * 1.2, dw = 1280 * k, dh = 622 * k;
    const lx = Math.min(0, Math.max(W - dw, cx - PISCINA[0] * dw)), ly = Math.min(0, Math.max(H - dh, cy - PISCINA[1] * dh));
    lenteImg.style.width = dw.toFixed(0) + 'px'; lenteImg.style.height = dh.toFixed(0) + 'px';
    lenteImg.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
    const fuera = quieto ? 0 : lineal(.03, .2, q);
    t1.style.opacity = (1 - fuera).toFixed(3);
    t1.style.transform = `translate3d(0, ${(-fuera * 60).toFixed(1)}px, 0)`;
    t1.style.visibility = fuera > .99 ? 'hidden' : '';
    const dentro = quieto ? 0 : suave(.72, .88, q);
    t2.style.opacity = dentro.toFixed(3);
    t2.style.transform = `translate3d(0, ${((1 - dentro) * 30).toFixed(1)}px, 0)`;
    t2.style.visibility = dentro < .01 ? 'hidden' : '';
    t2.setAttribute('aria-hidden', dentro > .5 ? 'false' : 'true');
    if (q > .03) pista.classList.add('fuera');
  }
  /** para verificar.mjs: ¿la foto de la lente cubre la pantalla? */
  raiz.lenteCubre = () => {
    const b = lenteImg.getBoundingClientRect();
    return b.left <= 0.5 && b.top <= 0.5 && b.right >= W - 0.5 && b.bottom >= H - 0.5;
  };

  const empieza = () => {
    if (!r.vivo) return;
    mide();
    coloca(progreso(raiz), true);
    raiz.dataset.lista = 'b';
  };
  r.alCambiar(() => { mide(); coloca(progreso(raiz), true); });
  if (foto.complete && foto.naturalWidth) empieza();
  else { r.on(foto, 'load', empieza); r.on(foto, 'error', empieza); r.espera(empieza, 1500); }
  mide(); coloca(0, true);
  if (!quieto) {
    r.continuo(escena, () => {
      if (agarre === null && Math.abs(v) > .05) { x = limita(x + v); v *= .94; }
      coloca(progreso(raiz));
    });
  }

  return function desmontar() {
    r.liberar();
    delete raiz.lenteCubre;
    raiz.remove();
  };
}
