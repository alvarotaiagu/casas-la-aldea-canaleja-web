/* ------------------------------------------------------------------
   «Canaleja en su sierra» · prueba de los datos, sin navegador ni WebGL
   (agente Sierra). Lee lo mismo que la web (data/sierra*.json,
   data/distancias.json, img/sierra/*.bin) con las mismas funciones
   (js/sierra/datos.js y sol.js) y mira que cuadra con la realidad:

     node --no-warnings scripts/sierra-prueba.mjs

   La escena 3D se prueba aparte, con un renderizador falso
   (scripts/sierra-escena-falsa.mjs), y se mira con la vista previa por
   software (scripts/sierra-previa.mjs). Sale con código 1 si algo falla.
   ------------------------------------------------------------------ */
import { readFileSync, existsSync, statSync, readdirSync, createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { createRequire } from 'node:module';
import http from 'node:http';
import * as D from '../js/sierra/datos.js';
import * as S from '../js/sierra/sol.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const lee = f => JSON.parse(readFileSync(join(RAIZ, f), 'utf8'));
let bien = 0, mal = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  bien  ' + txt); } else { mal++; console.log('  MAL   ' + txt); } };
const km = (a, b) => { // haversine, km
  const r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
};

const meta = lee('data/sierra.json'), hz = lee('data/sierra-horizonte.json'), dist = lee('data/distancias.json'), cam = lee('data/sierra-camino.json');

/* ---------- 1. los ficheros del relieve ---------- */
console.log('Relieve y ortofoto (img/sierra/)');
const bytes = { e: 0, m: 0 }, rej = { e: [], m: [] };
for (const k of ['c', 'd', 'g']) {
  const C = meta.cajas[k];
  for (const q of ['e', 'm']) {
    const I = C[q], fb = join(RAIZ, 'img/sierra', I.bin), fo = join(RAIZ, 'img/sierra', I.orto);
    const tam = existsSync(fb) ? statSync(fb).size : -1;
    ok(tam === I.nx * I.nz * 2, `${I.bin}: ${I.nx}×${I.nz} cotas (${tam} bytes)`);
    ok(existsSync(fo), `${I.orto} existe`);
    bytes[q] += Math.max(0, tam) + (existsSync(fo) ? statSync(fo).size : 0);
    const buf = readFileSync(fb), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const G = D.rejilla(C.caja, I, ab);
    let mn = 1e9, mx = -1e9; for (const v of G.h) { if (v < mn) mn = v; if (v > mx) mx = v; }
    ok(mn / 10 > 400 && mx / 10 < 2100, `${I.bin}: cotas de ${(mn / 10).toFixed(0)} a ${(mx / 10).toFixed(0)} m (la sierra de Alcaraz no pasa de 1.800)`);
    rej[q].push(G);
  }
}
ok(bytes.e < 4.5e6, `peso en escritorio: ${(bytes.e / 1e6).toFixed(2)} MB (< 4,5)`);
ok(bytes.m < 1.8e6, `peso en el móvil: ${(bytes.m / 1e6).toFixed(2)} MB (< 1,8)`);
const H = D.funcionAltura(rej.e).alturaEn, Hm = D.funcionAltura(rej.m).alturaEn;
ok(Math.abs(H(0, 0) - meta.casa.suelo) < 3, `la piscina, a ${H(0, 0).toFixed(1)} m (data: ${meta.casa.suelo})`);
ok(Math.abs(Hm(0, 0) - H(0, 0)) < 3, `el móvil pone la piscina a ${Hm(0, 0).toFixed(1)} m (escritorio ${H(0, 0).toFixed(1)})`);
// los bordes entre rejillas: la fina y la gruesa dicen lo mismo en la costura
for (const [a, b, n] of [[0, 1, 'c→d'], [1, 2, 'd→g']]) {
  const A = rej.e[a], B = rej.e[b]; let peor = 0;
  for (let t = 0; t < 1; t += .02) {
    const x = A.x0 + 3 * A.paso + (A.x1 - A.x0 - 6 * A.paso) * t, z = A.z0 + 3 * A.paso;
    const fa = D.funcionAltura([A]).alturaEn(x, z), fb = D.funcionAltura([B]).alturaEn(x, z);
    peor = Math.max(peor, Math.abs(fa - fb));
  }
  ok(peor < (b === 2 ? 40 : 12), `costura ${n}: la mayor diferencia es ${peor.toFixed(1)} m`);
}

/* ---------- 2. dónde están las casas ---------- */
console.log('Las casas (Catastro y PNOA, ver SIERRA.md)');
const piscina = { lat: meta.casa.lat, lon: meta.casa.lon };
ok(meta.casa.parcela.rc === '0737101WH4803N', `parcela catastral de Calle El Rollo, 10: ${meta.casa.parcela.rc}`);
const dParcela = km(piscina, meta.casa.parcela) * 1000, dPin = km(piscina, meta.casa.pinWeb) * 1000;
ok(dParcela < 40, `la piscina queda a ${dParcela.toFixed(0)} m del centro de la parcela (dentro de sus 1.070 m²)`);
ok(dPin > 150, `el pin de su web queda a ${dPin.toFixed(0)} m, en otra parcela (por eso no se usa)`);
ok(S.LAT === meta.casa.lat && S.LON === meta.casa.lon, 'sol.js calcula el sol en la piscina, no en el pin de la web');

/* ---------- 3. los montes y los pueblos ---------- */
console.log('Montes y pueblos (OSM, comprobados en el NGBE del IGN)');
for (const p of meta.picos) {
  const h = H(p.x, p.z);
  ok(p.osm && p.ngbe && Math.abs(h - p.ele) <= 30, `${p.nombre} ${p.ele} m: el MDT da ${h.toFixed(0)} m; NGBE «${p.ngbe}» a ${p.ngbeM} m`);
}
const g = meta.cajas.g.caja;
for (const l of meta.lugares) ok(l.x > g[0] && l.x < g[2] && l.z > g[1] && l.z < g[3], `${l.nombre} (${l.tipo}) dentro del relieve, a ${l.km} km`);
ok(meta.descartes.length >= 1 && meta.descartes.every(d => d.motivo), `descartados con su motivo: ${meta.descartes.map(d => d.nombre).join(', ')}`);

/* ---------- 4. el camino a Alcaraz ---------- */
console.log('El camino a Alcaraz (OSRM)');
const C = D.camino(meta);
const ini = C.punto(0), fin = C.punto(C.L);
ok(Math.hypot(ini[0], ini[1]) < 30, `empieza a ${Math.hypot(ini[0], ini[1]).toFixed(0)} m de la piscina`);
const alcaraz = dist.sitios.find(s => s.nombre.startsWith('Alcaraz'));
const finGeo = { lon: cam.lonlat[cam.lonlat.length - 1][0], lat: cam.lonlat[cam.lonlat.length - 1][1] };
ok(km(finGeo, alcaraz) * 1000 < 150, `acaba a ${(km(finGeo, alcaraz) * 1000).toFixed(0)} m de la plaza Mayor de Alcaraz`);
ok(Math.abs(C.L / 1000 - meta.camino.km) / meta.camino.km < .03, `largo remuestreado ${(C.L / 1000).toFixed(2)} km; OSRM ${meta.camino.km} km`);
const sumaCarr = meta.camino.carreteras.reduce((a, c) => a + c.km, 0);
ok(Math.abs(sumaCarr - meta.camino.km) < .15, `las carreteras suman ${sumaCarr.toFixed(2)} km: ${meta.camino.carreteras.map(c => c.nombre).join(' → ')}`);
let saltoMax = 0;
for (let i = 1; i < C.n; i++) saltoMax = Math.max(saltoMax, Math.hypot(meta.camino.xz[i * 2] - meta.camino.xz[i * 2 - 2], meta.camino.xz[i * 2 + 1] - meta.camino.xz[i * 2 - 1]));
ok(saltoMax < 12, `sin saltos en el trazado (el mayor, ${saltoMax.toFixed(1)} m entre puntos)`);
const recta = km(piscina, alcaraz);
ok(C.L / 1000 > recta && C.L / 1000 < recta * 1.8, `por carretera ${(C.L / 1000).toFixed(1)} km; en línea recta ${recta.toFixed(1)} km`);

/* ---------- 5. las cámaras ---------- */
console.log('Cámaras (las mismas cuentas que la escena)');
const pa = D.poseAldea(meta, H);
ok(pa.pos[1] - H(pa.pos[0], pa.pos[2]) > 20, `desde la aldea, a ${(pa.pos[1] - H(pa.pos[0], pa.pos[2])).toFixed(0)} m sobre el suelo, rumbo ${pa.rumbo}° (${D.rumboTexto(pa.rumbo)})`);
const alm = meta.picos.find(p => p.nombre === 'Almenara');
ok(D.seVe(pa.pos, alm.x, alm.y, alm.z, H), 'desde la aldea se ve la Almenara');
ok(D.seVe(pa.pos, 0, H(0, 0) + 3, 0, H), 'desde la aldea se ven las casas');
let rozaMin = 1e9, giroMax = 0, ant = null;
for (let t = 0; t <= 1.0001; t += .005) {
  const p = D.poseCamino(meta, H, Math.min(1, t), C);
  rozaMin = Math.min(rozaMin, p.pos[1] - H(p.pos[0], p.pos[2]));
  if (ant) giroMax = Math.max(giroMax, Math.abs(((p.rumbo - ant.rumbo + 540) % 360) - 180));
  ant = p;
}
ok(rozaMin > 30, `el camino va siempre por encima del suelo (lo más bajo, ${rozaMin.toFixed(0)} m)`);
ok(giroMax < 12, `el rumbo del camino no da tirones (el mayor giro entre dos de 200 muestras, ${giroMax.toFixed(1)}°; la escena lo suaviza más)`);
const pf = D.poseCamino(meta, H, 1, C);
ok(D.seVe(pf.pos, alm.x, alm.y, alm.z, H), `al llegar a Alcaraz, la cámara sube a ${(pf.pos[1] - H(pf.pos[0], pf.pos[2])).toFixed(0)} m y ve la Almenara`);
let arribaMin = 1e9;
for (let r = 0; r < 360; r += 15) { const p = D.poseArriba(meta, r, H); arribaMin = Math.min(arribaMin, p.pos[1] - H(p.pos[0], p.pos[2])); }
ok(arribaMin > 250, `desde arriba, la órbita va a ${arribaMin.toFixed(0)} m o más sobre el suelo`);

/* ---------- 6. el horizonte del plan B ---------- */
console.log('El horizonte desde la piscina (plan B)');
const n = Math.round(360 / hz.paso);
ok(hz.capas.length === 3 && hz.capas.every(c => c.length === n), `3 capas de ${n} acimuts (cada ${hz.paso}°)`);
const maxEn = (a, b) => { let m = -90; for (let az = a; az <= b; az += hz.paso) m = Math.max(m, D.horizonteEn(hz, az)); return m; };
ok(maxEn(150, 200) > 1 && maxEn(150, 200) < 4, `al sur, la sierra asoma ${maxEn(150, 200).toFixed(2)}° sobre el horizonte`);
ok(maxEn(0, 90) > 5, `al norte y al este, el cerro de la aldea tapa hasta ${maxEn(0, 90).toFixed(1)}°`);
for (const r of hz.rotulos.filter(r => r.desdeAldea && r.ele).slice(0, 6)) {
  const e = D.horizonteEn(hz, r.rumbo);
  ok(Math.abs(e - r.elev) < .6, `${r.nombre}: rótulo a ${r.elev}°, la línea dibujada a ${e.toFixed(2)}° en ${r.rumbo}°`);
}

/* ---------- 7. el sol de ahora ---------- */
console.log('El sol (SunCalc, hora de Madrid)');
const inv = S.horasDe({ y: 2026, m: 12, d: 21 }), ver = S.horasDe({ y: 2026, m: 6, d: 21 });
ok(inv.sale > 8 * 60 + 15 && inv.sale < 8 * 60 + 45 && inv.pone > 17 * 60 + 40 && inv.pone < 18 * 60 + 10, `21 de diciembre: sale ${S.hhmm(inv.sale)}, se pone ${S.hhmm(inv.pone)}`);
ok(ver.sale > 6 * 60 + 40 && ver.sale < 7 * 60 + 10 && ver.pone > 21 * 60 + 25 && ver.pone < 21 * 60 + 55, `21 de junio: sale ${S.hhmm(ver.sale)}, se pone ${S.hhmm(ver.pone)}`);
const mon = S.horasMonte({ y: 2026, m: 12, d: 21 }, az => D.horizonteEn(hz, az));
ok(mon.asoma > inv.sale && mon.esconde < inv.pone, `con los montes: asoma ${S.hhmm(mon.asoma)} y se esconde ${S.hhmm(mon.esconde)}`);

/* ---------- 8. distancias para «Alrededor» ---------- */
console.log('data/distancias.json (OSRM)');
ok(dist.desde && Array.isArray(dist.sitios) && dist.fuente, 'formato { desde, sitios, fuente }');
const campos = ['nombre', 'tipo', 'km', 'minutos', 'lat', 'lon', 'fuente'];
const crudos = readdirSync(join(RAIZ, 'ref/raw')).filter(f => f.startsWith('sierra-osrm-'));
let previo = 0;
for (const s of dist.sitios) {
  const r = km(piscina, s);
  ok(campos.every(c => s[c] != null) && s.km >= r && s.km < r * 2.6 && s.km >= previo,
    `${s.nombre}: ${s.km} km y ${s.minutos} min (en recta ${r.toFixed(1)} km; ${(s.km / (s.minutos / 60)).toFixed(0)} km/h)`);
  previo = s.km;
}
ok(crudos.length >= dist.sitios.length, `${crudos.length} respuestas de OSRM guardadas en ref/raw/`);
ok(!existsSync(join(RAIZ, 'data/rutas.json')), 'sin data/rutas.json: no hay datos oficiales de la ruta de Los Batanes y La Molata (ver SIERRA.md)');

/* ---------- 9. lo prohibido en el código de Sierra ---------- */
console.log('Código (js/sierra, css/sierra.css)');
const codigo = ['arranque', 'escena', 'datos', 'sol', 'luz', 'planb'].map(f => readFileSync(join(RAIZ, `js/sierra/${f}.js`), 'utf8')).join('\n');
const css = readFileSync(join(RAIZ, 'css/sierra.css'), 'utf8');
ok(!/\b\d+(\.\d+)?(s|d|l)?vh\b/.test(css), 'sin alturas en vh/svh en sierra.css');
ok(/touch-action:\s*pan-y/.test(css), 'touch-action: pan-y en el lienzo');
ok(!/transmission|RectAreaLight|UnrealBloom|EffectComposer/.test(codigo), 'sin transmission, RectAreaLight ni bloom');
ok(/import\(['"]\.\/escena\.js/.test(codigo) || /import\(/.test(readFileSync(join(RAIZ, 'js/sierra/arranque.js'), 'utf8')), 'Three.js se carga con import() dinámico desde arranque.js');
ok(!/^import .*three/m.test(readFileSync(join(RAIZ, 'js/sierra/arranque.js'), 'utf8')), 'arranque.js no importa Three.js de entrada');

if (process.argv.includes('navegador')) await navegador();
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);

/* ---------- 10. el plan B en un navegador SIN WebGL (solo con «navegador»; una prueba a la vez) ----------
   node --no-warnings scripts/sierra-prueba.mjs navegador
   Usa index.html si ya carga js/sierra/arranque.js; si no, ref/sierra-prueba/planb.html. */
async function navegador() {
  console.log('Navegador (sin WebGL: el plan B)');
  let chromium;
  for (const desde of [join(RAIZ, 'x.js'), 'C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/']) {
    try { ({ chromium } = createRequire(desde)('playwright')); break; } catch { /* siguiente */ }
  }
  if (!chromium) { ok(false, 'playwright no está'); return; }
  const conIndex = readFileSync(join(RAIZ, 'index.html'), 'utf8').includes('js/sierra/arranque.js');
  const pagina = conIndex ? '/index.html' : '/ref/sierra-prueba/planb.html';
  console.log(`  (página: ${pagina})`);
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png' };
  const pedidos = [];
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); pedidos.push(u);
    const f = join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
    if (!f.startsWith(RAIZ) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': tipos[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(r);
  });
  let puerto = 9052;
  for (;;) { try { await new Promise((bien1, mal1) => { srv.once('error', mal1); srv.listen(puerto, '127.0.0.1', bien1); }); break; } catch { puerto++; } }
  const nav = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2', '--disable-gpu'] });
  try {
    for (const [nombre, vp, q] of [['escritorio, sin WebGL', { width: 1280, height: 800 }, '?fecha=2026-12-21&hora=17:30'], ['móvil, ?sin-3d', { width: 390, height: 844 }, '?sin-3d&fecha=2026-12-21&hora=17:30']]) {
      const ctx = await nav.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => { try { localStorage.setItem('aldea-cookies-vistas', '1'); } catch (e) { /* */ } });
      const p = await ctx.newPage();
      const errores = [];
      p.on('pageerror', e => errores.push(e.message));
      p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
      pedidos.length = 0;
      await p.goto(`http://127.0.0.1:${puerto}${pagina}${q}`, { waitUntil: 'load' });
      await p.evaluate(() => document.getElementById('sierra3d')?.scrollIntoView({ block: 'center' }));
      const est = await p.waitForFunction(() => { const e = document.getElementById('sierra3d')?.dataset.estado; return e === 'plan-b' || e === '3d' ? e : false; }, null, { timeout: 15000 }).then(h => h.jsonValue()).catch(() => null);
      ok(est === 'plan-b', `${nombre}: la figura queda en plan B (${est})`);
      const r = await p.evaluate(() => {
        const f = document.getElementById('sierra3d'), c = f.querySelector('canvas.si-planb');
        if (!c) return null;
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const colores = new Set(); for (let i = 0; i < d.length; i += 4 * 997) colores.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4);
        const caja = c.getBoundingClientRect(), barra = f.querySelector('.si-barra').getBoundingClientRect();
        return { w: caja.width, h: caja.height, colores: colores.size, oculta: f.hidden, motivo: f.dataset.motivo,
          modos: getComputedStyle(f.querySelector('.si-modos')).display, desc: f.querySelector('.si-desc').textContent,
          sol: f.querySelector('.si-sol').textContent, nota: !f.querySelector('.si-nota-planb').hidden,
          estado: f.querySelector('.si-estado').textContent, barraDentro: barra.right <= innerWidth + 1 && barra.left >= -1,
          ancho: document.documentElement.scrollWidth <= innerWidth };
      });
      ok(r && !r.oculta && r.w > 200 && r.h > 200, `${nombre}: lienzo del plan B ${r && Math.round(r.w)}×${r && Math.round(r.h)} (motivo: ${r && r.motivo})`);
      ok(r && r.colores > 12, `${nombre}: el plan B está pintado (${r && r.colores} colores)`);
      ok(r && r.modos === 'none', `${nombre}: sin los botones del 3D en el plan B`);
      ok(r && r.nota, `${nombre}: la nota «la altura va al doble» está a la vista`);
      ok(r && /Almenara/.test(r.desc), `${nombre}: el texto dice lo que se ve («${r && r.desc.slice(0, 90)}…»)`);
      ok(r && /asoma .* \d\d:\d\d/.test(r.sol), `${nombre}: «${r && r.sol}»`);
      ok(r && /17:30/.test(r.estado), `${nombre}: la hora pedida («${r && r.estado.trim()}»)`);
      ok(r && r.barraDentro && r.ancho, `${nombre}: la barra cabe a lo ancho y la página no desborda`);
      ok(!pedidos.some(u => /three\.module|escena\.js|img\/sierra\//.test(u)), `${nombre}: no se descarga Three.js ni el relieve 3D`);
      const antes = await p.evaluate(() => document.querySelector('canvas.si-planb').toDataURL().length);
      const b = await p.locator('canvas.si-planb').boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 - 160, b.y + b.height / 2, { steps: 4 }); await p.mouse.up();
      await p.waitForFunction(a => document.querySelector('canvas.si-planb').toDataURL().length !== a, antes, { timeout: 2000 }).catch(() => null);
      const despues = await p.evaluate(() => document.querySelector('canvas.si-planb').toDataURL().length);
      ok(antes !== despues, `${nombre}: arrastrar gira el horizonte`);
      await p.evaluate(() => { const i = document.querySelector('.si-hora input'); i.value = '1320'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      const noche = await p.evaluate(() => document.querySelector('.si-estado').textContent);
      ok(/22:00/.test(noche) && /noche/i.test(noche), `${nombre}: a las 22:00 es de noche («${noche.trim()}»)`);
      if (!conIndex) await p.screenshot({ path: join(RAIZ, `ref/sierra-prueba/planb-${vp.width}.png`) });
      const propios = errores.filter(e => /sierra|planb|arranque/i.test(e));
      ok(!propios.length, `${nombre}: sin errores de Sierra en la consola${propios.length ? ': ' + propios.join(' | ') : ''}`);
      await ctx.close();
    }
  } finally {
    await nav.close();
    srv.close();
  }
}
