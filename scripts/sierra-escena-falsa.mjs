// La escena 3D de «Canaleja en su sierra» en Node con un renderer FALSO (agente Sierra): ejecuta js/sierra/escena.js de
// verdad (mallas de las tres cajas, cinta del camino, cielo, luces, rótulos, gesto, el recorrido a Alcaraz, «Desde
// arriba», hora, desmontar) sin WebGL ni navegador. Cambia solo WebGLRenderer y TextureLoader de Three.js por unos de
// mentira (gancho de módulos de Node) y pone un DOM mínimo. Caza errores de ejecución y comprueba la lógica (también
// que la luz no se mueva nunca sin rehacer la sombra en el mismo fotograma); NO dice cómo se ve.
// Uso: node scripts/sierra-escena-falsa.mjs        (sale con código 1 si algo falla)
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tresURL = pathToFileURL(path.join(R, 'js/sierra/vendor/three.module.min.js')).href;
let fallos = 0, bien = 0;
const ok = (c, msg) => { if (c) { bien++; console.log('  ok   ' + msg); } else { fallos++; console.log('  MAL  ' + msg); } };

// ---- Three.js con renderer y cargador de texturas falsos (solo para los módulos de js/sierra/)
const falso = `export * from '${tresURL}';
import * as T from '${tresURL}';
export const pintados = { n: 0, sombras: 0, desfases: 0 };
export class WebGLRenderer {
  constructor() { this.domElement = globalThis.document.createElement('canvas'); this.shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.toneMappingExposure = 1; this.pr = 1; this.tam = [0, 0]; this.luzAnt = null; }
  setPixelRatio(p) { this.pr = p; } setSize(w, h) { this.tam = [w, h]; }
  render(e, c) {
    pintados.n++;
    // la regla de las sombras: la luz solo se mueve en el fotograma que rehace el mapa de sombras
    let luz = null; e.traverse(o => { if (o.isDirectionalLight) luz = o; });
    const k = luz ? luz.position.toArray().map(v => v.toFixed(3)).join(',') + '|' + luz.castShadow : '';
    if (this.luzAnt !== null && k !== this.luzAnt && !this.shadowMap.needsUpdate) pintados.desfases++;
    this.luzAnt = k;
    if (this.shadowMap.needsUpdate) { pintados.sombras++; this.shadowMap.needsUpdate = false; }
    e.updateMatrixWorld(); c.updateMatrixWorld(); globalThis.__ultimaCamara = c; globalThis.__escena = e; globalThis.__pintados = pintados;
  }
  async compileAsync() {} initTexture() {} dispose() { this.muerto = true; }
}
export class TextureLoader { load(url, ok) { const t = new T.Texture(); t.userData.url = url; setTimeout(() => ok(t), 0); return t; } }`;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(esp, ctx, sig) {
  if (esp.endsWith('three.module.min.js') && ctx.parentURL && ctx.parentURL.includes('/js/sierra/') && !ctx.parentURL.includes('/vendor/')) return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(falso)}), shortCircuit: true };
  return sig(esp, ctx);
}`));

// ---- un DOM mínimo
class Lista { constructor() { this.s = new Set(); } add(...c) { c.forEach(x => this.s.add(x)); } remove(...c) { c.forEach(x => this.s.delete(x)); } contains(c) { return this.s.has(c); } toggle(c, f) { const v = f ?? !this.s.has(c); v ? this.s.add(c) : this.s.delete(c); return v; } }
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.classList = new Lista(); this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }; this.dataset = {}; this.attrs = {}; this.oy = {}; this.parent = null; this.clientWidth = 1200; this.clientHeight = 675; this.offsetWidth = tag === 'b' ? 96 : 0; this._t = ''; this.width = 300; this.height = 150; }
  set className(c) { this.classList = new Lista(); c.split(/\s+/).filter(Boolean).forEach(x => this.classList.add(x)); } get className() { return [...this.classList.s].join(' '); }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; }
  append(...n) { n.forEach(x => { x.parent = this; this.children.push(x); }); } prepend(...n) { n.forEach(x => { x.parent = this; this.children.unshift(x); }); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
  get firstChild() { return this.children[0] || null; }
  querySelector(sel) { const t = sel.toUpperCase(); const busca = n => { for (const c of n.children) { if (c.tagName === t) return c; const r = busca(c); if (r) return r; } return null; }; return busca(this); }
  set innerHTML(h) { this.children = []; for (const m of h.matchAll(/<(b|small)><\/\1>/g)) this.append(new El(m[1])); }
  set textContent(t) { this._t = t; if (t === '') this.children = []; } get textContent() { return this._t; }
  addEventListener(tipo, f) { (this.oy[tipo] ||= []).push(f); } removeEventListener() {}
  disparar(tipo, ev) { (this.oy[tipo] || []).forEach(f => f({ preventDefault() {}, button: 0, pointerType: 'mouse', ...ev })); }
  setPointerCapture() {} releasePointerCapture() {}
  getContext() { return new Proxy({}, { get: (o, k) => (k in o ? o[k] : (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {})), set: (o, k, v) => { o[k] = v; return true; } }); }
}
let colaRaf = [], tRaf = 0;
Object.assign(globalThis, {
  window: globalThis, devicePixelRatio: 1, location: { search: '' },
  document: { createElement: t => new El(t), createElementNS: (_, t) => new El(t), hidden: false, addEventListener() {}, removeEventListener() {} },
  requestAnimationFrame: f => { colaRaf.push(f); return colaRaf.length; }, cancelAnimationFrame() {},
  ResizeObserver: class { constructor(f) { this.f = f; } observe() { this.f([]); } disconnect() {} },
  IntersectionObserver: class { constructor(f) { this.f = f; } observe() { this.f([{ isIntersecting: true }]); } disconnect() {} },
  fetch: async u => { const f = fileURLToPath(u.split('?')[0]); const b = fs.readFileSync(f); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; },
});
const correr = (n = 1, dt = 16.7) => { for (let i = 0; i < n; i++) { const q = colaRaf; colaRaf = []; tRaf += dt; q.forEach(f => f(tRaf)); if (!colaRaf.length) return i + 1; } return n; };

const D = await import(pathToFileURL(path.join(R, 'js/sierra/datos.js')).href);
const { crearEscena } = await import(pathToFileURL(path.join(R, 'js/sierra/escena.js')).href);
const tres = await import(tresURL);
const meta = JSON.parse(fs.readFileSync(path.join(R, 'data/sierra.json'), 'utf8'));

for (const movil of [false, true]) {
  console.log(movil ? 'Móvil (mallas y texturas chicas)' : 'Escritorio');
  const lienzo = new El('div'), rot = new El('div');
  const vistas = [], cambios = [];
  let gestos = 0;
  const t0 = Date.now();
  const api = await crearEscena({ lienzo, rotulosEl: rot, meta, base: pathToFileURL(path.join(R, 'img/sierra')).href + '/', version: '1', movil, ligera: false, reducido: false,
    dia: { y: 2026, m: 12, d: 22 }, minuto: 12 * 60,
    on: { cuadro: e => vistas.push({ pos: e.pose.pos.slice(), rumbo: e.pose.rumbo, elev: e.pose.elev, modo: e.modo }), cambio: e => cambios.push(e), gesto: () => gestos++ } });
  ok(!!api && lienzo.children.some(c => c.tagName === 'CANVAS'), `monta el lienzo (${Date.now() - t0} ms)`);
  const esc = globalThis.__escena, cam = globalThis.__ultimaCamara;
  const mallas = []; esc.traverse(o => { if (o.isMesh) mallas.push(o); });
  const verts = mallas.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
  ok(mallas.length >= 5 && verts < (movil ? 260e3 : 900e3), `${mallas.length} mallas, ${Math.round(verts / 1000)} mil vértices`);
  // la cámara empieza desde la aldea, mirando a la sierra
  const pa = D.poseAldea(meta, api.alturaEn), dir = new tres.Vector3(); cam.getWorldDirection(dir);
  const rumbo = (Math.atan2(dir.x, -dir.z) / D.RAD + 360) % 360, elev = Math.asin(dir.y) / D.RAD;
  ok(Math.abs(rumbo - meta.camaras.aldea.rumbo) < .2 && Math.abs(elev - meta.camaras.aldea.cabeceo) < .2 && cam.position.distanceTo(new tres.Vector3(...pa.pos)) < .01,
    `cámara desde la aldea: rumbo ${rumbo.toFixed(1)}°, cabeceo ${elev.toFixed(1)}°, ${(pa.pos[1] - api.alturaEn(0, 0)).toFixed(0)} m sobre la piscina`);
  ok(pa.pos[1] > api.alturaEn(pa.pos[0], pa.pos[2]) + 20, `el ojo, ${(pa.pos[1] - api.alturaEn(pa.pos[0], pa.pos[2])).toFixed(0)} m sobre el cerro`);
  correr(3);
  const vis = () => rot.children.filter(c => c.classList.contains('si-visible')).map(c => c.querySelector('b').textContent);
  const v0 = vis();
  ok(v0.includes('Almenara'), `rótulos desde la aldea: ${v0.join(', ') || '(ninguno)'}`);
  ok(!v0.includes('Casas La Aldea'), 'desde la aldea no se rotula la propia casa');
  // la luz de las 12:00: con sombra; a las 22:00, sin sombra del sol
  const luzSol = esc.children.find(o => o.isDirectionalLight);
  ok(luzSol.castShadow && luzSol.position.y > luzSol.target.position.y, `12:00: luz del sol con sombra (${(Math.asin(luzSol.position.clone().sub(luzSol.target.position).normalize().y) / D.RAD).toFixed(1)}° de altura)`);
  api.hora(22 * 60); correr(2);
  ok(!luzSol.castShadow || luzSol.intensity < .6, `22:00: sin sombra del sol (intensidad ${luzSol.intensity.toFixed(2)})`);
  for (let m = 6 * 60; m <= 20 * 60; m += 37) { api.hora(m); correr(1); }
  api.hora(12 * 60); correr(2);
  // el gesto: arrastrar 200 px a la izquierda mira a la derecha, sin mover el ojo
  const canvas = api.canvas, r0 = vistas.at(-1).rumbo;
  canvas.disparar('pointerdown', { clientX: 600, clientY: 300, pointerId: 1 });
  for (let i = 1; i <= 5; i++) canvas.disparar('pointermove', { clientX: 600 - i * 40, clientY: 300, pointerId: 1, pointerType: 'touch' });
  canvas.disparar('pointerup', { pointerId: 1 });
  const nInercia = correr(400);
  const r1 = vistas.at(-1).rumbo, giro = ((r1 - r0 + 540) % 360) - 180;
  ok(giro > 6 && giro < 40 && gestos > 0, `arrastrar 200 px gira ${giro.toFixed(1)}° a la derecha (con inercia; para en ${nInercia} cuadros)`);
  ok(vistas.at(-1).pos.every((v, i) => Math.abs(v - pa.pos[i]) < .01), 'girar desde la aldea no mueve el ojo');
  // el camino a Alcaraz: va al principio, recorre la carretera por encima del suelo y acaba mirando a la Almenara
  vistas.length = 0; cambios.length = 0;
  api.modo('camino'); const nC = correr(2000);
  const C = D.camino(meta), fin = vistas.at(-1), pf = D.poseCamino(meta, api.alturaEn, 1, C);
  const bajo = vistas.filter(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 25);
  ok(nC < 2000 && cambios.some(c => c.llegado), `recorre el camino en ${nC} cuadros (${(nC / 60).toFixed(1)} s) y avisa al llegar`);
  ok(!bajo.length, `siempre a más de 25 m del suelo (${bajo.length} cuadros por debajo)`);
  ok(Math.hypot(fin.pos[0] - pf.pos[0], fin.pos[2] - pf.pos[2]) < 1 && Math.abs(fin.rumbo - pf.rumbo) < .5, `llega a Alcaraz (${fin.pos.map(v => v.toFixed(0)).join(', ')}) mirando al ${fin.rumbo.toFixed(0)}°`);
  const kms = cambios.filter(c => !c.llegado && c.km > 0).map(c => c.km);
  ok(kms.length > 50 && kms.every((k, i) => i === 0 || k >= kms[i - 1] - 1e-9) && Math.abs(kms.at(-1) - meta.camino.km) < .3, `el contador de km sube de 0 a ${kms.at(-1)?.toFixed(2)} (${kms.length} avisos)`);
  const vias = [...new Set(cambios.map(c => c.carretera).filter(Boolean))];
  ok(vias.includes('AB-603'), `carreteras del recorrido: ${vias.join(' → ')}`);
  // los saltos entre fotogramas: ni tirones de rumbo ni de posición
  let maxR = 0, maxP = 0;
  for (let i = 1; i < vistas.length; i++) { maxR = Math.max(maxR, Math.abs(((vistas[i].rumbo - vistas[i - 1].rumbo + 540) % 360) - 180)); maxP = Math.max(maxP, Math.hypot(...vistas[i].pos.map((v, k) => v - vistas[i - 1].pos[k]))); }
  ok(maxR < 3 && maxP < 40, `sin tirones: como mucho ${maxR.toFixed(2)}° y ${maxP.toFixed(1)} m por fotograma`);
  correr(3);
  const vC = vis();
  ok(vC.includes('Almenara'), `rótulos al llegar: ${vC.join(', ')}`);
  // «Desde arriba»: sube sin atravesar el monte, rotula las casas y orbita
  vistas.length = 0;
  api.modo('arriba'); const nA = correr(600);
  const bajoA = vistas.filter(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 1);
  ok(nA < 600 && !bajoA.length, `sube a «Desde arriba» en ${nA} cuadros sin meterse en el monte`);
  correr(3);
  const vA = vis();
  ok(vA.includes('Casas La Aldea') && vA.includes('Alcaraz'), `rótulos desde arriba: ${vA.join(', ')}`);
  const fa = vistas.at(-1);
  canvas.disparar('pointerdown', { clientX: 600, clientY: 300, pointerId: 2 });
  for (let i = 1; i <= 10; i++) canvas.disparar('pointermove', { clientX: 600 + i * 60, clientY: 300, pointerId: 2, pointerType: 'touch' });
  canvas.disparar('pointerup', { pointerId: 2 }); correr(400);
  const fa2 = vistas.at(-1), c0 = meta.camaras.arriba.centro;
  const dAz = ((Math.atan2(fa2.pos[0] - c0[0], -(fa2.pos[2] - c0[1])) - Math.atan2(fa.pos[0] - c0[0], -(fa.pos[2] - c0[1]))) / D.RAD + 540) % 360 - 180;
  ok(Math.abs(dAz) > 20, `orbitar: el ojo gira ${dAz.toFixed(0)}° alrededor de la aldea y Alcaraz`);
  ok(!vistas.some(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 100), 'orbitando, siempre por encima del monte');
  // volver a la aldea
  vistas.length = 0; api.modo('aldea'); correr(600);
  const fv = vistas.at(-1);
  ok(fv.modo === 'aldea' && Math.abs(fv.rumbo - meta.camaras.aldea.rumbo) < .01 && fv.pos.every((v, i) => Math.abs(v - pa.pos[i]) < .01), 'vuelve a la vista desde la aldea');
  ok(!vistas.some(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 1), 'al bajar tampoco atraviesa el monte');
  // la regla de las sombras en toda la prueba
  const P = globalThis.__pintados;
  ok(P.desfases === 0, `la luz nunca se movió sin rehacer la sombra en el mismo fotograma (${P.n} fotogramas, ${P.sombras} sombras rehechas)`);
  // en reposo no pinta
  const antes = colaRaf.length; correr(3);
  ok(colaRaf.length === 0 && antes === 0, 'en reposo no pide más cuadros');
  api.desmontar();
  ok(!lienzo.children.some(c => c.tagName === 'CANVAS') && rot.children.length === 0, 'desmontar quita el lienzo y los rótulos');
  P.n = P.sombras = P.desfases = 0;
}

// con movimiento reducido: nada se mueve solo (ni viaje, ni inercia, ni órbita); los cambios son de golpe
{
  console.log('Movimiento reducido');
  const lienzo = new El('div'), rot = new El('div'), vistas = [], cambios = [];
  const api = await crearEscena({ lienzo, rotulosEl: rot, meta, base: pathToFileURL(path.join(R, 'img/sierra')).href + '/', version: '1', movil: true, ligera: false, reducido: true,
    dia: { y: 2026, m: 12, d: 22 }, minuto: 12 * 60,
    on: { cuadro: e => vistas.push({ pos: e.pose.pos.slice(), rumbo: e.pose.rumbo, modo: e.modo }), cambio: e => cambios.push(e) } });
  correr(5);
  ok(colaRaf.length === 0, 'montada, no pide cuadros por su cuenta');
  vistas.length = 0;
  api.modo('camino'); const nC = correr(50);
  const pf = D.poseCamino(meta, api.alturaEn, 1, D.camino(meta)), fin = vistas.at(-1);
  ok(nC <= 3 && cambios.some(c => c.llegado) && Math.hypot(fin.pos[0] - pf.pos[0], fin.pos[2] - pf.pos[2]) < 1, `«El camino a Alcaraz» salta a la llegada sin recorrerlo (${nC} cuadros)`);
  vistas.length = 0;
  api.modo('aldea'); const nV = correr(50);
  ok(nV <= 3, `volver a la aldea, de golpe (${nV} cuadros)`);
  const r0 = vistas.at(-1).rumbo;
  api.canvas.disparar('pointerdown', { clientX: 600, clientY: 300, pointerId: 3 });
  for (let i = 1; i <= 5; i++) api.canvas.disparar('pointermove', { clientX: 600 - i * 40, clientY: 300, pointerId: 3, pointerType: 'touch' });
  api.canvas.disparar('pointerup', { pointerId: 3 });
  const nI = correr(400), giro = ((vistas.at(-1).rumbo - r0 + 540) % 360) - 180;
  ok(giro > 6 && nI <= 3, `arrastrar sigue girando (${giro.toFixed(1)}°), pero sin inercia (${nI} cuadros al soltar)`);
  api.desmontar();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
