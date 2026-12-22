// Casas La Aldea · verificar.mjs (agente Web)
// Comprueba la web en Chromium SIN 3D (--disable-3d-apis: el agua de la C y la sierra los mira Álvaro en su Chrome;
// nadie pinta WebGL aquí).
// Uso: node verificar.mjs                    (servidor propio en el puerto 9051; PUERTO=9058 node verificar.mjs para otro)
//      SIN_RENDIMIENTO=1 node verificar.mjs  (se salta la medida de LCP; la usa scripts/probar-quitar.mjs)
// Un solo navegador, que se cierra siempre (try/finally). Escala 1. Movimiento reducido salvo donde se prueba movimiento.
// Se adapta a lo que haya: sin mando y con una sola portada (tras quitar-portada), o sin los ficheros de Sierra.
// ✔ pasa · ✘ falla · ⧗ depende de Sierra (se informa, no hace fallar).
// Que todo salga ✔ no quiere decir que «se vea bien»: el pintado lo mira comprobar-pintado.mjs y una persona.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +(process.env.PUERTO || 9051);
const BASE = `http://127.0.0.1:${PUERTO}/`;
const PREFIJO = '/casas-la-aldea-canaleja-web/';   // el de GitHub Pages
let chromium;
for (const desde of [RAIZ + '/', path.resolve(RAIZ, '..', 'alvarotaiagu.github.io') + '/', 'C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/']) {
  try { ({ chromium } = createRequire(desde)('playwright')); break; } catch { /* siguiente */ }
}
if (!chromium) { console.error('No encuentro playwright.'); process.exit(2); }

const lee = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const existe = f => fs.existsSync(path.join(RAIZ, f));
const INDEX = lee('index.html');
const CON_MANDO = INDEX.includes('id="mando"');
const PORTADAS = ['a', 'b', 'c'].filter(p => existe(`js/portada-${p}.js`));
const PRIMERA = (INDEX.match(/h\.dataset\.portada = '([abc])'/) || [])[1] || 'c';
const LEGALES = ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'];
const CLAVE = 'aldea-cookies-vistas';
const NOMBRE = { a: 'Amapolas', b: 'La luz de ahora', c: 'Agua templada' };
// lo que es de Sierra (puede no estar aún, o fallar sin WebGL): se informa con ⧗
const ES_DE_OTROS = u => /\/js\/sierra\/|\/css\/sierra\.css|\/img\/sierra\/|\/data\/(sierra[\w-]*|rutas)\.json/.test(u);
const CON_SIERRA = existe('js/sierra/arranque.js');

let fallos = 0, pasan = 0;
const ok = (nombre, cond, extra = '') => { if (cond) pasan++; else fallos++; console.log(`${cond ? '✔' : '✘'} ${nombre}${extra ? '  ' + extra : ''}`); };
const depende = (nombre, extra = '') => console.log(`⧗ ${nombre}${extra ? '  ' + extra : ''}`);
const nota = t => console.log(`  · ${t}`);

/* ---------------- 1. sin navegador ---------------- */
console.log(`\nCasas La Aldea · portadas en disco: ${PORTADAS.join('+').toUpperCase()} (sale la ${PRIMERA.toUpperCase()}) · mando: ${CON_MANDO ? 'sí' : 'no'} · Sierra: ${CON_SIERRA ? 'sí' : 'aún no'}\n`);
const PAGINAS = ['index.html', ...LEGALES, '404.html'];
for (const p of PAGINAS) {
  const s = lee(p);
  ok(`${p}: noindex, nofollow justo tras el charset; lang="es"`, /<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s) && /<html lang="es"/.test(s));
}
const MIOS = [...PAGINAS, 'css/estilo.css', 'js/portada-comun.js', 'js/main.js', 'js/reserva.js', 'js/config.js', ...PORTADAS.flatMap(p => [`js/portada-${p}.js`, `css/portada-${p}.css`])];
const conRaya = MIOS.filter(f => /[\u2014\u2013]/.test(lee(f)));
ok('sin rayas largas ni medias (— –) en lo de Web', !conRaya.length, conRaya.join(', '));
const conTodo = MIOS.filter(f => /\bTODO\b|\bFIXME\b|[Ll]orem ipsum|\[PENDIENTE\]/.test(lee(f)));
ok('sin TODO, lorem ni [PENDIENTE] en lo de Web', !conTodo.length, conTodo.join(', '));
const visible = t => t.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]*\balt="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ');
const VISIBLE_INDEX = visible(INDEX);
const TODO_VISIBLE = PAGINAS.map(p => visible(lee(p))).join(' ') + lee('js/main.js') + lee('js/reserva.js') + PORTADAS.map(p => lee(`js/portada-${p}.js`)).join(' ');
ok('sin notas ni recuento de reseñas (Booking y Google sin comprobar)', !/reseña|opiniones|valoraci|\b\d[,.]\d\s*\/\s*10\b|9[,.]2|4[,.]7/i.test(TODO_VISIBLE));
ok('sin Booking ni WhatsApp (ni enlaces ni en el texto)', !/booking\.com|wa\.me|api\.whatsapp/i.test(INDEX + lee('js/main.js') + lee('js/reserva.js')) && !/whatsapp|booking/i.test(TODO_VISIBLE.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
ok('sin año de apertura (ni 2007 ni 2009) ni jacuzzi en el texto', !/\b(2007|2009)\b|jacuzzi|desde hace \d+ años/i.test(VISIBLE_INDEX));
ok('sin titular inventado: «por confirmar» en el aviso legal', /Titular[\s\S]{0,120}por confirmar/.test(lee('aviso-legal.html')));
ok('solo castellano: sin /es/, /gl/ ni hreflang', !/hreflang|href="\/?(gl|es|en)\//.test(INDEX));
ok('la simulación está marcada en el HTML', /Simulación: los días ocupados son de ejemplo\./.test(INDEX));
ok('las tarifas de sus fichas en las fichas de las casas', ['175&nbsp;€', '210&nbsp;€', '280&nbsp;€', '100&nbsp;€', '160&nbsp;€', '60&nbsp;€', '75&nbsp;€', '90&nbsp;€'].every(t => INDEX.includes(t)));
ok('entrada, salida, cancelación, fianza y registro: «por confirmar»', ['entrada', 'salida', 'cancelacion', 'fianza', 'registro'].every(k => new RegExp(`data-dato="${k}">por confirmar`).test(INDEX)));
ok('«Ver fechas» lleva siempre a #reservar (una etiqueta por intención)', [...INDEX.matchAll(/>Ver fechas</g)].length >= 5 && ![...INDEX.matchAll(/<a[^>]*href="([^"]*)"[^>]*>Ver fechas</g)].some(m => m[1] !== '#reservar'));
ok('el mando no guarda nada en localStorage', !/localStorage\.(setItem|getItem)/.test(lee('js/portada-comun.js')));
ok('el mando lleva sus marcas para quitarlo', !CON_MANDO || (INDEX.match(/MANDO DE PORTADA/g) || []).length >= 4 && /MANDO DE PORTADA/.test(lee('js/portada-comun.js')) && /MANDO DE PORTADA/.test(lee('css/estilo.css')));
// la portada que va pintada en index.html es la de su módulo, tal cual
{
  const X = PRIMERA.toUpperCase(), re = new RegExp(`<!-- PORTADA ${X} -->\\n([\\s\\S]*?)\\n<!-- /PORTADA ${X} -->`);
  const enIndex = (INDEX.replace(/\r\n/g, '\n').match(re) || [])[1], enJs = (lee(`js/portada-${PRIMERA}.js`).replace(/\r\n/g, '\n').match(re) || [])[1];
  ok(`index.html lleva pintado el HTML de la portada ${X} igual que js/portada-${PRIMERA}.js (scripts/montar-html.mjs)`, !!enIndex && enIndex === enJs);
}
// fotos: nunca con niños; nunca el logo antiguo
{
  const lista = JSON.parse(lee('img/casas/lista.json'));
  const origenes = [...Object.values(lista.casas).flat(), ...Object.values(lista.jardin)].map(f => f.origen);
  const malas = origenes.filter(o => /^pisb-(1[6-9])$|^pisb-3[79]$|noche-1[69]|puertas/.test(o));
  const enIndex = [...INDEX.matchAll(/img\/[\w./-]*(?:puertas|noche-1[69])[\w.-]*/g)].map(m => m[0]);
  ok('ninguna foto con niños ni con el logo antiguo (pisb-16…19, noche-16/19, puertas)', !malas.length && !enIndex.length, [...malas, ...enIndex].join(', '));
}
// referencias locales que existen
const faltan = [], faltanOtros = [];
for (const p of PAGINAS) {
  const s = lee(p);
  const ver = r => { r = r.replace(PREFIJO, ''); if (!r || r.startsWith('//') || r === './' || r === '/') return; if (!existe(r)) (ES_DE_OTROS('/' + r) ? faltanOtros : faltan).push(`${p} → ${r}`); };
  for (const m of s.matchAll(/(?<![\w-])(?:src|href|data-grande)="([^"#:?]+)(?:[?#][^"]*)?"/g)) ver(m[1]);
  for (const m of s.matchAll(/(?:srcset|imagesrcset)="([^"]+)"/g)) for (const c of m[1].split(',')) ver(c.trim().split(/\s+/)[0]);
}
ok('todas las rutas locales de Web existen', !faltan.length, faltan.slice(0, 6).join(' | '));
if (faltanOtros.length) depende('aún no existen ficheros de Sierra', faltanOtros.join(' | '));
const man = JSON.parse(lee('manifest.json'));
ok('manifest.json con iconos que existen y lang es', man.icons?.every(i => existe(i.src)) && man.lang === 'es');
ok('.nojekyll', existe('.nojekyll'));
function tamJpg(f) {
  const b = fs.readFileSync(path.join(RAIZ, f)); let i = 2;
  while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xC3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; }
  return [0, 0];
}
ok('og:image de 1200×630 real', INDEX.includes('img/og.jpg') && tamJpg('img/og.jpg').join('×') === '1200×630', tamJpg('img/og.jpg').join('×'));
ok('favicon y apple-touch del sello', /rel="icon" href="marca\/sello-32\.png"/.test(INDEX) && /apple-touch-icon" href="marca\/sello-180\.png"/.test(INDEX));
ok('hueco de Sierra: <figure id="sierra3d" hidden> con el título fuera, y css/sierra.css enlazado', /<h2[^>]*id="sierra-tit"[\s\S]*?<\/div>\s*<figure id="sierra3d" class="tres-d" hidden><\/figure>/.test(INDEX) && /href="css\/sierra\.css"/.test(INDEX));

/* ---------------- 2. servidor ---------------- */
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
const servidor = http.createServer((q, r) => {
  let f = decodeURIComponent(new URL(q.url, BASE).pathname);
  if (f.startsWith(PREFIJO)) f = '/' + f.slice(PREFIJO.length);
  f = f.replace(/^\/+/, '') || 'index.html';
  if (f.endsWith('/')) f += 'index.html';
  const ruta = path.join(RAIZ, f);
  if (!ruta.startsWith(RAIZ) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) {
    r.writeHead(404, { 'content-type': TIPOS['.html'] }); return r.end(fs.readFileSync(path.join(RAIZ, '404.html')));
  }
  r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(ruta).pipe(r);
});
await new Promise((ok2, mal) => { servidor.once('error', mal); servidor.listen(PUERTO, '127.0.0.1', ok2); });

const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
try {
  async function abre(url, { ancho = 1280, alto = 800, movil = false, mov = false, cookiesVistas = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, hasTouch: movil, isMobile: movil, reducedMotion: mov ? 'no-preference' : 'reduce', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());   // sin red: ni Open-Meteo ni Google
    if (cookiesVistas) await ctx.addInitScript(k => { try { localStorage.setItem(k, '1'); } catch { /* */ } }, CLAVE);
    // lo que vale <html data-portada> en cuanto hay DOM (para ver que la elegida sale sin salto)
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { window.__portadaAlCargar = document.documentElement.dataset.portada; }, { once: true }); });
    const page = await ctx.newPage();
    const pedidas = [], errores = [], erroresOtros = [];
    page.on('request', q => pedidas.push(q.url()));
    page.on('pageerror', e => (ES_DE_OTROS(e.stack || '') ? erroresOtros : errores).push(String(e.message).slice(0, 160)));
    page.on('console', m => {
      if (m.type() !== 'error') return; const u = m.location()?.url || ''; const t = m.text();
      if (/ERR_FAILED|ERR_ABORTED|net::/.test(t) && !u.startsWith(BASE)) return;
      if (/Failed to load resource/.test(t)) return;   // los 4xx se cuentan abajo, con su URL
      if (/WebGL|webgl/.test(t)) return;               // sin GPU a propósito
      (ES_DE_OTROS(u) || ES_DE_OTROS(t) ? erroresOtros : errores).push(t.slice(0, 160));
    });
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE)) (ES_DE_OTROS(r.url()) ? erroresOtros : errores).push(`${r.status()} ${r.url().replace(BASE, '')}`); });
    await page.goto(BASE + url, { waitUntil: 'load' });
    return { ctx, page, pedidas, errores, erroresOtros };
  }
  const desborda = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const montada = (page, p) => page.waitForFunction(p => document.documentElement.dataset.portada === p && !!document.querySelector(`#portada > .p${p}[data-lista="${p}"]`) && document.querySelectorAll('#portada > div').length === 1, p, { timeout: 10000 }).then(() => true, () => false);
  const unH1 = page => page.evaluate(() => document.querySelectorAll('h1').length);

  /* ---- 3. la web limpia, escritorio: sin ?revision ---- */
  {
    const { ctx, page, pedidas, errores, erroresOtros } = await abre('', { ancho: 1440, alto: 900 });
    ok(`sin ?revision sale la portada ${PRIMERA.toUpperCase()} montada`, await montada(page, PRIMERA));
    ok('un solo <h1> en la página', await unH1(page) === 1, String(await unH1(page)));
    ok('sin ?revision el mando no se ve', await page.evaluate(() => { const m = document.getElementById('mando'); return !m || getComputedStyle(m).display === 'none'; }));
    for (const otra of ['a', 'b', 'c'].filter(p => p !== PRIMERA))
      ok(`sin ?revision la portada ${otra.toUpperCase()} ni existe ni se descarga`, !pedidas.some(u => new RegExp(`portada-${otra}\\.(js|css)`).test(u)) && await page.evaluate(o => !document.querySelector('.p' + o), otra), pedidas.filter(u => /portada-/.test(u)).map(u => u.replace(BASE, '')).join(' '));
    const cab = await page.evaluate(() => { const c = document.getElementById('cab'); const n = c.querySelector('.menu ul'); return { alto: c.offsetHeight, nAlto: n.offsetHeight }; });
    ok('cabecera de escritorio en una línea y ≤ 80 px', cab.alto <= 80 && cab.nAlto < 40, JSON.stringify(cab));
    ok('sin desbordar en horizontal (1440)', await desborda(page) <= 0);
    // sin red, el dato del tiempo no sale (ni en C ni en B)
    await page.waitForTimeout(600);
    ok('sin red no sale el dato del tiempo', await page.evaluate(() => { const c = document.querySelector('.pc-ahora'); const b = document.querySelector('.pb-ahora-texto'); return (!c || c.hidden) && (!b || !/°C/.test(b.textContent)); }));
    // la cabecera se vuelve sólida al pasar la portada
    await page.evaluate(() => document.getElementById('aldea').scrollIntoView());
    await page.waitForTimeout(200);
    ok('la cabecera se vuelve sólida al pasar la portada', await page.evaluate(() => document.getElementById('cab').classList.contains('solida')));
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
    ok('arriba, sobre la portada, la cabecera es transparente', await page.evaluate(() => !document.getElementById('cab').classList.contains('solida')));
    await page.evaluate(() => dispatchEvent(new CustomEvent('aldea:cabecera', { detail: { tono: 'oscura' } })));
    const t1 = await page.evaluate(() => document.getElementById('cab').classList.contains('oscura'));
    await page.evaluate(() => dispatchEvent(new CustomEvent('aldea:cabecera', { detail: { tono: 'clara' } })));
    const t2 = await page.evaluate(() => document.getElementById('cab').classList.contains('oscura'));
    ok('aldea:cabecera cambia el tono de la cabecera sobre la portada', t1 && !t2);

    /* las cinco casas en pestañas */
    const pes = await page.evaluate(async () => {
      const tabs = [...document.querySelectorAll('[role="tab"]')];
      const vis = () => [...document.querySelectorAll('.casa')].filter(p => !p.hidden).map(p => p.dataset.casa);
      const r = { n: tabs.length, antes: vis() };
      tabs[2].click(); r.click = vis();
      tabs[2].focus(); tabs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); r.flecha = vis(); r.foco = document.activeElement.id;
      tabs[0].click();
      return r;
    });
    ok('las cinco casas: 5 pestañas, una ficha a la vista; clic y flechas cambian de casa', pes.n === 5 && pes.antes.join() === 'tejas' && pes.click.join() === 'palomar' && pes.flecha.join() === 'higuera' && pes.foco === 'tab-higuera', JSON.stringify(pes));
    ok('cada casa: personas, m², precios y «Ver fechas»', await page.evaluate(() => [...document.querySelectorAll('.casa')].every(c => c.querySelectorAll('.casa-datos > div').length === 4 && c.querySelector('.casa-precios li') && c.querySelector('a[href="#reservar"][data-casa]'))));
    // ninguna foto ampliada: lo pintado nunca es más grande que el fichero
    const ampl = await page.evaluate(async () => {
      const malas = [];
      for (const t of document.querySelectorAll('[role="tab"]')) {
        t.click(); await new Promise(r => setTimeout(r, 30));
        for (const i of document.querySelectorAll('.casa:not([hidden]) img, .aldea img, .piscina img')) {
          i.loading = 'eager'; if (!i.complete) await new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 3000); });
          const b = i.getBoundingClientRect(); if (!b.width) continue;
          // con srcset, naturalWidth va dividido por la densidad elegida: el tamaño real del fichero es el de currentSrc
          const f = new Image(); f.src = i.currentSrc || i.src; await f.decode().catch(() => {});
          if (b.width > f.naturalWidth * 1.02 || b.height > f.naturalHeight * 1.02) malas.push(`${f.src.split('/').pop()} ${Math.round(b.width)}×${Math.round(b.height)} > ${f.naturalWidth}×${f.naturalHeight}`);
        }
      }
      document.querySelector('[role="tab"]').click();
      return [...new Set(malas)];
    });
    ok('ninguna foto se pinta más grande que su fichero (1440)', !ampl.length, ampl.slice(0, 4).join(' | '));

    /* visor por NOMBRE: cada miniatura abre su foto (cambiando de pestaña si hace falta) */
    const fotos = await page.$$eval('[data-foto]', b => b.map(x => ({ n: x.dataset.foto, casa: x.closest('.casa')?.dataset.casa || null })));
    const malas = [];
    for (const { n, casa } of fotos) {
      if (casa) await page.evaluate(c => window.ALDEA.verCasa(c), casa);
      await page.click(`[data-foto="${n}"]`);
      const v = await page.evaluate(() => ({ abierto: document.getElementById('visor').open, nombre: document.getElementById('visor-img').dataset.nombre }));
      if (!v.abierto || v.nombre !== n) malas.push(`${n}→${v.nombre}`);
      await page.click('#visor-cerrar');
      if (!(await page.evaluate(n => document.activeElement?.dataset?.foto === n, n))) malas.push(`${n}: el foco no vuelve`);
    }
    ok(`visor: las ${fotos.length} miniaturas abren SU foto y el foco vuelve`, fotos.length >= 45 && !malas.length, malas.slice(0, 5).join(' '));
    const porNombre = await page.evaluate(() => {
      const A = window.ALDEA, r = {};
      for (const n of ['bodega', 'Higuera cocina', 'callejón baño', 'tejas dormitorios', 'piscina', 'fuente', 'merendero', 'tejas-3', 'jacuzzi']) {
        r[n] = A.abrirFoto(n) ? document.getElementById('visor-img').dataset.nombre : false; document.getElementById('visor').close();
      }
      return r;
    });
    ok('abrirFoto por nombre (casa, casa + estancia, sitio del jardín) y false si no hay', porNombre.bodega === 'bodega-1' && /^higuera-\d+$/.test(porNombre['Higuera cocina']) && /^callejon-\d+$/.test(porNombre['callejón baño']) && /^tejas-\d+$/.test(porNombre['tejas dormitorios']) && porNombre.piscina === 'piscina-cubierta' && porNombre.fuente === 'jardin-fuente' && porNombre.merendero === 'jardin-luces' && porNombre['tejas-3'] === 'tejas-3' && porNombre.jacuzzi === false, JSON.stringify(porNombre));
    const serie = await page.evaluate(async () => {
      const A = window.ALDEA; A.abrirFoto('tejas-1');
      document.getElementById('visor-sig').click(); const sig = document.getElementById('visor-img').dataset.nombre;
      document.getElementById('visor-ant').click(); document.getElementById('visor-ant').click(); const ant = document.getElementById('visor-img').dataset.nombre;
      const cuenta = document.getElementById('visor-cuenta').textContent;
      const n = document.querySelectorAll('[data-serie="tejas"] [data-foto]').length;
      document.getElementById('visor').close();
      A.abrirFoto('tejas-3'); await new Promise(r => setTimeout(r, 400));
      const w = document.getElementById('visor-img').getBoundingClientRect().width, gw = +document.querySelector('[data-foto="tejas-3"]').dataset.gw;
      document.getElementById('visor').close();
      return { sig, ant, cuenta, n, w: Math.round(w), gw };
    });
    ok('el visor pasa de foto dentro de la misma casa y la da a su tamaño (nunca más ancha que el original)', serie.sig === 'tejas-2' && /^tejas-\d+$/.test(serie.ant) && serie.cuenta.endsWith(`de ${serie.n}`) && serie.w <= serie.gw, JSON.stringify(serie));

    /* la piscina: se marca la estación de este mes */
    const est = await page.evaluate(() => { const m = new Date().getMonth() + 1; const a = [...document.querySelectorAll('.estacion.es-ahora')]; return { n: a.length, bien: a.length === 1 && a[0].dataset.meses.split(',').map(Number).includes(m) && !a[0].querySelector('.ahora-toca').hidden }; });
    ok('la piscina: se marca la estación que toca este mes (una sola)', est.bien, JSON.stringify(est));

    /* el simulador */
    const sim = await page.evaluate(() => {
      const R = window.ALDEA.reserva;
      const clave = d => d.toISOString().slice(0, 10);
      const dias = n => { const r = []; const d = new Date(); d.setHours(12); for (let i = 1; i < n; i++) { d.setDate(d.getDate() + 1); r.push(clave(d)); } return r; };
      const mas = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return clave(d); };
      const dia = k => new Date(k + 'T12:00:00').getDay();
      const out = {};
      // precios por noche
      const y = new Date().getFullYear() + 1;
      const martes = dias(330).find(k => dia(k) === 2 && R.tipo(k) === 'entre' && k.slice(5, 7) !== '08');
      const viernes = dias(330).find(k => dia(k) === 5 && R.tipo(k) === 'finde');
      out.precios = { tejasEntre: R.precio('tejas', martes), tejasFinde: R.precio('tejas', viernes), callejonEntre: R.precio('callejon', martes), callejonFinde: R.precio('callejon', viernes),
        tejasFestivo: R.precio('tejas', `${y}-12-07`), callejonFestivo: R.precio('callejon', `${y}-12-07`), palomarFestivo: R.precio('palomar', `${y}-12-07`), festivo: R.tipo(`${y}-12-07`) };
      out.minimos = { tejasAgosto: R.minimo('tejas', `${y}-08-03`, `${y}-08-05`), bodegaAgosto: R.minimo('bodega', `${y}-08-03`, `${y}-08-05`), higueraAgosto: R.minimo('higuera', `${y}-08-03`, `${y}-08-05`),
        palomarFinde: R.minimo('palomar', viernes, mas(viernes, 2)), palomarEntre: R.minimo('palomar', martes, mas(martes, 1)), callejonFestivo: R.minimo('callejon', `${y}-12-07`, `${y}-12-08`) };
      // dos noches entre semana en Las Tejas: 2 × 175
      R.elegirCasas(['tejas']);
      const libreEntre = dias(330).find(k => dia(k) === 2 && R.tipo(k) === 'entre' && R.tipo(mas(k, 1)) === 'entre' && k.slice(5, 7) !== '08' && R.tramoLibre(k, mas(k, 2)));
      R.fechas(libreEntre, mas(libreEntre, 2));
      out.entre = { a: libreEntre, total: document.querySelector('.motor-total b')?.textContent };
      // viernes y sábado en Las Tejas: 2 × 210
      const libreFinde = dias(330).find(k => dia(k) === 5 && R.tipo(k) === 'finde' && R.tipo(mas(k, 1)) === 'finde' && k.slice(5, 7) !== '08' && R.tramoLibre(k, mas(k, 2)));
      R.fechas(libreFinde, mas(libreFinde, 2));
      out.finde = { a: libreFinde, total: document.querySelector('.motor-total b')?.textContent };
      const mailto = decodeURIComponent(document.getElementById('motor-escribir').href);
      out.mailto = mailto; out.tel = document.getElementById('motor-llamar').getAttribute('href');
      // agosto: con menos noches del mínimo se niega y dice por qué
      let agosto = null;
      for (const c of ['tejas', 'bodega', 'higuera', 'callejon']) {
        R.elegirCasas([c]);
        const k = dias(400).find(x => x.slice(5, 7) === '08' && x.slice(8) < '25' && R.tramoLibre(x, mas(x, 2)));
        if (k) { const t = R.fechas(k, mas(k, 2)); agosto = { c, k, t, sinTotal: !document.querySelector('.motor-total') }; break; }
      }
      out.agosto = agosto;
      // capacidad: cuatro personas en El Callejón
      R.elegirCasas(['callejon']);
      const sel = document.getElementById('motor-personas'); sel.value = '4'; sel.dispatchEvent(new Event('change'));
      out.capacidad = document.getElementById('motor-resumen').textContent;
      // todas: hasta 24 plazas
      R.elegirCasas('todas'); out.plazas = R.plazas(); out.todas = R.casas().length;
      sel.value = '2'; sel.dispatchEvent(new Event('change'));
      R.elegirCasas(['tejas']);
      out.ocupado = !!document.querySelector('#motor-cal .es-ocupado');
      out.datos = !document.querySelector('#motor input[type="text"], #motor input[type="email"], #motor input[type="tel"], #motor textarea, form');
      return out;
    });
    const eur = t => +String(t || '').replace(/\D/g, '');
    ok('simulador: precios por noche de sus fichas (entre semana, viernes y sábado, festivo; Palomar en festivo al de fin de semana)',
      sim.precios.tejasEntre === 175 && sim.precios.tejasFinde === 210 && sim.precios.tejasFestivo === 280 && sim.precios.callejonEntre === 60 && sim.precios.callejonFinde === 75 && sim.precios.callejonFestivo === 90 && sim.precios.palomarFestivo === 160 && sim.precios.festivo === 'festivo', JSON.stringify(sim.precios));
    ok('simulador: entre semana, dos noches en Las Tejas = 350 €', eur(sim.entre.total) === 350, JSON.stringify(sim.entre));
    ok('simulador: viernes y sábado en Las Tejas = 420 €', eur(sim.finde.total) === 420, JSON.stringify(sim.finde));
    ok('simulador: mínimos publicados (agosto 6/5/5, El Palomar 3 en fin de semana y 2 entre semana, El Callejón 3 en festivo)',
      sim.minimos.tejasAgosto === 6 && sim.minimos.bodegaAgosto === 5 && sim.minimos.higueraAgosto === 5 && sim.minimos.palomarFinde === 3 && sim.minimos.palomarEntre === 2 && sim.minimos.callejonFestivo === 3, JSON.stringify(sim.minimos));
    if (sim.agosto) ok('simulador: en agosto, dos noches no llegan al mínimo y lo dice (sin total)', /mínimo de [56] noches en agosto/.test(sim.agosto.t) && sim.agosto.sinTotal, JSON.stringify(sim.agosto));
    else depende('simulador: ningún tramo libre de ejemplo en agosto para probar el rechazo (el mínimo se probó arriba)');
    ok('simulador: avisa si no cabéis (4 personas en El Callejón)', /No cabéis: sois 4 personas/.test(sim.capacidad), sim.capacidad.slice(0, 120));
    ok('simulador: «Todas» elige las cinco casas, 24 plazas', sim.todas === 5 && sim.plazas === 24, JSON.stringify({ todas: sim.todas, plazas: sim.plazas }));
    ok('simulador: «Escribir» lleva casas, fechas y personas ya escritas; «Llamar» a su teléfono', /^mailto:info@casaslaaldea\.es\?subject=Reserva en Casas La Aldea&body=Hola\. Me interesa reservar Las Tejas del \d+ de \w+ al \d+ de \w+ \(2 noches\), para 2 personas/.test(sim.mailto) && sim.tel === 'tel:+34670482527', sim.mailto.slice(0, 170));
    ok('simulador: hay noches ocupadas de ejemplo y no pide datos personales', sim.ocupado && sim.datos);
    ok('«Ver fechas» de una casa la deja elegida en el simulador', await page.evaluate(async () => {
      window.ALDEA.verCasa('higuera');
      document.querySelector('#casa-higuera a[data-casa="higuera"]').click();
      await new Promise(r => setTimeout(r, 50));
      const una = window.ALDEA.reserva.casas().join();
      document.querySelector('.grupo a[data-casa="todas"]').click();
      await new Promise(r => setTimeout(r, 50));
      const r = una === 'higuera' && window.ALDEA.reserva.casas().length === 5;
      window.ALDEA.reserva.elegirCasas(['tejas']); window.ALDEA.verCasa('tejas'); scrollTo(0, 0);
      return r;
    }));

    /* mapa bajo clic */
    ok('el mapa de Google no existe hasta pulsar', await page.evaluate(() => !document.querySelector('#mapa iframe')));
    await page.click('#mapa-boton');
    ok('al pulsar «Ver el mapa» aparece el iframe (sin API key)', await page.evaluate(() => /google\.com\/maps\?q=.*output=embed/.test(document.querySelector('#mapa iframe')?.src || '')));

    /* alrededor: la carretera con sus hitos */
    if (existe('data/distancias.json')) {
      const al = await page.evaluate(async () => {
        document.getElementById('alrededor').scrollIntoView(); await new Promise(r => setTimeout(r, 400));
        const hitos = [...document.querySelectorAll('#camino .hito')].map(h => h.getBoundingClientRect());
        let pisan = 0;
        for (let i = 0; i < hitos.length; i++) for (let j = i + 1; j < hitos.length; j++) { const a = hitos[i], b = hitos[j]; if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) pisan++; }
        const camino = document.getElementById('camino').getBoundingClientRect();
        const dentro = hitos.every(h => h.left >= camino.left - 1 && h.right <= camino.right + 1 && h.top >= camino.top - 1);
        return { sitios: document.querySelectorAll('#sitios .sitio').length, hitos: hitos.length, pisan, dentro, vacio: getComputedStyle(document.getElementById('carretera-vacia')).display, enlaces: document.querySelectorAll('#sitios a[href^="https://www.google.com/maps/dir/"]').length };
      });
      ok('Alrededor: los sitios de data/distancias.json, un hito por sitio, sin pisarse y dentro de la carretera', al.sitios >= 3 && al.hitos === al.sitios && !al.pisan && al.dentro && al.vacio === 'none' && al.enlaces === al.sitios, JSON.stringify(al));
    } else {
      depende('data/distancias.json aún no existe (de Sierra)');
      ok('Alrededor: sin datos, sale el estado vacío sin cifras inventadas', await page.evaluate(() => getComputedStyle(document.getElementById('carretera-vacia')).display !== 'none' && !document.querySelector('#sitios .sitio')));
    }

    /* la sierra: el hueco y su plan sin WebGL */
    ok('#sierra3d existe', await page.evaluate(() => !!document.getElementById('sierra3d')));
    await page.evaluate(() => document.getElementById('sierra').scrollIntoView());
    if (CON_SIERRA) {
      const estado = await page.waitForFunction(() => { const e = document.getElementById('sierra3d')?.dataset.estado; return e === 'plan-b' || e === '3d' || e === 'sin-datos' ? e : false; }, null, { timeout: 15000 }).then(h => h.jsonValue()).catch(() => null);
      const s = await page.evaluate(() => ({ oculta: document.getElementById('sierra3d').hidden, planb: !!document.querySelector('#sierra3d canvas.si-planb'), respaldo: getComputedStyle(document.querySelector('.sierra-respaldo')).display }));
      if (estado === 'plan-b') ok('Sierra sin WebGL: la figura queda en plan B y la foto de respaldo se esconde', !s.oculta && s.planb && s.respaldo === 'none', JSON.stringify({ estado, ...s }));
      else depende(`Sierra sin WebGL acaba en «${estado}»`, JSON.stringify(s));
      /* la figura va en la columna de la sección, centrada: alineada con su título por la izquierda y con el mismo margen a la derecha
         (sierra.css le quitaba el margin auto de .tres-d y quedaba pegada al borde izquierdo) */
      if (estado) {
        const al = await page.evaluate(() => { const f = document.getElementById('sierra3d').getBoundingClientRect(), t = document.getElementById('sierra-tit').getBoundingClientRect(), w = document.documentElement.clientWidth; return { izq: Math.round(f.left), titulo: Math.round(t.left), der: Math.round(w - f.right) }; });
        ok('Sierra: la figura alineada con su título y centrada en la columna', Math.abs(al.izq - al.titulo) <= 2 && Math.abs(al.izq - al.der) <= 2, JSON.stringify(al));
      }
    } else {
      await page.waitForTimeout(300);
      ok('sin el módulo de Sierra, se ve la foto de respaldo de la sierra', await page.evaluate(() => document.documentElement.classList.contains('sierra-ausente') && getComputedStyle(document.querySelector('.sierra-respaldo')).display !== 'none'));
    }

    /* el pie: el sello termina de dibujarse */
    await page.evaluate(() => document.getElementById('pie-sello').scrollIntoView());
    await page.waitForTimeout(400);
    ok('el pie cierra el objeto (el sello termina de dibujarse)', await page.evaluate(() => document.getElementById('pie-sello').classList.contains('cerrado')));

    /* el foco del teclado: el aro doble del sello */
    await page.evaluate(() => scrollTo(0, 0));
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    const foco = await page.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return { outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, aro: /,/.test(s.boxShadow) && s.boxShadow !== 'none', en: a.className || a.tagName }; });
    ok('foco del teclado: contorno de 2 px y el aro doble del sello', foco.outline && foco.aro, JSON.stringify(foco));

    await page.waitForTimeout(200);
    ok('sin errores en consola (de Web)', !errores.length, errores.slice(0, 4).join(' | '));
    if (erroresOtros.length) depende('errores o 404 de Sierra', [...new Set(erroresOtros)].slice(0, 5).join(' | '));
    ok('nada se guarda salvo el aviso de cookies', await page.evaluate(k => Object.keys(localStorage).every(x => x === k) && !document.cookie, CLAVE), await page.evaluate(() => Object.keys(localStorage).join(',')));
    ok('sin texto visible con rayas largas (— –)', !/[\u2014\u2013]/.test(await page.evaluate(() => document.body.innerText)));
    await ctx.close();
  }

  /* ---- 4. cookies: sale, se cierra, no vuelve; el mando sigue a la vista, sin pisarse con el aviso ---- */
  {
    const { ctx, page } = await abre(CON_MANDO ? '?revision' : '', { cookiesVistas: false });
    const v0 = await page.evaluate(() => getComputedStyle(document.getElementById('cookies')).display);
    if (CON_MANDO) {
      const pisan = () => page.evaluate(() => { const m = document.getElementById('mando'), c = document.getElementById('cookies'); const a = m.getBoundingClientRect(), b = c.getBoundingClientRect();
        return { visible: getComputedStyle(m).display !== 'none' && a.height > 0, solapan: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }; });
      const mc = await pisan();
      ok('1280: con el aviso de cookies a la vista, el mando se ve y no se pisan', mc.visible && !mc.solapan, JSON.stringify(mc));
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
      const mm = await pisan();
      ok('390×844: con el aviso de cookies, el mando sube encima y no se pisan', mm.visible && !mm.solapan, JSON.stringify(mm));
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(150);
    }
    await page.click('#cookies-ok');
    const v1 = await page.evaluate(k => ({ d: getComputedStyle(document.getElementById('cookies')).display, k: localStorage.getItem(k) }), CLAVE);
    if (CON_MANDO) ok('cerrado el aviso, el mando sigue', await page.evaluate(() => getComputedStyle(document.getElementById('mando')).display !== 'none'));
    await page.reload();
    const v2 = await page.evaluate(() => getComputedStyle(document.getElementById('cookies')).display);
    ok('aviso de cookies: sale, «Entendido» lo cierra de verdad, guarda la marca y no vuelve', v0 !== 'none' && v1.d === 'none' && v1.k === '1' && v2 === 'none', JSON.stringify({ v0, v1, v2 }));
    await ctx.close();
  }

  /* ---- 5. el mando: ?revision&portada=a|b sin salto; cambiar en vivo sin fugas ---- */
  if (CON_MANDO) {
    for (const p of ['a', 'b']) {
      const { ctx, page, pedidas, errores } = await abre(`?revision&portada=${p}`);
      ok(`?revision&portada=${p}: <html data-portada="${p}"> antes de pintar y enlaza css/portada-${p}.css`, await page.evaluate(p => window.__portadaAlCargar === p && document.getElementById('css-portada').getAttribute('href') === `css/portada-${p}.css`, p));
      ok(`?revision&portada=${p}: se monta, queda una sola portada y un h1`, await montada(page, p) && await unH1(page) === 1);
      const otra = p === 'a' ? 'b' : 'a';
      ok(`?revision&portada=${p} no descarga la ${otra.toUpperCase()}`, !pedidas.some(u => new RegExp(`portada-${otra}\\.js`).test(u)));
      if (p === 'a') {
        await page.waitForTimeout(300);
        const rojo = await page.evaluate(() => document.querySelector('.pa').rojoEnTexto());
        ok('A: ninguna amapola pisa el texto (píxeles rojos en la caja del texto)', rojo === 0, String(rojo));
      }
      if (p === 'b') ok('B: la luz de ahora decidida en el <head> (html.luz-*) y la foto con esa luz', await page.evaluate(() => { const m = ['dia', 'tarde', 'noche'].find(x => document.documentElement.classList.contains('luz-' + x)); const s = document.querySelector('.pb-foto').currentSrc; return !!m && (m === 'dia' ? /aldea-aire-2-(1280|2048)/.test(s) : s.includes('-' + m + '-')); }));
      const m = await page.evaluate(() => { const e = document.getElementById('mando'), r = e.getBoundingClientRect(); return { l: Math.round(r.left), b: Math.round(innerHeight - r.bottom), t: e.innerText.replace(/\s+/g, ' ').trim(), pulsado: e.querySelector('[aria-pressed="true"]')?.dataset.portada }; });
      ok(`el mando: pastilla abajo a la izquierda con las tres, la ${p.toUpperCase()} marcada`, m.l <= 16 && m.b <= 16 && /Amapolas/.test(m.t) && /La luz de ahora/.test(m.t) && /Agua templada/.test(m.t) && m.pulsado === p, JSON.stringify(m));
      if (p === 'b') {
        const fugas = [];
        const orden = ['c', 'a', 'b', 'c', 'b', 'a', 'c', 'a', 'b', 'c'];
        for (const n of orden) {
          await page.click(`#mando [data-portada="${n}"]`);
          if (!(await montada(page, n))) { fugas.push(`no monta ${n}`); break; }
          const inv = await page.evaluate(() => window.ALDEA.portadas.inventario());
          const otras = Object.keys(inv).filter(k => k !== n);
          if (otras.length) fugas.push(`${n}: sigue viva ${otras.join(',')} ${JSON.stringify(inv)}`);
          if ((await unH1(page)) !== 1) fugas.push(`${n}: ${await unH1(page)} h1`);
          const url = page.url();
          if (n === 'c' ? /portada=/.test(url) : !url.includes('portada=' + n)) fugas.push(`${n}: la URL no la lleva (${url})`);
        }
        ok('cambiar de portada 10 veces: nada vivo de la anterior (inventario), un h1 y la elección en la URL', !fugas.length, fugas.slice(0, 3).join(' | '));
      }
      ok(`sin errores en consola con el mando (portada ${p.toUpperCase()})`, !errores.length, errores.slice(0, 3).join(' | '));
      await ctx.close();
    }
  }

  /* ---- 6. con movimiento: la lente de B cubre la pantalla y las apariciones acaban a la vista ---- */
  if (PORTADAS.includes('b') && (CON_MANDO || PRIMERA === 'b')) {
    const malas = [];
    for (const [ancho, alto] of [[390, 844], [1280, 800]]) {
      const { ctx, page } = await abre(CON_MANDO ? '?revision&portada=b' : '', { ancho, alto, mov: true, movil: ancho < 500 });
      await montada(page, 'b');
      for (const q of [.55, .7, .85, 1]) {
        const r = await page.evaluate(async q => {
          const s = document.getElementById('portada'); scrollTo(0, (s.offsetHeight - innerHeight) * q);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const pb = document.querySelector('.pb'); return pb.lenteCubre();
        }, q);
        if (!r) malas.push(`${ancho}×${alto} al ${Math.round(q * 100)} %`);
      }
      await ctx.close();
    }
    ok('B: la foto de la lente cubre siempre la pantalla (390 y 1280, al bajar)', !malas.length, malas.join(' | '));
  }
  {
    const { ctx, page } = await abre('', { ancho: 1280, alto: 800, mov: true });
    const n = await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      scrollTo(0, document.documentElement.scrollHeight);
      await new Promise(r => setTimeout(r, 3600));
      const quedan = [...document.querySelectorAll('.aparece')].filter(e => +getComputedStyle(e).opacity < 0.99).length;
      return { quedan, pie: document.getElementById('pie-sello').classList.contains('cerrado'), rojo: +getComputedStyle(document.querySelector('.pie-rojo')).opacity };
    });
    ok('con movimiento: todo lo que «aparece» acaba a la vista y el sello del pie termina con sus amapolas en rojo', n.quedan === 0 && n.pie && n.rojo > 0.5, JSON.stringify(n));
    await ctx.close();
  }

  /* ---- 7. móvil: mando pequeño que no tapa, menú, visor con el dedo, calendario ---- */
  for (const [ancho, alto] of [[390, 844], [360, 640]]) {
    const { ctx, page, errores } = await abre(CON_MANDO ? '?revision' : '', { ancho, alto, movil: true });
    await montada(page, PRIMERA);
    ok(`${ancho}×${alto}: sin desbordar en horizontal`, await desborda(page) <= 0, String(await desborda(page)));
    if (CON_MANDO) {
      const m = await page.evaluate(() => {
        const e = document.getElementById('mando'), r = e.getBoundingClientRect();
        const bs = [...e.querySelectorAll('button')].map(b => b.getBoundingClientRect());
        const tapa = [];
        for (const el of document.querySelectorAll('#portada a, #portada button, #portada h1, #portada p, .cab a, .cab button')) {
          const q = el.getBoundingClientRect(); if (!q.width || !q.height) continue;
          const s = getComputedStyle(el); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
          if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) tapa.push((el.textContent || el.tagName).trim().slice(0, 30));
        }
        return { alto: Math.round(r.height), filas: new Set(bs.map(b => Math.round(b.top))).size, botonAlto: Math.round(bs[0].height), ancho: Math.round(r.width), cabe: r.right <= innerWidth, tapa };
      });
      ok(`${ancho}×${alto}: el mando es una fila de tres botones de 32-36 px, sin panel`, m.filas === 1 && m.botonAlto >= 32 && m.botonAlto <= 36 && m.alto <= 42 && m.cabe, JSON.stringify(m));
      ok(`${ancho}×${alto}: el mando no tapa botones ni texto de la portada`, !m.tapa.length, m.tapa.join(' | '));
    }
    // menú móvil
    await page.click('#menu-boton');
    await page.waitForTimeout(120);
    const abierto = await page.evaluate(() => ({ exp: document.getElementById('menu-boton').getAttribute('aria-expanded'), vis: getComputedStyle(document.getElementById('menu')).visibility }));
    await page.click('#menu-boton');
    const cerrado = await page.evaluate(() => document.getElementById('menu-boton').getAttribute('aria-expanded'));
    await page.click('#menu-boton');
    await page.click('#menu a[href="#alrededor"]');
    await page.waitForFunction(() => new Promise(r => { const y0 = document.getElementById('alrededor').getBoundingClientRect().top; setTimeout(() => r(Math.abs(document.getElementById('alrededor').getBoundingClientRect().top - y0) < 1), 150); }), null, { timeout: 4000 }).catch(() => {});
    const tras = await page.evaluate(() => ({ exp: document.getElementById('menu-boton').getAttribute('aria-expanded'), y: Math.round(document.getElementById('alrededor').getBoundingClientRect().top) }));
    ok(`${ancho}×${alto}: menú móvil abre, cierra con su botón y al elegir una sección (aria-expanded)`, abierto.exp === 'true' && abierto.vis === 'visible' && cerrado === 'false' && tras.exp === 'false' && Math.abs(tras.y) < 120, JSON.stringify({ abierto, cerrado, tras }));
    // visor con el dedo
    const fotos = await page.$$eval('[data-foto]', b => b.map(x => ({ n: x.dataset.foto, casa: x.closest('.casa')?.dataset.casa || null })));
    const malas = [];
    for (const { n, casa } of (ancho === 390 ? fotos : fotos.filter((f, i) => i % 9 === 0))) {
      if (casa) await page.evaluate(c => window.ALDEA.verCasa(c), casa);
      await page.locator(`[data-foto="${n}"]`).scrollIntoViewIfNeeded();
      await page.tap(`[data-foto="${n}"]`);
      const v = await page.evaluate(() => document.getElementById('visor-img').dataset.nombre);
      if (v !== n) malas.push(`${n}→${v}`);
      await page.tap('#visor-cerrar');
    }
    ok(`${ancho}×${alto}: cada miniatura tocada abre su foto`, !malas.length, malas.slice(0, 5).join(' '));
    const sig = await page.evaluate(() => { window.ALDEA.abrirFoto('bodega-1'); const b = document.getElementById('visor-sig').getBoundingClientRect(); const r = []; for (const f of [.25, .5, .75]) { const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * f); r.push(!!e?.closest('#visor-sig')); } return r; });
    await page.tap('#visor-sig');
    const tras2 = await page.evaluate(() => document.getElementById('visor-img').dataset.nombre);
    ok(`${ancho}×${alto}: el botón «siguiente» del visor no lo tapa nada y pasa a la siguiente de la casa`, sig.every(Boolean) && tras2 === 'bodega-2', JSON.stringify({ sig, tras2 }));
    await page.tap('#visor-cerrar');
    const cal = await page.evaluate(() => { const b = document.querySelector('.cal-dia').getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    ok(`${ancho}×${alto}: los días del calendario miden ≥ 40 px`, cal.w >= 40 && cal.h >= 40, JSON.stringify(cal));
    ok(`${ancho}×${alto}: sin errores (de Web)`, !errores.length, errores.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ---- 8. movimiento reducido: todo a la vista desde el principio; ?sin-3d ---- */
  {
    const { ctx, page } = await abre('?sin-3d');
    const r = await page.evaluate(() => ({ ocultos: [...document.querySelectorAll('.aparece')].filter(e => +getComputedStyle(e).opacity < 0.99).length, clase: document.documentElement.classList.contains('sin-3d'), sin3d: window.ALDEA.sin3d, sello: +getComputedStyle(document.querySelector('.pie-rojo')).opacity }));
    ok('movimiento reducido: nada escondido esperando una animación (el sello del pie, ya completo)', r.ocultos === 0 && r.sello > 0.5, JSON.stringify(r));
    ok('?sin-3d: html.sin-3d y window.ALDEA.sin3d', r.clase && r.sin3d === true, JSON.stringify(r));
    await ctx.close();
  }

  /* ---- 9. las legales y la 404 ---- */
  {
    const { ctx, page, errores } = await abre('aviso-legal.html');
    for (const p of [...LEGALES, 'no-existe']) {
      for (const ancho of [1280, 360]) {
        await page.setViewportSize({ width: ancho, height: 800 });
        await page.goto(BASE + p);
        const t = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, d: document.documentElement.scrollWidth - innerWidth }));
        if (t.h1 !== 1 || t.d > 0) errores.push(`${p} (${ancho}): ${JSON.stringify(t)}`);
      }
    }
    const sin404 = errores.filter(e => !/^404 no-existe$/.test(e)); errores.length = 0; errores.push(...sin404);
    ok('legales y 404: un h1, sin desbordar (1280 y 360) y sin errores', !errores.length, errores.slice(0, 3).join(' | '));
    ok('privacidad y cookies dicen lo de Open-Meteo y el mapa bajo clic', /Open-Meteo/.test(lee('privacidad.html')) && /Open-Meteo/.test(lee('cookies.html')) && /Ver el mapa/.test(lee('privacidad.html')));
    await ctx.close();
  }

  /* ---- 10. rendimiento en un móvil de gama media (CPU ×4), sin WebGL ---- */
  if (!process.env.SIN_RENDIMIENTO) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'no-preference', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(k => { try { localStorage.setItem(k, '1'); } catch { /* */ } }, CLAVE);
    await ctx.addInitScript(() => {
      window.__lcp = 0; window.__lcpEl = ''; window.__largas = 0; window.__largasMs = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = e.element ? (e.element.className || e.element.tagName) : ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__largas++; window.__largasMs += e.duration; } }).observe({ type: 'longtask', buffered: true });
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const inp = await page.evaluate(() => new Promise(r => { const b = document.querySelector('.aldea [data-foto]'); const t0 = performance.now(); b.click(); requestAnimationFrame(() => setTimeout(() => r(performance.now() - t0), 0)); }));
    const m = await page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, largas: window.__largas, largasMs: Math.round(window.__largasMs) }));
    nota(`rendimiento (390×844, CPU ×4, sin WebGL, portada ${PRIMERA.toUpperCase()}): LCP ${m.lcp} ms (${m.el}) · ${m.largas} tareas largas (${m.largasMs} ms) · abrir el visor ${Math.round(inp)} ms`);
    ok('LCP < 2,5 s en móvil de gama media (CPU ×4)', m.lcp > 0 && m.lcp < 2500, `${m.lcp} ms`);
    ok('abrir el visor responde en < 200 ms (CPU ×4)', inp < 200, `${Math.round(inp)} ms`);
    await ctx.close();
  }
} finally {
  await browser.close();
  servidor.close();
}
console.log(`\n${pasan} pasan · ${fallos} fallan`);
process.exit(fallos ? 1 : 0);
