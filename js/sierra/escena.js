/* ------------------------------------------------------------------
   «Canaleja en su sierra» · la escena 3D (agente Sierra).

   Canaleja, Alcaraz y la Sierra de Alcaraz de verdad: MDT05/MDT25 y
   ortofoto PNOA del IGN en tres cajas anidadas (la sierra entera hasta el
   Padrón y la Almenara; Canaleja–Alcaraz–La Molata; y los 700 m de
   alrededor de las casas, con la piscina a 0,5 m por píxel), sin exagerar.

   Tres miradas:
     · «Desde la aldea»: sobre la piscina, mirando a la sierra por encima de
       Alcaraz; se gira arrastrando.
     · «El camino a Alcaraz»: los 7 km de carretera (OSRM) se dibujan sobre
       el terreno mientras la cámara los recorre, y al llegar a Alcaraz la
       mirada se levanta hacia la Almenara.
     · «Desde arriba»: en órbita sobre la aldea y Alcaraz.
   El sol y la luna son los de ahora en Canaleja (sol.js); la luz cambia
   solo cuando cambia la hora y la sombra se rehace en ese mismo fotograma.
   Se pinta solo cuando algo cambia; se para fuera de pantalla.
   Relieve MDT05/MDT25 y ortofoto PNOA © IGN (CC BY 4.0).
   ------------------------------------------------------------------ */
import * as THREE from './vendor/three.module.min.js';
import { luz } from './luz.js';
import { sol, luna, instante } from './sol.js';
import * as D from './datos.js';

const pedir = (url, tipo) => fetch(url, { priority: 'low' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return tipo === 'json' ? r.json() : r.arrayBuffer(); });

/* ---------- el cielo: cúpula con degradado, halo y disco del sol, estrellas ---------- */
const VERT_CIELO = `varying vec3 vDir;
void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const FRAG_CIELO = `uniform vec3 uCen; uniform vec3 uHor; uniform vec3 uBrillo; uniform vec3 uSol; uniform float uNoche; uniform float uSolVis;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHor, uCen, pow(smoothstep(-.02, .5, h), .6));
  float sd = max(dot(d, uSol), 0.0);
  col += uBrillo * (pow(sd, 5.0) * .3 + pow(sd, 48.0) * .5) * uSolVis;
  col += vec3(1.0, .93, .82) * smoothstep(.99955, .99975, sd) * 3.0 * step(-.01, uSol.y);
  if (uNoche > .01) {
    vec3 q = d * 260.0, id = floor(q), f = fract(q) - .5;
    float est = step(.9968, hash(id)) * smoothstep(.22, .0, length(f)) * smoothstep(.0, .16, h);
    col += vec3(.86, .9, 1.0) * est * uNoche * (.45 + .9 * hash(id + 7.0));
  }
  col = mix(col, uHor * .8, smoothstep(.0, -.1, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function texturaLuna(fase) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = 50;
  const halo = x.createRadialGradient(64, 64, r * .9, 64, 64, 64);
  halo.addColorStop(0, 'rgba(210,220,255,.28)'); halo.addColorStop(1, 'rgba(210,220,255,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(70,78,98,.55)'; x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.fill();
  const creciente = fase < .5, k = Math.cos(fase * 2 * Math.PI);
  x.fillStyle = '#eef0ea';
  x.beginPath();
  x.arc(64, 64, r, -Math.PI / 2, Math.PI / 2, !creciente);
  x.ellipse(64, 64, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === creciente);
  x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Malla de una rejilla de cotas; `hundir(x, z, i, j)` → metros que se hunde ese vértice (bajo la caja más fina). */
function malla(G, hundir) {
  const g = new THREE.PlaneGeometry(G.x1 - G.x0, G.z1 - G.z0, G.nx - 1, G.nz - 1);
  g.rotateX(-Math.PI / 2);
  g.translate((G.x0 + G.x1) / 2, 0, (G.z0 + G.z1) / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const i = k % G.nx, j = (k / G.nx) | 0;
    p.setY(k, G.h[k] / 10 - hundir(p.getX(k), p.getZ(k), i, j));
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Monta la escena en `lienzo` (un div). Devuelve la API:
 * { canvas, modo(m), hora(min), volverAlInicio(), desmontar() }.
 * Avisa con on.cambio({ modo, km, carretera, llegado }), on.cuadro({ pose, modo }) (cada fotograma pintado; para las
 * pruebas), on.gesto() y on.perdido().
 */
export async function crearEscena({ lienzo, rotulosEl, meta, base, version, movil, ligera, reducido, dia, minuto, on = {} }) {
  const v = version ? '?v=' + version : '';
  const chico = movil || ligera;
  const kk = chico ? 'm' : 'e';
  const CLAVES = ['c', 'd', 'g'];          // de la más fina a la más gruesa
  const cargador = new THREE.TextureLoader();
  const tex = url => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
  const bins = await Promise.all(CLAVES.map(k => pedir(base + meta.cajas[k][kk].bin + v)));
  const ortos = await Promise.all(CLAVES.map(k => tex(base + meta.cajas[k][kk].orto + v)));
  const G = CLAVES.map((k, i) => D.rejilla(meta.cajas[k].caja, meta.cajas[k][kk], bins[i]));
  const { alturaEn, dentroDe } = D.funcionAltura(G);
  const cam = D.camino(meta);

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: !chico, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !ligera;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.className = 'si-canvas';
  lienzo.prepend(canvas);
  const dprMax = Math.min(devicePixelRatio || 1, ligera ? 1 : 1.5);
  let dpr = dprMax;
  renderer.setPixelRatio(dpr);
  for (const t of ortos) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(chico ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }

  // el estado del bucle y del gesto (arriba: los observadores pueden llamar a pedir1 en cuanto se crean)
  let raf = 0, enPantalla = true, visible = !document.hidden, vivo = true, tAnt = 0, lentos = 0, cuadros = 0;
  let arrastrando = false, px0 = 0, idP = null;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(55, 1, 3, 70000);

  /* ---------- el terreno: cada caja se hunde bajo la siguiente más fina (con margen), y la fina baja sus bordes ---------- */
  const mallas = [];
  G.forEach((Gk, k) => {
    const fina = k > 0 ? G[k - 1] : null, M = fina ? fina.paso * 3 + Gk.paso : 0;
    const geo = malla(Gk, (x, z, i, j) => {
      let h = 0;
      if (fina && dentroDe(fina, x, z, M)) h = k === 1 ? 6 : 30;                     // bajo la caja fina, no se ve
      if (k < G.length - 1 && (i === 0 || j === 0 || i === Gk.nx - 1 || j === Gk.nz - 1)) h += k === 0 ? 1 : 3;   // la falda del borde
      return h;
    });
    const mat = new THREE.MeshLambertMaterial({ map: ortos[k] });
    if (k < G.length - 1) { mat.polygonOffset = true; mat.polygonOffsetFactor = -1 - (G.length - 2 - k); mat.polygonOffsetUnits = -1 - (G.length - 2 - k); }
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true; m.castShadow = true;     // el mapa de sombras solo se rehace al cambiar la hora: barato
    m.matrixAutoUpdate = false;
    escena.add(m); mallas.push(m);
  });

  /* ---------- el camino a Alcaraz: una cinta sobre el terreno que se dibuja hasta uAvance (metros) ---------- */
  // Como una ruta de mapa: núcleo turquesa claro con borde oscuro (se lee sobre el monte, el cultivo y la noche),
  // flechas blancas en el sentido de la marcha en lo ya recorrido, y lo que queda por delante, tenue, para ver
  // adónde va. A lo lejos se ensancha (en el vértice, según la distancia a la cámara) para no quedarse en un hilo.
  const R = meta.camino.xz, n = R.length / 2, ANCHO = chico ? 18 : 14;
  const pos = new Float32Array(n * 2 * 3), largo = new Float32Array(n * 2), lado = new Float32Array(n * 2), lat = new Float32Array(n * 2 * 2), idx = [];
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
    let tx = R[b * 2] - R[a * 2], tz = R[b * 2 + 1] - R[a * 2 + 1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const x = R[k * 2], z = R[k * 2 + 1];
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, px = x - tz * sg * ANCHO / 2, pz = z + tx * sg * ANCHO / 2, v = k * 2 + s;
      pos.set([px, alturaEn(px, pz) + 2.5, pz], v * 3);
      largo[v] = k * meta.camino.paso; lado[v] = sg; lat.set([-tz * sg, tx * sg], v * 2);
    }
    if (k < n - 1) { const o = k * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const cGeo = new THREE.BufferGeometry();
  cGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  cGeo.setAttribute('aLargo', new THREE.BufferAttribute(largo, 1));
  cGeo.setAttribute('aLado', new THREE.BufferAttribute(lado, 1));
  cGeo.setAttribute('aLat', new THREE.BufferAttribute(lat, 2));
  cGeo.setIndex(idx);
  const uCinta = {
    uAvance: { value: cam.L + 20 },
    uNucleo: { value: new THREE.Color('#5FE0D6') },   // turquesa claro (familia de --teal-claro, más vivo)
    uBorde: { value: new THREE.Color('#073B3D') },    // borde oscuro
  };
  // dos pasadas con el mismo trazo: la normal (la tapan las lomas) y una «fantasma» encima de todo, tenue,
  // para que se vea por dónde sigue el camino detrás de un cerro
  const hazMatCinta = fantasma => {
  const cMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, depthTest: !fantasma, fog: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  cMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uCinta);
    sh.vertexShader = 'attribute float aLargo;\nattribute float aLado;\nattribute vec2 aLat;\nvarying float vLargo;\nvarying float vDistC;\nvarying float vLado;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    // a lo lejos, más ancha (unos píxeles siempre) y un poco más alta (que el relieve no se la coma)
    float d = distance((modelMatrix * vec4(position, 1.0)).xyz, cameraPosition);
    float extra = max(0.0, d * ${chico ? '0.0036' : '0.0028'} - ${(ANCHO / 2).toFixed(1)});
    transformed.xz += aLat * extra;
    // y más alta con la distancia: a 1–2 km la profundidad ya no distingue 2,5 m y el trazo salía a rayas
    transformed.y += extra * 0.4 + 1.5 + d * 0.005;
  }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vDistC = -mvPosition.z; vLargo = aLargo; vLado = aLado;');
    sh.fragmentShader = 'uniform float uAvance;\nuniform vec3 uNucleo;\nuniform vec3 uBorde;\nvarying float vLargo;\nvarying float vDistC;\nvarying float vLado;\n' + sh.fragmentShader
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  float l = abs(vLado);
  float borde = smoothstep(.56, .7, l);                                   // el borde oscuro, a los lados
  vec3 col = mix(uNucleo, uBorde, borde);
  float hecho = step(vLargo, uAvance);
  // flechas (en V hacia delante) cada 45 m en lo recorrido
  float f = fract((vLargo + l * 16.0) / 45.0);
  float flecha = smoothstep(.0, .04, f) * (1.0 - smoothstep(.2, .26, f)) * (1.0 - borde);
  col = mix(col, vec3(1.0), flecha * .8 * hecho);
  col = mix(col, vec3(1.0), smoothstep(uAvance - 60.0, uAvance, vLargo) * .6 * hecho);   // la punta, más clara
  // por delante: el mismo trazo, apagado
  col = mix(col, mix(uNucleo, vec3(1.0), .35), (1.0 - hecho) * (1.0 - borde) * .5);
  float alfa = mix(.55, .96, hecho) * smoothstep(8.0, 40.0, vDistC) * ${fantasma ? '.28' : '1.0'};
  gl_FragColor = vec4(col, alfa);`);
  };
  cMat.customProgramCacheKey = () => 'sierra-cinta' + (fantasma ? '-f' : '');
  return cMat;
  };
  const cintaF = new THREE.Mesh(cGeo, hazMatCinta(true));
  cintaF.renderOrder = 1; cintaF.frustumCulled = false;
  escena.add(cintaF);
  const cinta = new THREE.Mesh(cGeo, hazMatCinta(false));
  cinta.renderOrder = 2; cinta.frustumCulled = false;
  escena.add(cinta);

  /* ---------- cielo, luces y niebla ---------- */
  const u = {
    uCen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBrillo: { value: new THREE.Color() },
    uSol: { value: new THREE.Vector3(0, 1, 0) }, uNoche: { value: 0 }, uSolVis: { value: 1 },
  };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT_CIELO, fragmentShader: FRAG_CIELO, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  cupula.scale.setScalar(60000); cupula.frustumCulled = false; cupula.renderOrder = -1;
  escena.add(cupula);
  const lunaMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const lunaS = new THREE.Sprite(lunaMat); lunaS.scale.setScalar(1500); escena.add(lunaS);
  let faseHecha = -1;

  const Gg = G[G.length - 1];
  const centro = new THREE.Vector3((Gg.x0 + Gg.x1) / 2, 1200, (Gg.z0 + Gg.z1) / 2);
  const medio = Math.max(Gg.x1 - Gg.x0, Gg.z1 - Gg.z0) / 2 + 1500;
  const luzSol = new THREE.DirectionalLight(0xffffff, 2);
  luzSol.castShadow = renderer.shadowMap.enabled;
  const tam = chico ? 2048 : 4096;
  luzSol.shadow.mapSize.set(tam, tam);
  Object.assign(luzSol.shadow.camera, { left: -medio, right: medio, top: medio, bottom: -medio, near: 2000, far: 90000 });
  luzSol.shadow.camera.updateProjectionMatrix();
  luzSol.shadow.bias = -.0003; luzSol.shadow.normalBias = chico ? 30 : 18;
  luzSol.target.position.copy(centro);
  escena.add(luzSol, luzSol.target);
  const hemi = new THREE.HemisphereLight(0xbfd2e8, 0x4a4030, 1);
  escena.add(hemi);
  escena.fog = new THREE.FogExp2(0xcfdde8, 2.6e-5);
  const srgb = (c, rgb) => c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
  const dirV = (az, alt) => new THREE.Vector3(...D.direccion(az, alt));

  const dirLuna = new THREE.Vector3(0, -1, 0);
  let horaMin = minuto, luzPendiente = true, ultimoCielo = null;
  /** Pone el cielo de la hora; la dirección de la luz y la sombra, SOLO aquí y en el mismo fotograma. */
  function ponerCielo() {
    const t = instante(dia, horaMin), so = sol(t), lu = luna(t), L = luz(so.alt);
    const dSol = dirV(so.az, so.alt), dLuna = dirV(lu.az, lu.alt);
    srgb(u.uCen.value, L.cen); srgb(u.uHor.value, L.hor); srgb(u.uBrillo.value, L.brillo);
    u.uSol.value.copy(dSol); u.uNoche.value = L.noche;
    u.uSolVis.value = Math.min(1, Math.max(0, (so.alt + 8) / 8));
    escena.fog.color.copy(u.uHor.value).multiplyScalar(.92);
    escena.fog.density = 2.6e-5 * (1 + .5 * L.noche);
    renderer.toneMappingExposure = L.exp;
    const deLuna = so.alt < -4 && lu.alt > 2;
    const dLuz = deLuna ? dLuna : (so.alt > -2 ? dSol : dLuna);
    srgb(luzSol.color, deLuna ? [.66, .74, .92] : L.sol);
    luzSol.intensity = deLuna ? .12 + .38 * lu.fraccion : L.i;
    luzSol.position.copy(dLuz).multiplyScalar(40000).add(centro);
    // sin sombra con la luz a menos de ~4° (se estira kilómetros y barre el llano)
    luzSol.castShadow = renderer.shadowMap.enabled && luzSol.intensity > .08 && dLuz.y > .07;
    renderer.shadowMap.needsUpdate = true;
    srgb(hemi.color, L.hc); srgb(hemi.groundColor, L.hs);
    hemi.intensity = L.hi * (2.4 + .6 * L.noche);          // Lambert en r155+ divide entre π: la luz de cielo, ×2,6 aprox.
    lunaS.visible = lu.alt > -2 && L.noche > .05;
    dirLuna.copy(dLuna);
    lunaMat.opacity = Math.min(1, L.noche * 1.4);
    const f = Math.round(lu.fase * 40) / 40;
    if (f !== faseHecha) { lunaMat.map?.dispose(); lunaMat.map = texturaLuna(f); lunaMat.needsUpdate = true; faseHecha = f; }
    ultimoCielo = { so, lu };
  }

  /* ---------- la cámara: pose actual, destino, el recorrido del camino y el gesto ---------- */
  const poseA = D.poseAldea(meta, alturaEn);
  let modo = 'aldea';
  let pose = { ...poseA, pos: poseA.pos.slice() }, desde = null, hacia = null, tAnim = 0, durAnim = 1;
  let giroV = 0;
  let viaje = null;                       // el recorrido del camino: { t, dur }
  let rumboOrbita = poseA.rumbo;
  const DUR_CAMINO = 18;                  // s para los 7 km (con 11 iba a casi 1 km/s en el centro y cualquier quiebro temblaba)
  function aplicarPose(p) {
    camara.position.set(...p.pos);
    const { f, u: up } = D.ejes(p);
    camara.up.set(...up);
    camara.lookAt(p.pos[0] + f[0], p.pos[1] + f[1], p.pos[2] + f[2]);
    const asp = (lienzo.clientWidth || 1) / (lienzo.clientHeight || 1);
    camara.aspect = asp;
    camara.fov = D.fovVertical(p.hfov, asp);
    camara.near = modo === 'arriba' ? 40 : 3;
    camara.updateProjectionMatrix();
    lunaS.position.copy(dirLuna).multiplyScalar(50000).add(camara.position);
  }
  const suave = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function irA(p, dur = 1.6) {
    if (reducido || dur === 0) { pose = p; desde = hacia = null; pedir1(); return; }
    desde = { ...pose, pos: pose.pos.slice() }; hacia = p; tAnim = 0; durAnim = dur; pedir1();
  }
  function avisar(llegado = false) {
    const t = viaje ? (viaje.tt || 0) : (modo === 'camino' ? 1 : 0);
    on.cambio && on.cambio({ modo, km: t * cam.km, carretera: modo === 'camino' ? cam.carretera(t * cam.L) : '', llegado });
  }

  /* ---------- rótulos (DOM): montes, pueblos, el castillo, la microrreserva y las casas ---------- */
  const rot = [];
  const hazRotulo = (o, clase, texto, sub) => {
    const el = document.createElement('span');
    el.className = 'si-rotulo ' + clase;
    el.innerHTML = `<b></b>${sub ? '<small></small>' : ''}`;
    el.querySelector('b').textContent = texto;
    if (sub) el.querySelector('small').textContent = sub;
    rotulosEl.append(el);
    rot.push({ el, x: o.x, y: o.y, z: o.z, clase, prioridad: o.prioridad || 1, visto: false, w: 0 });
  };
  for (const p of meta.picos) hazRotulo({ x: p.x, z: p.z, y: p.y + 8, prioridad: p.prioridad }, 'pico', p.nombre, D.fmtCota(p.ele));
  for (const l of meta.lugares) {
    if (l.tipo === 'aldea' && l.nombre === 'Canaleja') continue;         // la aldea la rotula «Casas La Aldea»
    const alto = l.tipo === 'paraje' ? 60 : l.tipo === 'castillo' ? 25 : 20;
    hazRotulo({ x: l.x, z: l.z, y: alturaEn(l.x, l.z) + alto, prioridad: l.tipo === 'pueblo' || l.tipo === 'castillo' ? 1 : 2 }, l.tipo, l.nombre);
  }
  hazRotulo({ x: 0, z: 0, y: alturaEn(0, 0) + 12, prioridad: 0 }, 'casa', 'Casas La Aldea');

  let ultVis = 0;
  function colocarRotulos(forzarVis) {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    const pr = D.proyector(pose, W, H);
    const ahoraT = performance.now(), toca = forzarVis || ahoraT - ultVis > 240;
    if (toca) ultVis = ahoraT;
    const ojo = pose.pos, usados = [];
    const orden = rot.slice().sort((a, b) => a.prioridad - b.prioridad);
    for (const r of orden) {
      const p = pr(r.x, r.y, r.z);
      let ver = !!p && p[0] > -40 && p[0] < W + 40 && p[1] > 10 && p[1] < H - 6;
      if (ver && r.clase === 'casa' && modo === 'aldea') ver = false;                    // estás encima
      if (ver && r.clase === 'aldea' && modo !== 'arriba') ver = false;
      if (ver && r.clase === 'paraje' && modo === 'aldea') ver = false;
      if (ver && p[2] < 250 && r.clase !== 'casa') ver = false;                        // demasiado cerca: tapa la vista
      if (ver && toca) r.visto = D.seVe(ojo, r.x, r.y, r.z, alturaEn, modo === 'arriba' ? 12 : 3);
      if (ver) ver = r.visto;
      if (ver) {
        r.w = r.w || (r.el.firstChild.offsetWidth || 90) + 8;
        const m = 8, w = r.w, h = r.clase === 'pico' ? 42 : 28;
        const cx = Math.min(Math.max(p[0], m + w / 2), W - m - w / 2), x0 = cx - w / 2, y0 = p[1] - h - 14;
        if (y0 < 4 || usados.some(c => x0 < c[2] && x0 + w > c[0] && y0 < c[3] && y0 + h > c[1])) ver = false;
        else { usados.push([x0, y0, x0 + w, y0 + h]); r.dx = cx - p[0]; }
      }
      r.el.classList.toggle('si-visible', ver);
      if (ver) { r.el.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0)`; r.el.style.setProperty('--dx', `${(r.dx || 0).toFixed(1)}px`); }
    }
  }

  /* ---------- tamaño y calidad ---------- */
  let W0 = 0, H0 = 0;
  function medir() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    if (!W || !H || (W === W0 && H === H0)) return;
    W0 = W; H0 = H;
    renderer.setSize(W, H, false);
    pedir1();
  }
  const ro = new ResizeObserver(medir); ro.observe(lienzo);
  const verFps = new URLSearchParams(location.search).has('fps');
  let fpsEl = null; const marcas = [];
  if (verFps) { fpsEl = document.createElement('output'); fpsEl.className = 'si-fps'; lienzo.append(fpsEl); }

  /* ---------- el bucle: solo cuando algo cambia ---------- */
  function pedir1() { if (!raf && vivo && enPantalla && visible) raf = requestAnimationFrame(cuadro); }
  function cuadro(t) {
    raf = 0;
    const dt = tAnt ? Math.min(.1, (t - tAnt) / 1000) : 1 / 60; tAnt = t;
    let sigue = false;
    if (hacia) {
      tAnim = Math.min(1, tAnim + dt / durAnim);
      pose = D.mezclaPose(desde, hacia, suave(tAnim));
      // al subir, la altura va por delante (y al bajar, por detrás): la cámara no atraviesa las lomas
      const sube = hacia.pos[1] > desde.pos[1], ty = sube ? 1 - Math.pow(1 - tAnim, 3) : Math.pow(tAnim, 3);
      pose.pos[1] = desde.pos[1] + (hacia.pos[1] - desde.pos[1]) * ty;
      if (tAnim < 1) pose.pos[1] = Math.max(pose.pos[1], alturaEn(pose.pos[0], pose.pos[2]) + 30);
      if (tAnim >= 1) { pose = hacia; hacia = desde = null; if (viaje) sigue = true; } else sigue = true;     // tras el paso, el viaje (si lo hay)
    } else if (viaje) {
      // el recorrido: velocidad suave al arrancar y al llegar; la cinta se dibuja hasta donde va la cámara
      viaje.t = Math.min(1, viaje.t + dt / DUR_CAMINO);
      const tt = suave(viaje.t), obj = D.poseCamino(meta, alturaEn, tt, cam);
      // la mirada sigue a la carretera con retraso (filtro de primer orden): en las curvas cerradas no da tirones
      const ant = viaje.ant || pose, a = 1 - Math.exp(-dt * 2.2), dr = ((obj.rumbo - ant.rumbo + 540) % 360) - 180;
      pose = { ...obj, rumbo: (ant.rumbo + dr * a + 360) % 360, elev: ant.elev + (obj.elev - ant.elev) * a };
      viaje.ant = pose;
      uCinta.uAvance.value = tt * cam.L + 30;
      viaje.tt = tt;
      if (viaje.t >= 1) {
        viaje = null; uCinta.uAvance.value = cam.L + 20;
        irA(D.poseCamino(meta, alturaEn, 1, cam), .9);        // lo que quede del retraso, suave
        avisar(true); sigue = true;
      } else { sigue = true; avisar(); }
    }
    if (Math.abs(giroV) > .01 && !arrastrando) {
      girarYa(giroV * dt * 60); giroV *= Math.pow(.86, dt * 60); sigue = true;
    } else if (!arrastrando) giroV = 0;
    if (luzPendiente) { ponerCielo(); luzPendiente = false; }
    aplicarPose(pose);
    renderer.render(escena, camara);
    colocarRotulos(!sigue);
    on.cuadro && on.cuadro({ pose, modo });
    // calidad automática: si van muchos cuadros lentos seguidos en movimiento, baja la resolución
    if (sigue || arrastrando) {
      cuadros++;
      if (dt > 1 / 34) lentos++;
      if (cuadros >= 40) {
        if (lentos > 24 && dpr > .75) { dpr = Math.max(.75, dpr - .35); renderer.setPixelRatio(dpr); W0 = 0; medir(); }
        cuadros = lentos = 0;
      }
    }
    if (verFps) {
      marcas.push(t); while (marcas.length && t - marcas[0] > 1000) marcas.shift();
      fpsEl.textContent = `${marcas.length} fps · dpr ${dpr.toFixed(2)}`;
      sigue = true;
    }
    if (sigue || arrastrando) pedir1(); else tAnt = 0;
  }

  /* ---------- el gesto: arrastrar a los lados gira (touch-action: pan-y deja bajar la página) ---------- */
  function girarYa(grados, delev = 0) {
    if (hacia) { pose = hacia; hacia = desde = null; }
    if (viaje) return;                                  // durante el recorrido no se gira: se mira el camino
    if (modo === 'arriba') {
      rumboOrbita = (rumboOrbita + grados + 360) % 360;
      pose = D.poseArriba(meta, rumboOrbita, alturaEn);
    } else {
      pose = { ...pose, rumbo: (pose.rumbo + grados + 360) % 360, elev: Math.max(-30, Math.min(35, pose.elev + delev)) };
    }
    on.gesto && on.gesto();
    pedir1();
  }
  let py0v = 0;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    arrastrando = true; idP = e.pointerId; px0 = e.clientX; py0v = e.clientY; giroV = 0;
    canvas.setPointerCapture(e.pointerId);
    lienzo.classList.add('si-arrastra');
  });
  canvas.addEventListener('pointermove', e => {
    if (!arrastrando || e.pointerId !== idP) return;
    const dx = e.clientX - px0, dy = e.clientY - py0v; px0 = e.clientX; py0v = e.clientY;
    const k = pose.hfov / (lienzo.clientWidth || 800);          // grados por píxel: lo de debajo del dedo se queda debajo
    const g = (modo === 'arriba' ? dx : -dx) * k;
    giroV = giroV * .5 + g * .5;
    girarYa(g, e.pointerType === 'mouse' && modo !== 'arriba' ? dy * k : 0);
  });
  const soltar = e => {
    if (!arrastrando || (e && e.pointerId !== idP)) return;
    arrastrando = false; lienzo.classList.remove('si-arrastra');
    if (reducido) giroV = 0;
    pedir1();
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('lostpointercapture', soltar);
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: -6, ArrowRight: 6 }[e.key];
    if (k == null) return;
    e.preventDefault();
    girarYa(modo === 'arriba' ? -k : k);
  });

  /* ---------- pausa fuera de pantalla y con la pestaña oculta ---------- */
  const io = new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; if (enPantalla) pedir1(); }, { rootMargin: '120px 0px' });
  io.observe(lienzo);
  const visib = () => { visible = !document.hidden; if (visible) pedir1(); };
  document.addEventListener('visibilitychange', visib);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.perdido && on.perdido(); });

  /* ---------- primer cuadro: compilar y subir texturas antes de enseñar ---------- */
  ponerCielo(); luzPendiente = false;
  aplicarPose(pose);
  medir();
  if (renderer.compileAsync) await renderer.compileAsync(escena, camara);
  for (const t of ortos) renderer.initTexture?.(t);
  renderer.render(escena, camara);
  colocarRotulos(true);

  return {
    canvas,
    modo(m) {
      const antes = modo;
      modo = m; viaje = null; giroV = 0;
      if (m === 'aldea') { uCinta.uAvance.value = cam.L + 20; irA({ ...poseA, pos: poseA.pos.slice() }, antes === 'aldea' ? 1 : 2); }
      else if (m === 'arriba') { uCinta.uAvance.value = cam.L + 20; rumboOrbita = pose.rumbo; irA(D.poseArriba(meta, rumboOrbita, alturaEn), 2.2); }
      else if (m === 'camino') {
        if (reducido) { pose = D.poseCamino(meta, alturaEn, 1, cam); uCinta.uAvance.value = cam.L + 20; avisar(true); pedir1(); return; }
        // primero baja (o sube) al principio del camino; luego lo recorre
        // primero va al principio del camino (el bucle no avanza el viaje mientras dura ese paso); luego lo recorre
        uCinta.uAvance.value = 0;
        irA(D.poseCamino(meta, alturaEn, 0, cam), antes === 'arriba' ? 2.2 : 1.3);
        viaje = { t: 0, tt: 0 };
      }
      avisar();
    },
    volverAlInicio() { this.modo('aldea'); },
    hora(min) { horaMin = min; luzPendiente = true; pedir1(); },
    cielo: () => ultimoCielo,
    alturaEn,
    desmontar() {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', visib);
      escena.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      renderer.dispose(); canvas.remove(); rotulosEl.textContent = '';
    },
  };
}
