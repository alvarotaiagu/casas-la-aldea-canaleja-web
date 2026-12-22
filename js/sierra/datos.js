/* ------------------------------------------------------------------
   «Canaleja en su sierra» · lo puro (agente Sierra): sin Three.js ni DOM.
   Lo usan la escena 3D, el plan B y las pruebas por software en Node
   (scripts/sierra-previa.mjs y sierra-prueba.mjs), así que las cámaras y
   el relieve que se comprueban son los mismos que se pintan.

   Marco (scripts/sierra-comun.py): origen en la piscina de Casas La Aldea,
   x = este, z = sur, y = cota real en metros, sin exagerar. Norte = −z.
   ------------------------------------------------------------------ */
export const RAD = Math.PI / 180;

/** Cotas (m) de una rejilla Uint16 en decímetros, fila 0 = norte. */
export function rejilla(caja, info, buf) {
  const [x0, z0, x1, z1] = caja;
  return { x0, z0, x1, z1, nx: info.nx, nz: info.nz, paso: info.paso, h: new Uint16Array(buf) };
}

function bilineal(G, x, z) {
  let fx = (x - G.x0) / G.paso, fz = (z - G.z0) / G.paso;
  fx = Math.min(G.nx - 1.0001, Math.max(0, fx)); fz = Math.min(G.nz - 1.0001, Math.max(0, fz));
  const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, o = j * G.nx + i, h = G.h;
  const p = h[o] * (1 - a) + h[o + 1] * a, q = h[o + G.nx] * (1 - a) + h[o + G.nx + 1] * a;
  return (p * (1 - b) + q * b) / 10;
}

/** La función de alturas sobre varias rejillas, de la más fina a la más gruesa: la primera que contiene el punto. */
export function funcionAltura(rejillas) {
  const dentroDe = (G, x, z, m) => x > G.x0 + m && x < G.x1 - m && z > G.z0 + m && z < G.z1 - m;
  const ult = rejillas[rejillas.length - 1];
  return {
    alturaEn(x, z) {
      for (let k = 0; k < rejillas.length - 1; k++) { const G = rejillas[k]; if (dentroDe(G, x, z, G.paso * 1.5)) return bilineal(G, x, z); }
      return bilineal(ult, x, z);
    },
    dentro: (x, z) => dentroDe(ult, x, z, 0),
    dentroDe,
  };
}

/** Vector unitario de un rumbo (° desde el norte, horario) y una elevación (°). */
export function direccion(rumbo, elev) {
  const a = rumbo * RAD, e = elev * RAD;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
/** Rumbo (°) de un vector en el plano. */
export const rumboDe = (dx, dz) => (Math.atan2(dx, -dz) / RAD + 360) % 360;

/** Desde la aldea: `atras` m por detrás de la piscina (en el cerro de encima de la aldea, de donde son sus fotos
 *  aéreas) y `alto` m sobre ella, mirando a la sierra por encima de las casas. */
export function poseAldea(meta, alturaEn) {
  const c = meta.camaras.aldea, d = direccion(c.rumbo, 0), atras = c.atras || 0;
  const x = -d[0] * atras, z = -d[2] * atras;
  const y = Math.max(alturaEn(x, z) + 25, alturaEn(0, 0) + c.alto);
  return { pos: [x, y, z], rumbo: c.rumbo, elev: c.cabeceo, alabeo: 0, hfov: c.hfov };
}

/* ---------- el camino a Alcaraz: el trazado de OSRM cada `paso` m ---------- */
export function camino(meta) {
  const C = meta.camino, xz = C.xz, n = xz.length / 2, paso = C.paso;
  const L = (n - 1) * paso;
  const punto = s => {
    const f = Math.min(n - 1.0001, Math.max(0, s / paso)), i = f | 0, t = f - i;
    return [xz[i * 2] + (xz[i * 2 + 2] - xz[i * 2]) * t, xz[i * 2 + 1] + (xz[i * 2 + 3] - xz[i * 2 + 1]) * t];
  };
  // la carretera de cada tramo (OSRM, por kilómetros)
  const tramos = []; let k0 = 0;
  for (const c of C.carreteras || []) { tramos.push({ nombre: c.nombre, desde: k0, hasta: k0 + c.km }); k0 += c.km; }
  const escala = tramos.length ? C.km / k0 : 1;
  const carretera = s => { const km = s / 1000 / escala; return (tramos.find(t => km >= t.desde && km < t.hasta) || tramos[tramos.length - 1] || {}).nombre || ''; };
  return { n, paso, L, punto, carretera, km: C.km };
}

/** Rumbo hacia la Almenara (o hacia el sur, si no está): adonde mira el final del camino. */
export function rumboSierra(meta, desde = [0, 0]) {
  const p = meta.picos.find(q => q.nombre === 'Almenara');
  return p ? rumboDe(p.x - desde[0], p.z - desde[1]) : 165;
}

/* La pista de la cámara: el trazado de la carretera suavizado (gaussiana de σ ≈ 140 m) y una altura de vuelo
   suavizada que nunca queda por debajo de la que pide el terreno. La cinta sigue la carretera real; la cámara,
   esta pista: así no copia cada curva ni da saltos de altura cuando cambia la loma más alta de delante.
   Se calcula una vez por camino (y por alturaEn) y se guarda en cam. */
function gauss(v, sigma) {
  const R = Math.ceil(sigma * 3), w = [], n = v.length, out = new Float32Array(n);
  for (let j = -R; j <= R; j++) w.push(Math.exp(-(j * j) / (2 * sigma * sigma)));
  for (let i = 0; i < n; i++) {
    let s = 0, ws = 0;
    for (let j = -R; j <= R; j++) { const k = Math.min(n - 1, Math.max(0, i + j)); s += v[k] * w[j + R]; ws += w[j + R]; }
    out[i] = s / ws;
  }
  return out;
}
function pista(cam, alturaEn) {
  if (cam._pista && cam._pista.alturaEn === alturaEn) return cam._pista;
  const n = cam.n, paso = cam.paso, X = new Float32Array(n), Z = new Float32Array(n);
  for (let i = 0; i < n; i++) { const q = cam.punto(i * paso); X[i] = q[0]; Z[i] = q[1]; }
  const sp = Math.round(140 / paso), sx = gauss(X, sp), sz = gauss(Z, sp);
  // el suelo bajo la pista (y 60 m alrededor), luego el máximo en ±R y una gaussiana truncada a ±R:
  // cada valor que entra en la media ya es ≥ el suelo de aquí, así que la media tampoco baja de él
  const crudo = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = alturaEn(sx[i], sz[i]);
    for (const [dx, dz] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) m = Math.max(m, alturaEn(sx[i] + dx, sz[i] + dz) - 15);
    crudo[i] = m;
  }
  const sh = Math.round(100 / paso), R = sh * 3, maxi = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = -Infinity; for (let j = Math.max(0, i - R); j <= Math.min(n - 1, i + R); j++) m = Math.max(m, crudo[j]); maxi[i] = m; }
  const suelo = gauss(maxi, sh);
  const muestra = (a, s) => { const f = Math.min(n - 1.0001, Math.max(0, s / paso)), i = f | 0, t = f - i; return a[i] + (a[i + 1] - a[i]) * t; };
  cam._pista = { alturaEn, x: s => muestra(sx, s), z: s => muestra(sz, s), suelo: s => muestra(suelo, s) };
  return cam._pista;
}

/** El camino: la cámara a `alto` m sobre la pista suavizada en el punto t (0–1), mirando por delante; al final, a la sierra. */
export function poseCamino(meta, alturaEn, t, cam = camino(meta)) {
  const c = meta.camaras.camino, P = pista(cam, alturaEn);
  const s = t * cam.L, p = [P.x(s), P.z(s)];
  // el rumbo: hacia un punto 350 m por delante en la pista suavizada (no hacia cada curva de la carretera)
  const sa = Math.min(cam.L, s + 350), mx = P.x(sa), mz = P.z(sa);
  let rumbo = Math.hypot(mx - p[0], mz - p[1]) > 20 ? rumboDe(mx - p[0], mz - p[1]) : rumboSierra(meta, p);
  const suelo = P.suelo(s);
  let elev = -c.baja, alto = c.alto;
  // en el último 25 %, la mirada se va de la carretera a la sierra y la cámara sube por encima del cerro del castillo
  // (desde la plaza de Alcaraz, el cerro tapa la sierra)
  const f = Math.min(1, Math.max(0, (t - .75) / .25)), g = f * f * (3 - 2 * f);
  if (g > 0) {
    const rs = rumboSierra(meta, p), dr = ((rs - rumbo + 540) % 360) - 180;
    rumbo = (rumbo + dr * g + 360) % 360; elev = elev + (c.elevFin - elev) * g; alto = alto + (c.altoFin - alto) * g;
  }
  return { pos: [p[0], suelo + alto, p[1]], rumbo, elev, alabeo: 0, hfov: c.hfov };
}

/** Desde arriba: en órbita alrededor del centro (entre la aldea y Alcaraz), mirándolo desde el rumbo opuesto a `rumbo`. */
export function poseArriba(meta, rumbo, alturaEn) {
  const c = meta.camaras.arriba, d = direccion(rumbo, 0);
  const pos = [c.centro[0] - d[0] * c.dist, 0, c.centro[1] - d[2] * c.dist];
  const yc = alturaEn(c.centro[0], c.centro[1]);
  pos[1] = Math.max(alturaEn(pos[0], pos[2]) + 300, yc + c.alto);
  const v = [c.centro[0] - pos[0], yc - pos[1], c.centro[1] - pos[2]], h = Math.hypot(v[0], v[2]);
  return { pos, rumbo: rumboDe(v[0], v[2]), elev: Math.atan2(v[1], h) / RAD, alabeo: 0, hfov: c.hfov };
}

/** Campo vertical (°) para un aspecto: se mantiene el horizontal hasta 4:3; más estrecho, se recortan los lados. */
export function fovVertical(hfov, aspecto) {
  const asp = Math.max(aspecto, 4 / 3);
  return 2 * Math.atan(Math.tan(hfov * RAD / 2) / asp) / RAD;
}

/** Ejes de la cámara (adelante, derecha, arriba) para rumbo, elevación y alabeo. */
export function ejes(p) {
  const f = direccion(p.rumbo, p.elev);
  let r = [-f[2], 0, f[0]]; const lr = Math.hypot(r[0], r[2]) || 1; r = [r[0] / lr, 0, r[2] / lr];
  let u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  if (p.alabeo) {
    const c = Math.cos(p.alabeo * RAD), s = Math.sin(p.alabeo * RAD);
    const r2 = r.map((v, k) => v * c + u[k] * s), u2 = u.map((v, k) => -r[k] * s + v * c);
    r = r2; u = u2;
  }
  return { f, r, u };
}

/** Proyección a píxeles de un punto del mundo con una pose (la misma cuenta que Three.js con fov vertical). */
export function proyector(p, W, H) {
  const { f, r, u } = ejes(p), vf = fovVertical(p.hfov, W / H), K = (H / 2) / Math.tan(vf * RAD / 2);
  return (x, y, z) => {
    const d = [x - p.pos[0], y - p.pos[1], z - p.pos[2]], zc = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    if (zc <= 1) return null;
    return [W / 2 + (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / zc * K, H / 2 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / zc * K, zc];
  };
}

/** ¿Se ve el punto (x, y, z) desde el ojo? Marcha por el relieve, con la curvatura (a 20 km son 27 m). */
export function seVe(ojo, x, y, z, alturaEn, margen = 4) {
  const dx = x - ojo[0], dy = y - ojo[1], dz = z - ojo[2], L = Math.hypot(dx, dy, dz);
  const RE = 6371000 / (1 - 0.13);
  for (let t = 30; t < L - 80; t += Math.max(10, t * 0.012)) {
    const k = t / L, px = ojo[0] + dx * k, pz = ojo[2] + dz * k;
    if (alturaEn(px, pz) - (t * t) / (2 * RE) > ojo[1] + dy * k + margen) return false;
  }
  return true;
}

/** Interpola dos poses (rumbo por el camino corto). */
export function mezclaPose(a, b, t) {
  const l = (p, q) => p + (q - p) * t;
  const dr = ((b.rumbo - a.rumbo + 540) % 360) - 180;
  return { pos: a.pos.map((v, i) => l(v, b.pos[i])), rumbo: (a.rumbo + dr * t + 360) % 360, elev: l(a.elev, b.elev), alabeo: l(a.alabeo || 0, b.alabeo || 0), hfov: l(a.hfov, b.hfov) };
}

/** El horizonte desde la aldea (data/sierra-horizonte.json): la elevación (°) del monte en un acimut. */
export function horizonteEn(hz, az) {
  const n = hz.capas[0].length, f = (((az % 360) + 360) % 360) / hz.paso, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
  let m = -90;
  for (const c of hz.capas) m = Math.max(m, c[i] * (1 - t) + c[j] * t);
  return m;
}

const RUMBOS = ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'suroeste', 'oeste', 'noroeste'];
export const rumboTexto = az => RUMBOS[Math.round(((az % 360) + 360) % 360 / 45) % 8];
export const fmtCota = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' m';
export const fmtKm = n => String(Math.round(n * 10) / 10).replace('.', ',') + ' km';
