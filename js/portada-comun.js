/* ------------------------------------------------------------------
   Casas La Aldea · portada-comun.js (agente Web)
   Lo que comparten las tres portadas (A «Amapolas», B «La luz de ahora»,
   C «Agua templada») y quien las carga. El sistema de Casa La Cantina y Casa
   Nayala, para tres portadas y sin nada de densidad (PLIEGO §5, 2026-12-17:
   el mando solo cambia de portada).
   - Solo se descarga la portada que se ve (PORTADAS, abajo) y su hoja
     (<link id="css-portada">). Cada una exporta HTML y montar(seccion) →
     desmontar(). La C, la de por defecto, ya viene pintada en index.html (la
     foto es el LCP); montar() la usa si está y, si no, la pone.
   - Ayudas para las portadas: la vista (el alto no se rehace con la barra del
     móvil), curvas, progreso, el sol y el tiempo de ahora en Canaleja, y
     `recursos()`: cada portada pide por aquí sus bucles, oyentes, observadores
     y temporizadores, y `liberar()` los suelta todos (lo mide verificar.mjs
     con inventario()).
   - El mando de la reunión (no viaja al cliente): solo con ?revision; la
     elección vive en la URL (?revision&portada=a), nunca en localStorage.
     Lo quita scripts/quitar-portada.mjs por sus marcas.
   ------------------------------------------------------------------ */

/* ---------- la vista: el alto no cambia con la barra del móvil ---------- */
export const vista = { ancho: innerWidth, alto: innerHeight };
const avisos = new Set();
addEventListener('resize', () => {
  // la barra del navegador del móvil cambia solo el alto y poco: no se rehace nada
  if (innerWidth === vista.ancho && Math.abs(innerHeight - vista.alto) < 160) return;
  vista.ancho = innerWidth; vista.alto = innerHeight;
  const h = document.documentElement.style;
  h.setProperty('--alto', vista.alto + 'px');
  h.setProperty('--h1', (vista.alto / 100) + 'px');
  avisos.forEach(f => f(vista));
});

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const suave = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lineal = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const mezcla = (a, b, t) => a + (b - a) * t;

/** progreso 0..1 de una sección alta con escena fija dentro */
export function progreso(el) {
  const r = el.getBoundingClientRect();
  const recorrido = el.offsetHeight - vista.alto;
  return recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
}

/* Canaleja (Alcaraz): las casas, de config.js (la piscina sobre el Catastro; SIERRA.md) */
const C = window.ALDEA_CONFIG || {};
export const LAT = C.lat || 38.699718, LON = C.lon || -2.532168;

/** altura del sol (grados) en Canaleja: fórmula de la NOAA simplificada, ±0,5° */
export function sol(fecha = new Date()) {
  const rad = Math.PI / 180;
  const d = fecha.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + LON) * rad) - ra;
  const la = LAT * rad;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / rad;
}

/** el tiempo de ahora en Canaleja (Open-Meteo, sin cookies). Si falla o tarda, null:
    el dato se oculta, nunca se inventa. ?tiempo=nieve lo fuerza para revisarlo. */
export async function tiempo() {
  const forzado = new URLSearchParams(location.search).get('tiempo');
  if (forzado === 'nieve') return { temp: -1, nieve: true, real: false };
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
      '&current=temperature_2m,weather_code&timezone=Europe%2FMadrid';
    const ctl = new AbortController();
    const corta = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(url, { signal: ctl.signal });
    clearTimeout(corta);
    if (!r.ok) return null;
    const j = await r.json();
    const c = j.current;
    if (!c || typeof c.temperature_2m !== 'number') return null;
    const nieve = [71, 73, 75, 77, 85, 86].includes(c.weather_code);
    return { temp: Math.round(c.temperature_2m), nieve, real: true };
  } catch (e) { return null; }
}

/** la cabecera, sobre la portada: 'clara' (letra clara, portada oscura) u 'oscura' */
export function tonoCabecera(tono) {
  dispatchEvent(new CustomEvent('aldea:cabecera', { detail: { tono } }));
}

/* ---------- registro de recursos de una portada ---------- */
const vivos = new Set();          // todas las portadas montadas (debería haber una)
export function recursos(nombre) {
  const r = {
    nombre, rafs: new Set(), oyentes: [], observadores: [], cambios: [], temporizadores: new Set(), vivo: true,
    /** pide un fotograma; si la portada ya se desmontó, no hace nada */
    raf(f) {
      if (!r.vivo) return 0;
      const id = requestAnimationFrame(t => { r.rafs.delete(id); if (r.vivo) f(t); });
      r.rafs.add(id); return id;
    },
    on(obj, ev, f, op) { obj.addEventListener(ev, f, op); r.oyentes.push([obj, ev, f, op]); },
    observar(obs) { r.observadores.push(obs); return obs; },
    alCambiar(f) { avisos.add(f); r.cambios.push(f); },
    espera(f, ms) { const id = setTimeout(() => { r.temporizadores.delete(id); if (r.vivo) f(); }, ms); r.temporizadores.add(id); return id; },
    /** pinta en bucle con rAF solo mientras `el` se ve y la pestaña está a la vista */
    continuo(el, pinta) {
      let visible = false, corriendo = false;
      const vuelta = t => { if (visible && !document.hidden) { pinta(t); r.raf(vuelta); } else corriendo = false; };
      const arranca = () => { if (visible && !document.hidden && !corriendo) { corriendo = true; r.raf(vuelta); } };
      r.observar(new IntersectionObserver(([e]) => { visible = e.isIntersecting; arranca(); })).observe(el);
      r.on(document, 'visibilitychange', arranca);
    },
    liberar() {
      r.vivo = false;
      r.rafs.forEach(id => cancelAnimationFrame(id)); r.rafs.clear();
      r.temporizadores.forEach(id => clearTimeout(id)); r.temporizadores.clear();
      r.oyentes.forEach(([o, ev, f, op]) => o.removeEventListener(ev, f, op)); r.oyentes = [];
      r.observadores.forEach(o => o.disconnect()); r.observadores = [];
      r.cambios.forEach(f => avisos.delete(f)); r.cambios = [];
      vivos.delete(r);
    },
    /** lo que sigue vivo (para verificar.mjs) */
    cuenta() { return { rafs: r.rafs.size, oyentes: r.oyentes.length, observadores: r.observadores.length, cambios: r.cambios.length, temporizadores: r.temporizadores.size }; },
  };
  vivos.add(r);
  return r;
}
/** lo que siguen teniendo vivo todas las portadas montadas: { c: {...} } */
export function inventario() {
  const o = {};
  vivos.forEach(r => { o[r.nombre] = r.cuenta(); });
  return o;
}

/** pone el HTML de la portada en la sección si no está ya (la C viene en index.html) y devuelve su raíz */
export function ponerHTML(seccion, html, clase) {
  let raiz = seccion.querySelector(':scope > .' + clase);
  if (!raiz) { seccion.insertAdjacentHTML('beforeend', html); raiz = seccion.querySelector(':scope > .' + clase); }
  return raiz;
}

/* ---------- cargar la portada que se ve ---------- */
const PORTADAS = {
  a: () => import('./portada-a.js'), // solo-portada-a
  b: () => import('./portada-b.js'), // solo-portada-b
  c: () => import('./portada-c.js'), // solo-portada-c
};
const raiz = document.documentElement;
let seccion = null, respaldo = '', desmontar = null, turno = 0;

// la hoja de la portada ya está puesta (y es la que dice el href, no la anterior)
const cssListo = l => new Promise(ok => {
  if (!l) return ok();
  if (l.sheet && l.sheet.href && l.sheet.href.endsWith(l.getAttribute('href'))) return ok();
  const fin = () => ok();
  l.addEventListener('load', fin, { once: true }); l.addEventListener('error', fin, { once: true }); setTimeout(fin, 4000);
});
/** sin portada (no existe o falla al montar): se queda el HTML de index.html, a la vista */
function fallo(n, e) {
  if (seccion && !seccion.children.length) seccion.innerHTML = respaldo;
  raiz.classList.add('portada-fallo');
  console.warn(`[portada] la ${n.toUpperCase()} no se ha podido montar; queda la de index.html.`, e && e.message ? e.message : e);
  dispatchEvent(new CustomEvent('aldea:portada', { detail: { portada: null, fallo: n } }));
}
async function montarPortada(n) {
  const mio = ++turno;
  let mod;
  try { mod = await PORTADAS[n](); } catch (e) { if (mio === turno) fallo(n, e); return; }
  if (mio !== turno) return;
  await cssListo(document.getElementById('css-portada'));
  if (mio !== turno) return;
  try {
    raiz.classList.remove('portada-fallo');
    const d = mod.montar(seccion);
    desmontar = typeof d === 'function' ? d : null;
  } catch (e) { fallo(n, e); return; }
  raiz.dataset.portada = n;
  dispatchEvent(new CustomEvent('aldea:portada', { detail: { portada: n } }));
}
function quitarPortada() {
  if (desmontar) { try { desmontar(); } catch (e) { console.warn('[portada] desmontar:', e); } }
  desmontar = null;
}

// MANDO DE PORTADA (no viaja al cliente: lo quita scripts/quitar-portada.mjs)
function ponerEnUrl(k, v) {
  const q = new URLSearchParams(location.search);
  if (v) q.set(k, v); else q.delete(k);
  history.replaceState(null, '', '?' + q.toString().replace(/=(?=&|$)/g, '') + location.hash);
}
function marcarMando() {
  document.querySelectorAll('#mando [data-portada]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portada === raiz.dataset.portada)));
}
async function cambiarPortada(n) {
  if (n === raiz.dataset.portada || !PORTADAS[n]) return;
  quitarPortada();
  seccion.innerHTML = '';
  raiz.dataset.portada = n;
  marcarMando();
  ponerEnUrl('portada', n === 'c' ? null : n);
  const l = document.getElementById('css-portada');
  if (l) l.href = `css/portada-${n}.css`;
  if (scrollY < seccion.offsetHeight + innerHeight) scrollTo(0, 0);
  await montarPortada(n);
}
function mando() {
  const m = document.getElementById('mando');
  if (!m || !raiz.classList.contains('revision')) return;
  m.hidden = false;
  marcarMando();
  m.querySelectorAll('[data-portada]').forEach(b => b.addEventListener('click', () => cambiarPortada(b.dataset.portada)));
  return cambiarPortada;
}
// /MANDO DE PORTADA

/** lo llama main.js una vez: monta la portada que diga <html data-portada> (la pone el <head>) */
export function arrancar() {
  seccion = document.getElementById('portada');
  if (!seccion || arrancar.hecho) return {};
  arrancar.hecho = true;
  respaldo = seccion.innerHTML;
  const n = PORTADAS[raiz.dataset.portada] ? raiz.dataset.portada : Object.keys(PORTADAS)[0];
  // en revisión, si se pide otra portada, la de index.html se quita en cuanto llega la elegida
  if (seccion.firstElementChild && !seccion.firstElementChild.classList.contains('p' + n)) {
    const quita = e => {
      if (!e.detail || !e.detail.portada) return;            // si la elegida falla, la de index.html se queda
      removeEventListener('aldea:portada', quita);
      [...seccion.children].forEach(h => { if (!h.classList.contains('p' + e.detail.portada)) h.remove(); });
    };
    addEventListener('aldea:portada', quita);
  }
  montarPortada(n);
  const api = { inventario, actual: () => raiz.dataset.portada, quitar: quitarPortada };
  api.cambiar = mando(); // solo-mando-portada
  return api;
}
