// Vista previa POR SOFTWARE de «Canaleja en su sierra» (agente Sierra): marcha de rayos en Node sobre el mismo relieve
// (img/sierra/alturas-*.bin) y con las mismas cámaras que la escena (js/sierra/datos.js: poseAldea, poseCamino,
// poseArriba, proyector, fovVertical) y la misma luz (sol.js + luz.js). Sin WebGL ni navegador (WEBS NEGOCIOS/CLAUDE.md).
// NO es el aspecto final: sin rótulos de DOM ni tone mapping de Three.js. El terreno lleva la ortofoto si existe su
// RGB crudo (python -I -X utf8 scripts/sierra-orto-rgb.py); si no, un ocre plano con curvas de nivel cada 50 m.
// Pinta el camino a Alcaraz en cian y un aspa en cada monte rotulado que se ve; la piscina, con un aro.
//
// Uso (desde la carpeta de la web):
//   node scripts/sierra-previa.mjs salida.png [vista=aldea|camino|arriba] [t=0..1] [rumbo=…] [formato=960x540]
//        [movil] [hora=HH:MM] [fecha=AAAA-MM-DD] [alto=…] [cabeceo=…] [hfov=…]
// Escribe además salida.json con la pose, el sol, el % de cielo y qué montes se ven.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = f => import(pathToFileURL(path.join(R, f)).href);
const D = await imp('js/sierra/datos.js');
const S = await imp('js/sierra/sol.js');
const { luz } = await imp('js/sierra/luz.js');

const args = Object.fromEntries(process.argv.slice(3).map(a => { const i = a.indexOf('='); return i < 0 ? [a, true] : [a.slice(0, i), a.slice(i + 1)]; }));
const salida = process.argv[2];
if (!salida) { console.error('Uso: node scripts/sierra-previa.mjs salida.png [vista=aldea|camino|arriba] [t=…] [rumbo=…] [formato=960x540] [movil] [hora=HH:MM] [fecha=AAAA-MM-DD]'); process.exit(2); }
const [W, H] = String(args.formato || '960x540').split('x').map(Number);
const meta = JSON.parse(fs.readFileSync(path.join(R, 'data/sierra.json'), 'utf8'));
for (const k of ['alto', 'cabeceo', 'hfov', 'atras']) if (args[k] != null) meta.camaras.aldea[k] = +args[k];
if (args.rumbo != null && (args.vista || 'aldea') === 'aldea') meta.camaras.aldea.rumbo = +args.rumbo;
const kk = args.movil ? 'm' : 'e';
const CLAVES = ['c', 'd', 'g'];
const ab = f => { const b = fs.readFileSync(path.join(R, 'img/sierra', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const G = CLAVES.map(k => D.rejilla(meta.cajas[k].caja, meta.cajas[k][kk], ab(meta.cajas[k][kk].bin)));
const { alturaEn, dentro, dentroDe } = D.funcionAltura(G);
// las ortofotos en RGB crudo (si están)
const ortoInfo = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'ref/sierra-prueba/orto-rgb.json'), 'utf8')); } catch { return null; } })();
const ORTO = CLAVES.map(k => {
  const n = `orto-${k}-${kk}`;
  if (!ortoInfo || !ortoInfo[n]) return null;
  return { w: ortoInfo[n][0], h: ortoInfo[n][1], b: fs.readFileSync(path.join(R, 'ref/sierra-prueba', n + '.rgb')) };
});
const lin = v => v.map(x => (x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)));
const LIN = new Float32Array(256).map((_, i) => lin([i / 255])[0]);
function albedo(x, z, tt) {
  for (let k = 0; k < G.length; k++) {
    const g = G[k], o = ORTO[k];
    if (k < G.length - 1 && !dentroDe(g, x, z, g.paso * 1.5)) continue;
    if (!o) break;
    const u = Math.min(o.w - 1, Math.max(0, Math.floor((x - g.x0) / (g.x1 - g.x0) * o.w)));
    const v = Math.min(o.h - 1, Math.max(0, Math.floor((z - g.z0) / (g.z1 - g.z0) * o.h)));
    const i = (v * o.w + u) * 3;
    return [LIN[o.b[i]], LIN[o.b[i + 1]], LIN[o.b[i + 2]]];
  }
  const cota = alturaEn(x, z), frc = Math.abs((((cota / 50) % 1) + 1.5) % 1 - .5) * 50;
  const k = frc < Math.max(.6, tt * .0016) ? .72 : 1;
  return lin([.62, .55, .4]).map(c => c * k);
}

const vista = args.vista || 'aldea';
let pose;
if (vista === 'arriba') pose = D.poseArriba(meta, +(args.rumbo ?? meta.camaras.aldea.rumbo), alturaEn);
else if (vista === 'camino') pose = D.poseCamino(meta, alturaEn, +(args.t ?? 0));
else pose = D.poseAldea(meta, alturaEn);
const q = new URLSearchParams(); if (args.hora) q.set('hora', args.hora); if (args.fecha) q.set('fecha', args.fecha);
const A = S.ahora(q), t = S.instante(A.dia, A.minuto), so = S.sol(t), L = luz(so.alt);
const dirL = D.direccion(so.az, so.alt), I = so.alt > 0 ? L.i : 0, colL = lin(L.sol), hc = lin(L.hc), hs = lin(L.hs), hemi = L.hi * 2.4;
const CIELO_A = lin(L.cen), CIELO_B = lin(L.hor);

const { f, r, u } = D.ejes(pose), vf = D.fovVertical(pose.hfov, W / H), K = (H / 2) / Math.tan(vf * D.RAD / 2);
const e = pose.pos, RE = 6371000 / (1 - .13);
const altC = (x, z, tt) => alturaEn(x, z) - tt * tt / (2 * RE);
const enSombra = (x, y, z) => { if (dirL[1] < .07) return false; for (let s = 8; s < 30000; s *= 1.05) { const px = x + dirL[0] * s, pz = z + dirL[2] * s; if (!dentro(px, pz)) return false; if (alturaEn(px, pz) > y + dirL[1] * s + 1) return true; } return false; };
const px = Buffer.alloc(W * H * 3);
const srgb = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); };
const ACES = x => Math.max(0, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14));   // aproximación del tone mapping
let nCielo = 0;
const t0 = Date.now();
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = (i + .5 - W / 2) / K, b = -(j + .5 - H / 2) / K;
  let d = [f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b]; const ld = Math.hypot(...d); d = d.map(v => v / ld);
  let hit = null, tA = 2;
  for (let tt = 2; tt < 60000; tt += Math.max(tt < 600 ? 1.5 : 4, tt * .005)) {
    const x = e[0] + d[0] * tt, y = e[1] + d[1] * tt, z = e[2] + d[2] * tt;
    if (!dentro(x, z)) break;
    if (d[1] > 0 && y > 1900) break;
    if (y <= altC(x, z, tt)) {
      let p = tA, qq = tt;
      for (let n = 0; n < 14; n++) { const m = (p + qq) / 2; if (e[1] + d[1] * m <= altC(e[0] + d[0] * m, e[2] + d[2] * m, m)) qq = m; else p = m; }
      hit = [e[0] + d[0] * qq, e[1] + d[1] * qq, e[2] + d[2] * qq, qq]; break;
    }
    tA = tt;
  }
  let col;
  if (!hit) { nCielo++; const g = Math.min(1, Math.max(0, Math.pow(Math.max(0, d[1] + .02) / .52, .6))); col = [0, 1, 2].map(c => CIELO_B[c] + (CIELO_A[c] - CIELO_B[c]) * g); }
  else {
    const [x, y, z, tt] = hit, h = Math.max(2.5, tt * .004);
    const n0 = [-(alturaEn(x + h, z) - alturaEn(x - h, z)) / (2 * h), 1, -(alturaEn(x, z + h) - alturaEn(x, z - h)) / (2 * h)], ln = Math.hypot(...n0), n = n0.map(v => v / ln);
    const nl = Math.max(0, n[0] * dirL[0] + n[1] * dirL[1] + n[2] * dirL[2]);
    const som = I > 0 && nl > 0 && enSombra(x, y + .5, z) ? 0 : 1, w = .5 * n[1] + .5;
    const alb = albedo(x, z, tt);
    col = [0, 1, 2].map(c => alb[c] * ((hs[c] * (1 - w) + hc[c] * w) * hemi + colL[c] * I * nl * som) / Math.PI);
    const g = 1 - Math.exp(-Math.pow(tt * 2.6e-5 * (1 + .5 * L.noche), 2));          // FogExp2 de la escena
    col = col.map((v, c) => v + (CIELO_B[c] * .92 - v) * g);
    col = col.map(v => ACES(v * L.exp));
  }
  if (!hit) col = col.map(v => v);     // el cielo de la escena no pasa por el tone mapping (toneMapped: false)
  const o = (j * W + i) * 3; px[o] = srgb(col[0]); px[o + 1] = srgb(col[1]); px[o + 2] = srgb(col[2]);
}
// el camino (cian), la piscina (aro blanco) y los montes con nombre que se ven (aspa)
const pr = D.proyector(pose, W, H);
const punto = (x, y, z, c, rr = 1) => { const q2 = pr(x, y, z); if (!q2) return null; for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const xx = Math.round(q2[0] + dx), yy = Math.round(q2[1] + dy); if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const o = (yy * W + xx) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } return q2; };
const C = meta.camino.xz;
for (let k = 0; k < C.length / 2; k++) { const x = C[k * 2], z = C[k * 2 + 1], q2 = pr(x, alturaEn(x, z) + 3, z); if (q2 && q2[2] > 60 && D.seVe(pose.pos, x, alturaEn(x, z) + 3, z, alturaEn, 1)) punto(x, alturaEn(x, z) + 3, z, [127, 211, 208], q2[2] < 1500 ? 1 : 0); }
const qc = pr(0, alturaEn(0, 0) + 2, 0);
if (qc) for (let ang = 0; ang < 6.3; ang += .05) { const xx = Math.round(qc[0] + Math.cos(ang) * 7), yy = Math.round(qc[1] + Math.sin(ang) * 7); if (xx >= 0 && yy >= 0 && xx < W && yy < H) { const o = (yy * W + xx) * 3; px[o] = px[o + 1] = px[o + 2] = 255; } }
const marcas = [];
for (const p of meta.picos) {
  const q2 = pr(p.x, p.y + 8, p.z); if (!q2 || q2[0] < 0 || q2[0] >= W || q2[1] < 0 || q2[1] >= H) continue;
  const ve = D.seVe(pose.pos, p.x, p.y + 8, p.z, alturaEn, vista === 'arriba' ? 12 : 3);
  marcas.push({ nombre: p.nombre, x: Math.round(q2[0]), y: Math.round(q2[1]), seVe: ve });
  if (!ve) continue;
  for (let dd = -4; dd <= 4; dd++) for (const [ix, iy] of [[q2[0] + dd, q2[1] + dd], [q2[0] + dd, q2[1] - dd]]) {
    const xx = Math.round(ix), yy = Math.round(iy); if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const o = (yy * W + xx) * 3; px[o] = 255; px[o + 1] = 255; px[o + 2] = 255;
  }
}
for (const l of meta.lugares) {
  const y = alturaEn(l.x, l.z) + 20, q2 = pr(l.x, y, l.z);
  if (q2 && q2[0] >= 0 && q2[0] < W && q2[1] >= 0 && q2[1] < H) marcas.push({ nombre: l.nombre, x: Math.round(q2[0]), y: Math.round(q2[1]), seVe: D.seVe(pose.pos, l.x, y, l.z, alturaEn, 3) });
}
const res = { vista, t: args.t, pose: { pos: pose.pos.map(v => +v.toFixed(1)), rumbo: +pose.rumbo.toFixed(1), elev: +pose.elev.toFixed(1), hfov: pose.hfov, vfov: +vf.toFixed(1) },
  sol: { az: +so.az.toFixed(1), alt: +so.alt.toFixed(1) }, hora: S.hhmm(A.minuto), cieloPct: +(100 * nCielo / (W * H)).toFixed(1), ms: Date.now() - t0,
  seVen: marcas.filter(m => m.seVe).map(m => m.nombre), piscina: qc ? [Math.round(qc[0]), Math.round(qc[1])] : null };
console.log(JSON.stringify(res));
fs.writeFileSync(salida.replace(/\.png$/, '.json'), JSON.stringify({ W, H, ...res, marcas }));
// PNG sin dependencias
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const trozo = (t2, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t2, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
const raw = Buffer.alloc((W * 3 + 1) * H); for (let j = 0; j < H; j++) px.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
fs.writeFileSync(salida, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(raw)), trozo('IEND', Buffer.alloc(0))]));
