/* ------------------------------------------------------------------
   «Canaleja en su sierra» · plan B 2D (agente Sierra). Sin WebGL, con
   ahorro de datos o con ?sin-3d; y de póster mientras llega el 3D.

   Es el horizonte REAL desde el jardín de la piscina (data/sierra-
   horizonte.json, del MDT05 y el MDT25 con la curvatura), en tres capas de
   distancia (el cerro y el llano de la aldea, los cerros del valle y la
   sierra), con el cielo, el sol y la luna de la misma hora y los mismos
   colores que el 3D (luz.js), y los montes con nombre que se ven desde
   las casas. La altura va ×2 para que la sierra, a 15–25 km, se lea (lo
   dice el pie). Empieza mirando a la Almenara y se arrastra a los lados
   para dar la vuelta entera.
   ------------------------------------------------------------------ */
import { luz } from './luz.js';
import { sol, luna, instante } from './sol.js';
import { fmtCota, horizonteEn } from './datos.js';

export const EXAGERA = 2;
const mezcla = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(',')},${a})`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// el color de cada capa a pleno día: el cerro y el llano de la aldea (olivar y rastrojo), los cerros rojizos del
// valle y la sierra, azulada por la distancia
const CAPAS = [hex('#6E6A45'), hex('#8C6E58'), hex('#71808F')];

export function crearPlanB({ lienzo, horizonte: Hz, dia, minuto, on = {} }) {
  const c = document.createElement('canvas');
  c.className = 'si-planb';
  c.setAttribute('role', 'img');
  c.tabIndex = 0;
  lienzo.prepend(c);
  const x = c.getContext('2d');
  const N = Hz.capas[0].length, paso = Hz.paso, cam = Hz.camara;
  const fuente = getComputedStyle(lienzo).getPropertyValue('--f-texto').trim() || 'system-ui, sans-serif';
  let rumbo = cam.rumbo, horaMin = minuto, raf = 0, W = 0, H = 0, dpr = 1, vivo = true;
  const est = []; let sem = 11;
  const r = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) est.push([r() * 360, 3 + Math.pow(r(), .7) * 70, .6 + r() * 1.2, r()]);

  const capa = (k, az) => {
    const f = (((az % 360) + 360) % 360) / paso, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    return Hz.capas[k][i] * (1 - t) + Hz.capas[k][j] * t;
  };
  const elevEn = az => horizonteEn(Hz, az);

  function medir() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = w; H = h; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    pintar();
  }

  function pintar() {
    raf = 0;
    if (!W || !vivo) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    // escala: el campo de la cámara a lo ancho (más estrecho en el móvil: se recortan los lados)
    const hfov = W / H < 1.1 ? cam.hfov * .62 : cam.hfov;
    const K = W / hfov;
    const xAz = az => W / 2 + ((((az - rumbo) % 360) + 540) % 360 - 180) * K;
    // el horizonte, al 62 % del alto; la altura de los montes ×EXAGERA (el cielo y los astros, sin exagerar)
    const y0 = H * .62;
    const yEl = el => y0 - el * K * EXAGERA, yCielo = el => y0 - el * K;
    const t = instante(dia, horaMin), so = sol(t), lu = luna(t), L = luz(so.alt);
    const exp = L.exp / .8;
    const g = x.createLinearGradient(0, yCielo(40), 0, y0);
    g.addColorStop(0, rgb(L.cen)); g.addColorStop(1, rgb(L.hor));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (L.noche > .05) {
      x.fillStyle = '#e8eeff';
      for (const [az, el, rr, b] of est) {
        const px = xAz(az), py = yCielo(el);
        if (px < -4 || px > W + 4 || py < -4 || py > y0) continue;
        x.globalAlpha = L.noche * (.35 + .65 * b); x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
      }
      x.globalAlpha = 1;
    }
    // el sol (con su halo) y la luna, si asoman por encima de la sierra
    if (so.alt > -6) {
      const sx = xAz(so.az), sy = yCielo(so.alt);
      const hb = x.createRadialGradient(sx, sy, 0, sx, sy, K * 18);
      hb.addColorStop(0, rgb(L.brillo, .55)); hb.addColorStop(1, rgb(L.brillo, 0));
      x.fillStyle = hb; x.fillRect(0, 0, W, H);
      if (so.alt > elevEn(so.az) - .3) { x.fillStyle = '#FFF4DC'; x.beginPath(); x.arc(sx, sy, Math.max(5, K * .5), 0, 7); x.fill(); }
    }
    if (lu.alt > -1 && L.noche > .05 && lu.alt > elevEn(lu.az) - .3) {
      const mx = xAz(lu.az), my = yCielo(lu.alt), rr = Math.max(6, K * .55);
      x.fillStyle = 'rgba(70,78,98,.6)'; x.beginPath(); x.arc(mx, my, rr, 0, 7); x.fill();
      const creciente = lu.fase < .5, k = Math.cos(lu.fase * 2 * Math.PI);
      x.fillStyle = '#EEF0EA'; x.beginPath();
      x.arc(mx, my, rr, -Math.PI / 2, Math.PI / 2, !creciente);
      x.ellipse(mx, my, Math.abs(k) * rr, rr, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === creciente);
      x.fill();
    }
    // las tres capas, de la lejana a la cercana: la neblina del cielo de esa hora sobre el color de pleno día
    const niebla = L.hor, luzT = Math.min(1, .22 + .78 * Math.max(0, (so.alt + 4) / 20)) * exp;
    const az0 = rumbo - (W / 2) / K - 1, az1 = rumbo + (W / 2) / K + 1, dAz = Math.max(paso, 1.5 / K);
    for (let k = 2; k >= 0; k--) {
      const base = CAPAS[k].map(v => v * luzT), col = mezcla(base, niebla, [.42, .24, .06][k] * (1 - .6 * L.noche));
      x.fillStyle = rgb(col);
      x.beginPath(); x.moveTo(-2, H + 2);
      for (let az = az0; az <= az1; az += dAz) x.lineTo(xAz(az), Math.min(H + 2, yEl(capa(k, az))));
      x.lineTo(W + 2, H + 2); x.closePath(); x.fill();
    }
    // los montes con nombre que se ven desde las casas: un trazo y el nombre con su cota
    const usados = [];
    x.textAlign = 'center';
    const orden = Hz.rotulos.filter(p => p.desdeAldea && p.ele).sort((a, b) => (a.prioridad || 2) - (b.prioridad || 2) || b.ele - a.ele);
    for (const p of orden) {
      const px = xAz(p.rumbo), py = yEl(p.elev);
      if (px < 16 || px > W - 16) continue;
      x.font = `600 13px ${fuente}`;
      const txt = p.nombre, sub = fmtCota(p.ele);
      const tw = x.measureText(txt).width; x.font = `400 12px ${fuente}`;
      const w = Math.max(tw, x.measureText(sub).width) + 16, h = 36;
      // escalonados: si no caben, el rótulo sube un piso (hasta tres) antes de rendirse
      let yb = null;
      for (let piso = 0; piso < 3 && yb == null; piso++) {
        const yy = py - 20 - h - piso * (h + 8), cx0 = Math.min(Math.max(px, 8 + w / 2), W - 8 - w / 2);
        if (yy < 6) break;
        if (!usados.some(u => cx0 - w / 2 < u[2] && cx0 + w / 2 > u[0] && yy < u[3] && yy + h > u[1])) { yb = yy; usados.push([cx0 - w / 2, yy, cx0 + w / 2, yy + h]); }
      }
      if (yb == null) continue;
      const cx = Math.min(Math.max(px, 8 + w / 2), W - 8 - w / 2);
      x.strokeStyle = 'rgba(244,241,234,.75)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py - 3); x.lineTo(px, yb + h); x.stroke();
      x.fillStyle = 'rgba(17,23,21,.82)'; x.beginPath(); x.roundRect ? x.roundRect(cx - w / 2, yb, w, h, 2) : x.rect(cx - w / 2, yb, w, h); x.fill();
      x.fillStyle = '#F4F1EA'; x.font = `600 13px ${fuente}`; x.fillText(txt, cx, yb + 15);
      x.fillStyle = '#C9CEC9'; x.font = `400 12px ${fuente}`; x.fillText(sub, cx, yb + 30);
    }
    on.cambio && on.cambio({ rumbo });
  }
  const pedir1 = () => { if (!raf && vivo) raf = requestAnimationFrame(pintar); };

  // arrastrar a los lados (touch-action: pan-y en el CSS)
  let arr = false, px0 = 0, id = null;
  c.addEventListener('pointerdown', e => { if (e.button !== 0) return; arr = true; id = e.pointerId; px0 = e.clientX; c.setPointerCapture(id); });
  c.addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== id) return;
    const hfov = W / H < 1.1 ? cam.hfov * .62 : cam.hfov, K = W / hfov;
    rumbo = (rumbo - (e.clientX - px0) / K + 360) % 360; px0 = e.clientX;
    on.gesto && on.gesto(); pedir1();
  });
  const soltar = () => { arr = false; };
  c.addEventListener('pointerup', soltar); c.addEventListener('pointercancel', soltar); c.addEventListener('lostpointercapture', soltar);
  c.addEventListener('keydown', e => {
    const k = { ArrowLeft: -6, ArrowRight: 6 }[e.key];
    if (k == null) return;
    e.preventDefault(); rumbo = (rumbo + k + 360) % 360; on.gesto && on.gesto(); pedir1();
  });
  const ro = new ResizeObserver(medir); ro.observe(lienzo);
  medir();

  return {
    canvas: c,
    hora(m) { horaMin = m; pedir1(); },
    volverAlInicio() { rumbo = cam.rumbo; pedir1(); },
    rumbo: () => rumbo,
    desmontar() { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); c.remove(); },
  };
}
