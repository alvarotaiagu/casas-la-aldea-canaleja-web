/* ------------------------------------------------------------------
   «Canaleja en su sierra» · arranque (agente Sierra). Lo único que carga
   la página de esta sección (<script type="module" src="js/sierra/arranque.js">).

   Monta su DOM dentro de <figure id="sierra3d" hidden> (lo pone Web) y,
   al acercarse la sección (900 px antes):
     1. pinta el plan B 2D (el horizonte real dibujado): es el póster;
     2. si se puede, importa Three.js y la escena, y la funde encima.
   Sin WebGL, con ahorro de datos, con ?sin-3d, con html.sin-3d, con
   window.ALDEA.sin3d o con el evento aldea:sin-3d, se queda el plan B.
   Si el 3D falla o pierde el contexto, también.
   El estado queda a la vista en figure[data-estado] (cargando, plan-b, 3d)
   y figure[data-motivo] (por qué hay plan B): lo mira verificar.mjs.
   ------------------------------------------------------------------ */
import { ahora, rotulo, hhmm, horasDe, horasMonte, textoDia } from './sol.js';
import { rumboTexto, fmtCota, fmtKm, horizonteEn } from './datos.js';

const VERSION = '1';
const fig = document.getElementById('sierra3d');
const BASE = new URL('../../', import.meta.url).href;   // la raíz de la web, venga de donde venga
const A0 = (window.ALDEA = window.ALDEA || {});
const q = new URLSearchParams(location.search);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
const ligera = q.has('ligera');
const json = url => fetch(BASE + url + '?v=' + VERSION).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });

function hayWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
function motivoSin3d() {
  if (A0.sin3d || document.documentElement.classList.contains('sin-3d') || q.has('sin-3d')) return 'pedido';
  if (navigator.connection && navigator.connection.saveData) return 'ahorro-de-datos';
  if (!hayWebGL()) return 'sin-webgl';
  return null;
}

if (fig) montar();

function montar() {
  fig.classList.add('si');
  fig.setAttribute('aria-describedby', 'si-desc');
  const tactil = matchMedia('(pointer: coarse)').matches;
  fig.innerHTML = `
    <div class="si-lienzo">
      <div class="si-rotulos" aria-hidden="true"></div>
      <p class="si-pista" aria-hidden="true">${tactil ? 'Desliza a los lados para mirar alrededor' : 'Arrastra para mirar alrededor'}</p>
      <p class="si-viaje" hidden><b class="si-viaje-km"></b><span class="si-viaje-via"></span></p>
    </div>
    <div class="si-barra">
      <div class="si-modos" role="group" aria-label="Punto de vista">
        <button type="button" data-modo="aldea" aria-pressed="true">Desde la aldea</button>
        <button type="button" data-modo="camino" aria-pressed="false">El camino a Alcaraz</button>
        <button type="button" data-modo="arriba" aria-pressed="false">Desde arriba</button>
      </div>
      <div class="si-reloj">
        <label class="si-hora"><span>Hora</span><input type="range" min="0" max="1430" step="10" value="720" aria-valuetext=""></label>
        <button type="button" class="si-ahora" aria-pressed="true">Ahora</button>
      </div>
      <p class="si-estado" aria-live="off"><span class="si-dia"></span> · <b class="si-h"></b> · <span class="si-cielo"></span></p>
    </div>
    <figcaption class="si-pie">
      <span id="si-desc" class="si-desc"></span>
      <span class="si-sol"></span>
      <span class="si-nota-planb" hidden>Dibujo del horizonte real desde la piscina; la altura de los montes va al doble para que se lean.</span>
      <span class="si-creditos">Relieve MDT05/MDT25 y ortofoto PNOA © IGN (CC BY 4.0) · Nombres: Nomenclátor Geográfico (IGN) y © colaboradores de OpenStreetMap · Camino: OSRM</span>
    </figcaption>
    <p class="si-aviso solo-lector" aria-live="polite"></p>`;
  const $ = s => fig.querySelector(s);
  const lienzo = $('.si-lienzo'), rotulosEl = $('.si-rotulos'), pista = $('.si-pista');
  const rango = $('.si-hora input'), bAhora = $('.si-ahora'), aviso = $('.si-aviso');
  const viajeEl = $('.si-viaje'), viajeKm = $('.si-viaje-km'), viajeVia = $('.si-viaje-via');
  const modos = [...fig.querySelectorAll('[data-modo]')];
  const est = { dia: $('.si-dia'), h: $('.si-h'), cielo: $('.si-cielo') };

  const A = ahora();
  let minuto = A.minuto, enVivo = !A.fijo, vista = null, planB = null, escena = null, gestoHecho = false, hz = null, meta = null;
  rango.value = String(Math.round(minuto / 10) * 10);

  const tapa = (az, alt) => (hz ? alt < horizonteEn(hz, az) : false);
  function rotular() {
    const r = rotulo(A.dia, minuto, tapa);
    est.dia.textContent = r.dia; est.h.textContent = r.hora; est.cielo.textContent = r.cielo;
    rango.setAttribute('aria-valuetext', `${r.hora}, ${r.cielo}`);
  }
  function ponerHora(m, vivo) {
    minuto = m; enVivo = vivo;
    bAhora.setAttribute('aria-pressed', String(vivo));
    if (!vivo) rango.value = String(m);
    vista && vista.hora(m);
    rotular();
  }
  rango.addEventListener('input', () => ponerHora(+rango.value, false));
  bAhora.addEventListener('click', () => { const a = ahora(); rango.value = String(Math.round(a.minuto / 10) * 10); ponerHora(a.minuto, !a.fijo); });
  let reloj = 0;
  const tic = () => { if (enVivo && !A.fijo) { const a = ahora(); ponerHora(a.minuto, true); rango.value = String(Math.round(a.minuto / 10) * 10); } };

  function gesto() { if (gestoHecho) return; gestoHecho = true; pista.classList.add('si-fuera'); }
  let tViaje = 0;
  function cambio({ modo, km, carretera, llegado }) {
    clearTimeout(tViaje);
    if (modo !== 'camino') { viajeEl.hidden = true; return; }
    viajeEl.hidden = false;
    if (llegado) {
      viajeKm.textContent = 'Alcaraz';
      viajeVia.textContent = `${fmtKm(meta.camino.km)} por carretera, unos ${meta.camino.minutos} min en coche`;
      aviso.textContent = `Llegada a Alcaraz: ${fmtKm(meta.camino.km)} desde las casas, unos ${meta.camino.minutos} minutos en coche. Al fondo, la Almenara.`;
      tViaje = setTimeout(() => { viajeEl.hidden = true; }, 6000);
    } else {
      viajeKm.textContent = `km ${String((Math.floor(km * 10) / 10).toFixed(1)).replace('.', ',')}`;
      viajeVia.textContent = carretera;
    }
  }
  modos.forEach(b => b.addEventListener('click', () => {
    const m = b.dataset.modo;
    modos.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    fig.dataset.modo = m;
    if (m === 'camino') { pista.classList.add('si-fuera'); aviso.textContent = 'Recorriendo el camino de Canaleja a Alcaraz.'; }
    escena && escena.modo(m);
  }));
  addEventListener('aldea:sin-3d', () => { if (escena) volverAlPlanB('pedido'); else A0.sin3d = true; });

  // el texto para lectores de pantalla (y para quien no ve el lienzo): lo que se ve desde la aldea, en palabras
  function describir() {
    const vis = meta.picos.filter(p => p.desdeAldea && p.prioridad === 1).sort((a, b) => a.rumbo - b.rumbo);
    const lista = vis.map(p => `${p.nombre} (${fmtCota(p.ele)}, a ${fmtKm(p.km)})`);
    const alc = meta.lugares.find(l => l.nombre === 'Alcaraz');
    $('.si-desc').textContent = `Desde Canaleja, la Sierra de Alcaraz cierra el horizonte por el ${rumboTexto(158)} y el sur` +
      (lista.length ? `: de izquierda a derecha, ${lista.join(', ')}` : '') + '. ' +
      (alc ? `Alcaraz queda a ${fmtKm(alc.km)} en línea recta, al ${rumboTexto(137)}, y a ${fmtKm(meta.camino.km)} por carretera. ` : '') +
      'Relieve y foto aérea reales; el sol y la luna, los de la hora elegida.';
  }
  function datoSol() {
    const m = horasMonte(A.dia, az => horizonteEn(hz, az)), llano = horasDe(A.dia);
    if (m.asoma == null || m.esconde == null) { $('.si-sol').textContent = ''; return; }
    const hoy = A.fijo ? `El ${textoDia(A.dia)}` : 'Hoy';
    $('.si-sol').textContent = `${hoy}, en la piscina, el sol asoma por encima de los cerros a las ${hhmm(m.asoma)} y se esconde a las ${hhmm(m.esconde)} ` +
      `(con el horizonte llano serían las ${hhmm(llano.sale)} y las ${hhmm(llano.pone)}).`;
  }

  /* ---------- carga al acercarse ---------- */
  let empezado = false;
  const io = new IntersectionObserver(es => {
    const e = es[es.length - 1];
    if (e.isIntersecting && !empezado) { empezado = true; empezar(); }
    clearInterval(reloj); reloj = 0;
    if (e.isIntersecting) reloj = setInterval(tic, 60000);
  }, { rootMargin: '900px 0px' });
  io.observe(fig);
  fig.hidden = false;
  rotular();

  async function empezar() {
    fig.dataset.estado = 'cargando';
    try {
      [meta, hz] = await Promise.all([json('data/sierra.json'), json('data/sierra-horizonte.json')]);
    } catch (err) {
      console.warn('Sierra: sin datos; la figura se esconde.', err);
      fig.hidden = true; fig.dataset.estado = 'sin-datos'; return;
    }
    describir(); datoSol(); rotular();
    const motivo = motivoSin3d();
    const { crearPlanB } = await import('./planb.js?v=' + VERSION);
    planB = crearPlanB({ lienzo, horizonte: hz, dia: A.dia, minuto, on: { gesto } });
    vista = planB;
    planB.canvas.setAttribute('aria-label', 'El horizonte desde la piscina, dibujado. ' + $('.si-desc').textContent);
    if (motivo) { ponerPlanB(motivo); return; }

    fig.dataset.estado = 'cargando-3d';
    try {
      const { crearEscena } = await import('./escena.js?v=' + VERSION);
      if (A0.sin3d) { ponerPlanB('pedido'); return; }
      escena = await crearEscena({
        lienzo, rotulosEl, meta, base: BASE + 'img/sierra/', version: VERSION, movil, ligera, reducido, dia: A.dia, minuto,
        on: { gesto, cambio, perdido: () => volverAlPlanB('contexto-perdido') },
      });
      escena.canvas.setAttribute('aria-label', 'Canaleja y la Sierra de Alcaraz en 3D. ' + $('.si-desc').textContent);
      vista = escena;
      fig.dataset.estado = '3d'; fig.dataset.modo = 'aldea';
      $('.si-nota-planb').hidden = true;
      // el plan B se va cuando el 3D ya está pintado (fundido en CSS con [data-estado="3d"])
      setTimeout(() => { if (vista === escena && planB) { planB.desmontar(); planB = null; } }, reducido ? 0 : 1000);
    } catch (err) {
      console.warn('Sierra: el 3D no ha podido cargar; se queda el plan B.', err);
      volverAlPlanB('error');
    }
  }
  function ponerPlanB(m) {
    fig.dataset.estado = 'plan-b'; fig.dataset.motivo = m;
    $('.si-nota-planb').hidden = false; viajeEl.hidden = true;
  }
  function volverAlPlanB(m) {
    if (escena) { try { escena.desmontar(); } catch (e) { /* ya estaba */ } escena = null; }
    lienzo.querySelector('.si-canvas')?.remove();
    ponerPlanB(m);
    if (!planB && hz) import('./planb.js?v=' + VERSION).then(({ crearPlanB }) => {
      planB = crearPlanB({ lienzo, horizonte: hz, dia: A.dia, minuto, on: { gesto } });
      vista = planB; rotular();
    });
    else vista = planB;
  }
  // para la prueba (verificar.mjs de Web) y para depurar: el estado a la vista
  A0.sierra = { estado: () => fig.dataset.estado, horas: () => { const h = horasDe(A.dia); return { sale: hhmm(h.sale), pone: hhmm(h.pone) }; } };
}
