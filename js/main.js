/* ------------------------------------------------------------------
   Casas La Aldea · main.js (agente Web)
   La página: datos de config.js, cabecera y menú, la portada elegida
   (js/portada-comun.js: A, B o C, cada una con montar(seccion) → desmontar()),
   cookies, las cinco casas en pestañas, el visor por NOMBRE
   (window.ALDEA.abrirFoto), la piscina que toca este mes, la carretera de
   «Alrededor» (data/distancias.json, del agente Sierra), mapa bajo clic, el
   sello del pie y la carga de la Sierra en 3D (js/sierra/arranque.js).
   Scroll nativo, sin GSAP ni Lenis. Con movimiento reducido se apaga el
   movimiento, no el contenido.
   Contrato con Sierra: eventos aldea:portada y aldea:sin-3d;
   window.ALDEA_CONFIG; window.ALDEA (sin3d, …).
   ------------------------------------------------------------------ */
import { arrancar } from './portada-comun.js';

const raiz = document.documentElement;
const C = window.ALDEA_CONFIG || {};
const ALDEA = (window.ALDEA = window.ALDEA || {});
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const json = url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const num = (n, d = 0) => Number(n).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dato = k => k.split('.').reduce((o, p) => (o == null ? o : o[p]), C);

/* ---------- 1. los datos (config.js manda; null = «por confirmar», se queda lo del HTML) ---------- */
$$('[data-dato]').forEach(el => { const v = dato(el.dataset.dato); if (v != null && typeof v !== 'object' && typeof v !== 'boolean') { el.textContent = v; el.classList.remove('por-confirmar'); } });
$$('[data-dato-href]').forEach(el => { const v = dato(el.dataset.datoHref); if (v != null) el.href = (el.dataset.prefijo || '') + v; });
$$('[data-dato-num]').forEach(el => { const v = dato(el.dataset.datoNum); if (Number.isFinite(v)) el.textContent = num(v); });

/* ---------- 2. sin 3D: ?sin-3d, ahorro de datos o un navegador sin WebGL (Sierra lo lee) ---------- */
{
  const q = new URLSearchParams(location.search);
  const sin = q.has('sin-3d') || !!(navigator.connection && navigator.connection.saveData) || !('WebGLRenderingContext' in window);
  ALDEA.sin3d = sin;
  raiz.classList.toggle('sin-3d', sin);
  // Sierra avisa con aldea:sin-3d (en document o en window) cuando se queda sin 3D
  const alAviso = () => raiz.classList.add('sierra-sin-3d');
  document.addEventListener('aldea:sin-3d', alAviso);
  addEventListener('aldea:sin-3d', alAviso);
}

/* ---------- 3. cabecera: el tono lo pide la portada; sólida en cuanto la portada se va ---------- */
const cab = $('#cab');
let tonoPortada = 'clara';
const ponerTono = () => cab.classList.toggle('oscura', tonoPortada === 'oscura' && !cab.classList.contains('solida'));
addEventListener('aldea:cabecera', e => {
  const d = e.detail;
  tonoPortada = (typeof d === 'string' ? d : d && d.tono) === 'oscura' ? 'oscura' : 'clara';
  ponerTono();
});
new IntersectionObserver(es => {
  const e = es[es.length - 1];
  // sólida en cuanto el final de la portada entra por abajo: desde ahí la escena fija deja de estarlo y sube,
  // y su texto pasaría por debajo de una cabecera transparente (4 px de margen: con movimiento reducido la
  // portada mide justo una pantalla y su final ya toca el borde)
  cab.classList.toggle('solida', e.isIntersecting || e.boundingClientRect.top < 0);
  ponerTono();
}, { rootMargin: '0px 0px -4px 0px' }).observe($('#fin-portada'));

/* ---------- 4. menú móvil ---------- */
const menu = $('#menu'), botonMenu = $('#menu-boton');
function cerrarMenu() { menu.classList.remove('abierto'); botonMenu.setAttribute('aria-expanded', 'false'); raiz.classList.remove('menu-abierto'); }
botonMenu.addEventListener('click', () => {
  const abrir = !menu.classList.contains('abierto');
  menu.classList.toggle('abierto', abrir);
  raiz.classList.toggle('menu-abierto', abrir);
  botonMenu.setAttribute('aria-expanded', String(abrir));
  if (abrir) menu.querySelector('a')?.focus();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrarMenu(); botonMenu.focus(); } });
/* Ir a una sección. Lo que se cruza por el camino puede crecer mientras se baja (la Sierra monta su
   escena al acercarse) y el destino se corre: cuando el desplazamiento se para, si el destino no quedó
   arriba, se corrige una vez. Si la persona toca o mueve la rueda, nada. */
function irA(t) {
  const modo = reducido ? 'auto' : 'smooth';
  t.scrollIntoView({ behavior: modo });
  let ultimo = NaN, quietos = 0, n = 0, cancelado = false;
  const cancela = () => { cancelado = true; };
  const opts = { once: true, passive: true };
  addEventListener('wheel', cancela, opts); addEventListener('touchstart', cancela, opts); addEventListener('keydown', cancela, { once: true });
  const fin = () => { removeEventListener('wheel', cancela); removeEventListener('touchstart', cancela); removeEventListener('keydown', cancela); };
  const mira = () => {
    if (cancelado) return fin();
    quietos = Math.abs(scrollY - ultimo) < 1 ? quietos + 1 : 0; ultimo = scrollY;
    if (quietos >= 6) {
      const margen = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (Math.abs(t.getBoundingClientRect().top - margen) > 4) t.scrollIntoView({ behavior: modo });
      return fin();
    }
    if (++n < 240) requestAnimationFrame(mira); else fin();
  };
  requestAnimationFrame(mira);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href').slice(1), t = id && document.getElementById(id);
  if (!t) return;
  e.preventDefault();
  cerrarMenu();
  // «Ver fechas» de una casa: el simulador ya sale con esa casa (o con todas)
  if (a.dataset.casa && ALDEA.reserva) ALDEA.reserva.elegirCasas(a.dataset.casa === 'todas' ? 'todas' : [a.dataset.casa]);
  if (t.classList.contains('casa')) verCasa(t.dataset.casa);
  irA(t);
  history.replaceState(null, '', location.search + '#' + id);
  if (t.tabIndex < 0 && !/^(A|BUTTON|INPUT|SELECT)$/.test(t.tagName)) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
});

/* ---------- 5. la portada: solo se carga la elegida (su CSS y su JS) ---------- */
ALDEA.portadas = arrancar();

/* ---------- 6. cookies (la única cosa que se guarda: que has visto el aviso) ---------- */
const avisoC = $('#cookies');
if (!leer('aldea-cookies-vistas')) {
  avisoC.hidden = false; raiz.classList.add('cookies-abiertas');
  // el mando de revisión se coloca encima del aviso: su alto real, también si cambia (giro, letra)
  const alto = () => raiz.style.setProperty('--cookies-alto', avisoC.offsetHeight + 'px');
  alto(); if ('ResizeObserver' in window) new ResizeObserver(alto).observe(avisoC);
}
$('#cookies-ok').addEventListener('click', () => { avisoC.hidden = true; raiz.classList.remove('cookies-abiertas'); guardar('aldea-cookies-vistas', '1'); });

/* ---------- 7. las cinco casas: pestañas (sin JS, todas una debajo de otra) ---------- */
const lista = $('.pestanas'), tabs = $$('[role="tab"]', lista), paneles = $$('.casa');
function verCasa(id, enfocar) {
  const tab = tabs.find(t => t.getAttribute('aria-controls') === 'casa-' + id); if (!tab) return;
  tabs.forEach(t => { const si = t === tab; t.setAttribute('aria-selected', String(si)); t.tabIndex = si ? 0 : -1; });
  paneles.forEach(p => { p.hidden = p.id !== 'casa-' + id; });
  if (enfocar) tab.focus();
}
if (lista && tabs.length) {
  lista.hidden = false;
  paneles.forEach(p => { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', 'tab-' + p.dataset.casa); });
  const deLaUrl = /^#casa-(\w+)$/.exec(location.hash);
  verCasa(deLaUrl && paneles.some(p => p.dataset.casa === deLaUrl[1]) ? deLaUrl[1] : paneles[0].dataset.casa);
  tabs.forEach(t => t.addEventListener('click', () => verCasa(t.getAttribute('aria-controls').slice(5))));
  lista.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    verCasa(tabs[(n + tabs.length) % tabs.length].getAttribute('aria-controls').slice(5), true);
  });
}
ALDEA.verCasa = id => verCasa(id);

/* ---------- 8. visor: abre por NOMBRE; pasa de foto dentro de su serie (una casa, el jardín, …) ---------- */
const visor = $('#visor'), vImg = $('#visor-img'), vPie = $('#visor-pie'), vCuenta = $('#visor-cuenta');
const fotos = $$('[data-foto]').map(b => {
  const img = b.querySelector('img');
  const serie = b.closest('[data-serie]');
  return {
    nombre: b.dataset.foto, alt: img.alt, peque: img.currentSrc || img.getAttribute('src'), grande: b.dataset.grande || img.getAttribute('src'),
    w: +b.dataset.gw || +img.getAttribute('width'), h: +b.dataset.gh || +img.getAttribute('height'), boton: b,
    serie: serie ? serie.dataset.serie : 'suelta-' + b.dataset.foto,
  };
});
let serie = [], vi = 0, origen = null;
function mostrar(i) {
  vi = (i + serie.length) % serie.length;
  const f = serie[vi];
  // a su tamaño: el CSS solo la encoge si no cabe (nunca se amplía)
  vImg.width = f.w; vImg.height = f.h;
  vImg.style.maxWidth = `min(100%, ${f.w}px)`;
  vImg.alt = f.alt; vImg.dataset.nombre = f.nombre;
  // primero la pequeña (ya en caché) y la grande al cargar: en el móvil no se queda la anterior a la vista
  vImg.src = f.boton.querySelector('img').currentSrc || f.peque;
  if (f.grande !== vImg.src) { const pre = new Image(); pre.onload = () => { if (vImg.dataset.nombre === f.nombre) vImg.src = pre.src; }; pre.src = f.grande; }
  vPie.textContent = f.alt;
  vCuenta.textContent = serie.length > 1 ? `${vi + 1} de ${serie.length}` : '';
  $('#visor-ant').hidden = $('#visor-sig').hidden = serie.length < 2;
}
const llano = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const ALIAS = {
  piscina: 'piscina-cubierta', 'piscina-cubierta': 'piscina-cubierta', verano: 'piscina-verano', merendero: 'jardin-luces', luces: 'jardin-luces', olivo: 'jardin-luces',
  barbacoa: 'jardin-barbacoa', fuente: 'jardin-fuente', patio: 'jardin-patio', columpios: 'jardin-columpios', 'parque-infantil': 'jardin-columpios', tumbonas: 'jardin-tumbonas',
  jardin: 'jardin-luces', fachada: 'aldea-fachada', porche: 'aldea-porche',
};
const casasDe = id => fotos.filter(f => f.serie === id);
/** abre el visor en la foto `nombre` ('tejas-3', 'jardin-fuente'), en la primera de una casa ('bodega') o de
    una estancia de una casa ('higuera cocina', 'callejón baño'); al cerrar, el foco vuelve a `desde` (o al que
    lo tenía). Devuelve false si no hay fotos de eso. */
function abrirFoto(nombre, desde) {
  if (desde && !(desde instanceof Element)) desde = null;
  const n = llano(nombre);
  let f = fotos.find(x => x.nombre === n) || fotos.find(x => x.nombre === ALIAS[n]);
  if (!f) {
    const [casa, ...resto] = n.split('-');
    const deLaCasa = casasDe(casa);
    if (deLaCasa.length) {
      const est = llano(resto.join('-')).replace(/s$/, '');
      f = est ? deLaCasa.find(x => llano(x.boton.closest('.tira-grupo')?.querySelector('.tira-tit')?.textContent).replace(/s$/, '') === est) : deLaCasa[0];
    }
  }
  if (!f) return false;
  serie = fotos.filter(x => x.serie === f.serie);
  origen = desde || document.activeElement || null;
  mostrar(serie.indexOf(f));
  if (!visor.open) visor.showModal();
  $('#visor-cerrar').focus();
  return true;
}
ALDEA.abrirFoto = abrirFoto;
ALDEA.fotos = () => fotos.map(f => f.nombre);
fotos.forEach(f => f.boton.addEventListener('click', () => abrirFoto(f.nombre, f.boton)));
$('#visor-ant').addEventListener('click', () => mostrar(vi - 1));
$('#visor-sig').addEventListener('click', () => mostrar(vi + 1));
$('#visor-cerrar').addEventListener('click', () => visor.close());
visor.addEventListener('close', () => { if (origen && origen.focus) origen.focus(); });
visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') mostrar(vi - 1); if (e.key === 'ArrowRight') mostrar(vi + 1); });
visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
let x0 = null;
visor.addEventListener('pointerdown', e => { x0 = e.clientX; });
visor.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60 && e.pointerType !== 'mouse' && serie.length > 1) mostrar(vi + (e.clientX < x0 ? 1 : -1)); x0 = null; });

/* ---------- 9. la piscina: se marca la estación de este mes ---------- */
{
  const mes = new Date().getMonth() + 1;
  $$('.estacion').forEach(e => {
    const si = (e.dataset.meses || '').split(',').map(Number).includes(mes);
    e.classList.toggle('es-ahora', si);
    const marca = $('.ahora-toca', e); if (marca) marca.hidden = !si;
  });
}

/* ---------- 10. alrededor: la carretera con sus hitos (data/distancias.json, de Sierra) ---------- */
const TIPOS = { pueblo: 'Pueblo', paraje: 'Paraje natural', ruta: 'Ruta a pie', tren: 'Estación de tren', ciudad: 'Ciudad', aeropuerto: 'Aeropuerto' };
const camino = $('#camino'), sitiosEl = $('#sitios'), fuenteEl = $('#distancias-fuente');
let hitos = [];
function colocarHitos() {
  if (!hitos.length || camino.hidden) return;
  const rem = parseFloat(getComputedStyle(raiz).fontSize) || 16;
  const W = camino.clientWidth, ancho = 2.8 * rem + 4;
  const ultimos = [];   // por carril, la x del último hito
  let carriles = 1;
  hitos.forEach(h => {
    const x = 2.4 * rem + h.p * (W - 5.2 * rem);
    let c = 0;
    while (ultimos[c] != null && x - ultimos[c] < ancho) c++;
    ultimos[c] = x; carriles = Math.max(carriles, c + 1);
    h.el.style.setProperty('--carril', String(c));
  });
  camino.style.setProperty('--carriles', String(carriles));
}
function pintarDistancias(d) {
  const sitios = (d && Array.isArray(d.sitios) ? d.sitios : [])
    .filter(s => s && s.nombre && Number.isFinite(+s.minutos) && Number.isFinite(+s.km))
    .map(s => ({ ...s, minutos: +s.minutos, km: +s.km }))
    .sort((a, b) => a.minutos - b.minutos);
  if (sitios.length < 2) return false;
  const desde = d.desde && Number.isFinite(+d.desde.lat) && Number.isFinite(+d.desde.lon) ? d.desde : { lat: C.lat, lon: C.lon };
  const max = Math.max(...sitios.map(s => s.minutos));
  camino.innerHTML = '<span class="camino-origen"></span>' + sitios.map((s, i) =>
    `<span class="hito" data-i="${i}" style="--p: ${(s.minutos / max).toFixed(4)}; --i: ${i}">${Math.round(s.minutos)}<small>min</small></span>`).join('');
  hitos = $$('.hito', camino).map((el, i) => ({ el, p: sitios[i].minutos / max }));
  sitiosEl.innerHTML = sitios.map((s, i) => {
    const ruta = Number.isFinite(+s.lat) && Number.isFinite(+s.lon)
      ? `https://www.google.com/maps/dir/?api=1&origin=${+desde.lat},${+desde.lon}&destination=${+s.lat},${+s.lon}&travelmode=driving` : '';
    const tipo = TIPOS[s.tipo] ? `${TIPOS[s.tipo]} · ` : '';
    return `<li class="sitio" data-i="${i}">
      <p class="sitio-min">${Math.round(s.minutos)}<small>min</small></p>
      <p class="sitio-nombre">${esc(s.nombre)}</p>
      <p class="sitio-dato">${tipo}${num(s.km, s.km < 10 ? 1 : 0)} km por carretera</p>
      ${ruta ? `<a class="enlace" href="${ruta}" target="_blank" rel="noopener" aria-label="Cómo llegar a ${esc(s.nombre)}, en Google Maps">Cómo llegar<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-arrow-up-right"/></svg></a>` : ''}
    </li>`;
  }).join('');
  camino.hidden = false; sitiosEl.hidden = false;
  if (d.fuente) { fuenteEl.textContent = d.fuente; fuenteEl.hidden = false; }
  raiz.classList.add('distancias-medidas');
  colocarHitos();
  return true;
}
// al pasar por un sitio de la lista se levanta su hito
const marcarHito = i => hitos.forEach((h, j) => h.el.classList.toggle('es-activo', j === i));
['pointerover', 'focusin'].forEach(ev => sitiosEl.addEventListener(ev, e => { const li = e.target.closest('.sitio'); marcarHito(li ? +li.dataset.i : -1); }));
['pointerleave', 'focusout'].forEach(ev => sitiosEl.addEventListener(ev, () => marcarHito(-1)));
new ResizeObserver(colocarHitos).observe(camino);
json('data/distancias.json').then(d => {
  if (!pintarDistancias(d)) return;
  // los hitos se plantan al entrar en pantalla (con movimiento reducido ya están)
  new IntersectionObserver((es, io) => { if (es.some(x => x.isIntersecting)) { camino.classList.remove('por-entrar'); io.disconnect(); } }, { threshold: 0.3 }).observe(camino);
}).catch(() => { /* sin datos todavía: queda el estado vacío del HTML */ });
ALDEA.pintarDistancias = pintarDistancias;

/* ---------- 11. mapa solo bajo clic (sin cookies de Google hasta que se pide) ---------- */
$('#mapa-boton').addEventListener('click', () => {
  const m = $('#mapa');
  m.innerHTML = `<iframe title="Mapa: Casas La Aldea en Canaleja" src="https://www.google.com/maps?q=${encodeURIComponent(C.mapa || 'Calle El Rollo 10, Canaleja, Alcaraz, Albacete')}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  m.classList.add('cargado');
});

/* ---------- 12. el pie: el sello termina de dibujarse al llegar ---------- */
{
  const sello = $('#pie-sello');
  if (sello) new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { sello.classList.add('cerrado'); io.disconnect(); } }, { threshold: 0.5 }).observe(sello);
}

/* ---------- 13. apariciones (solo con movimiento; el CSS las deja a la vista sin JS o con movimiento reducido) ---------- */
{
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.aparece').forEach(el => io.observe(el));
}

/* ---------- 14. la Sierra en 3D: la carga Sierra sola (su módulo importa Three.js al acercarse) ---------- */
import('./sierra/arranque.js').catch(() => { raiz.classList.add('sierra-ausente'); });
