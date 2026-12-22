// Casas La Aldea · deja UNA portada y quita las otras dos y el mando de la reunión (PLIEGO §5: el mando nunca
// viaja al sitio del cliente). Uso (desde la carpeta de la web):  node scripts/quitar-portada.mjs a|b|c  (la que se QUEDA)
// Lo comprueba scripts/probar-quitar.mjs sobre copias (README, «Quitar el mando»).
//
// Qué hace, con las marcas que hay en el código:
//  - borra los bloques «MANDO DE PORTADA» (index.html, js/portada-comun.js y css/estilo.css) y las líneas
//    marcadas «solo-mando-portada»;
//  - borra las líneas «solo-portada-<x>» de las que se van (la precarga de la foto de la C, los import);
//  - si no se queda la B, borra el bloque «LUZ DE PORTADA B» del <head> (la foto con la luz de ahora);
//  - si se queda la A o la B: en index.html cambia el HTML de la C (entre <!-- PORTADA C --> y su cierre) por el
//    de la que se queda, sacado tal cual de su js/portada-x.js; el <head> pone data-portada y enlaza su hoja;
//  - borra js/portada-<x>.js y css/portada-<x>.css de las que se van y las imágenes que solo usaban ellas.
// Se niega a escribir si un fichero pierde más líneas de las que tocan las marcas (PLIEGO §6, «Parchear archivos»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const deja = (process.argv[2] || '').toLowerCase();
if (!['a', 'b', 'c'].includes(deja)) { console.error('Uso: node scripts/quitar-portada.mjs a|b|c  (la portada que se QUEDA)'); process.exit(2); }
const quitan = ['a', 'b', 'c'].filter(x => x !== deja);
const D = deja.toUpperCase();
const L = f => path.join(RAIZ, f);
const existe = f => fs.existsSync(L(f));
const lee = f => fs.readFileSync(L(f), 'utf8').replace(/\r\n/g, '\n');   // CRLF fuera: si no, los cortes no encuentran nada

if (!lee('index.html').includes('MANDO DE PORTADA') && quitan.every(x => !existe(`js/portada-${x}.js`))) {
  console.error('Las otras portadas y el mando ya no están: no hay nada que quitar.'); process.exit(1);
}
if (!existe(`js/portada-${deja}.js`)) { console.error(`No está js/portada-${deja}.js: no se puede dejar la ${D}.`); process.exit(1); }

// bloque entre la línea que abre la marca y la que la cierra (ambas incluidas); devuelve también cuántas quitó
function sinBloque(s, marca) {
  const fuera = []; let dentro = 0, quitadas = 0;
  for (const l of s.split('\n')) {
    const cierra = l.includes('/' + marca);
    const abre = !cierra && new RegExp(`(^|[^/])${marca}\\b`).test(l);
    if (abre) { dentro++; quitadas++; continue; }
    if (cierra) { dentro = Math.max(0, dentro - 1); quitadas++; continue; }
    if (dentro) { quitadas++; continue; }
    fuera.push(l);
  }
  if (dentro) throw new Error(`el bloque ${marca} no se cierra`);
  return [fuera.join('\n'), quitadas];
}
const sinLineas = (s, marca) => { const a = s.split('\n'); const b = a.filter(l => !l.includes(marca)); return [b.join('\n'), a.length - b.length]; };
// en las líneas que se quedan, la marca sobra: fuera el comentario, la línea sigue
const sinMarca = (s, marca) => s.replace(new RegExp(`\\s*(<!--\\s*${marca}\\s*-->|//\\s*${marca})`, 'g'), '');
// el HTML de una portada, tal cual está en su módulo (entre sus marcas, ellas incluidas)
function htmlDe(x) {
  const X = x.toUpperCase();
  const m = lee(`js/portada-${x}.js`).match(new RegExp(`<!-- PORTADA ${X} -->\\n[\\s\\S]*?\\n<!-- /PORTADA ${X} -->`));
  if (!m) throw new Error(`no encuentro el HTML de la portada ${X} en js/portada-${x}.js`);
  if (m[0].includes('${')) throw new Error(`el HTML de la portada ${X} lleva \${…}: no se puede copiar tal cual`);
  return m[0];
}
// cambia el HTML de la C de index.html por el de la que se queda (cuenta lo que cambian las líneas)
function cambiaPortada(s) {
  if (deja === 'c') return [s, 0];
  const re = /<!-- PORTADA C -->\n[\s\S]*?\n<!-- \/PORTADA C -->/;
  if (!re.test(s)) throw new Error('index.html: no está el bloque <!-- PORTADA C -->');
  const nuevo = s.replace(re, () => htmlDe(deja));
  return [nuevo, s.split('\n').length - nuevo.split('\n').length];
}

// cambia un fichero y comprueba que solo pierde las líneas que tocan las marcas y que sigue teniendo lo esencial
function cambia(f, pasos, esencial) {
  const antes = lee(f);
  let s = antes, quitadas = 0;
  for (const p of pasos) { const r = p(s); if (Array.isArray(r)) { s = r[0]; quitadas += r[1]; } else s = r; }
  const perdidas = antes.split('\n').length - s.split('\n').length;
  if (perdidas !== quitadas) throw new Error(`${f}: pierde ${perdidas} líneas y las marcas solo tocan ${quitadas}; no se escribe`);
  for (const e of esencial) if (!s.includes(e)) throw new Error(`${f}: tras quitar ya no está «${e}»; no se escribe`);
  return () => { fs.writeFileSync(L(f), s); console.log(`${f}: ${quitadas >= 0 ? '−' : '+'}${Math.abs(quitadas)} líneas`); };
}

// imágenes que pueden quedarse sin nadie: las que citan las que se van, y sus series (la de la luz de la B)
const refs = t => [...t.matchAll(/(?:img|data)\/[\w./-]+\.(?:webp|jpg|jpeg|png|svg|json)/g)].map(m => m[0]);
const SERIES = { a: /^aldea-aire-(1280|2048)\.webp$/, b: /^(aldea-aire-2[\w-]*|piscina-aerea-\d+)\.webp$/, c: /^(piscina-noche-\d+\.webp|agua-mascara\.png)$/ };
const candidatos = new Set();
for (const x of quitan) {
  if (existe(`js/portada-${x}.js`)) refs(lee(`js/portada-${x}.js`)).forEach(r => candidatos.add(r));
  if (existe(`css/portada-${x}.css`)) refs(lee(`css/portada-${x}.css`)).forEach(r => candidatos.add(r));
  lee('index.html').split('\n').filter(l => l.includes(`solo-portada-${x}`)).flatMap(refs).forEach(r => candidatos.add(r));
  for (const f of fs.readdirSync(L('img'))) if (SERIES[x].test(f)) candidatos.add('img/' + f);
}

let escribir;
try {
  const pasosHead = [
    s => sinBloque(s, 'MANDO DE PORTADA'),
    s => sinLineas(s, 'solo-mando-portada'),
    ...quitan.map(x => s => sinLineas(s, `solo-portada-${x}`)),
    s => sinMarca(s, `solo-portada-${deja}`),
    s => (deja === 'b' ? s : sinBloque(s, 'LUZ DE PORTADA B')),
    cambiaPortada,
    s => s.replace("h.dataset.portada = 'c';", `h.dataset.portada = '${deja}';`).replace('href="css/portada-c.css" id="css-portada"', `href="css/portada-${deja}.css" id="css-portada"`),
  ];
  escribir = [
    cambia('index.html', pasosHead, ['</html>', 'id="portada"', `h.dataset.portada = '${deja}'`, `css/portada-${deja}.css`, `<!-- PORTADA ${D} -->`, 'id="titulo-portada"']),
    cambia('js/portada-comun.js', [
      s => sinBloque(s, 'MANDO DE PORTADA'),
      s => sinLineas(s, 'solo-mando-portada'),
      ...quitan.map(x => s => sinLineas(s, `solo-portada-${x}`)),
      s => sinMarca(s, `solo-portada-${deja}`),
    ], ['export function arrancar', `import('./portada-${deja}.js')`, 'export function recursos']),
    cambia('css/estilo.css', [
      s => sinBloque(s, 'MANDO DE PORTADA'),
      s => sinLineas(s, 'solo-mando-portada'),
    ], ['.cookies:not([hidden])', '.portada {']),
  ];
} catch (e) { console.error('✘ ' + e.message); process.exit(1); }
escribir.forEach(f => f());

// ---- ficheros de las otras portadas, y las imágenes que ya no usa nadie ----
for (const x of quitan) for (const f of [`js/portada-${x}.js`, `css/portada-${x}.css`]) if (existe(f)) { fs.rmSync(L(f)); console.log('borrado ' + f); }
const textos = [];
const recoge = d => { if (!existe(d)) return; for (const e of fs.readdirSync(L(d), { withFileTypes: true })) {
  const r = path.posix.join(d, e.name);
  if (e.isDirectory()) { if (e.name !== 'vendor') recoge(r); }
  else if (/\.(js|mjs|css|html|json)$/.test(e.name)) textos.push(lee(r));
} };
recoge('js'); recoge('css'); recoge('data');
for (const f of fs.readdirSync(RAIZ)) if (f.endsWith('.html')) textos.push(lee(f));
for (const c of candidatos) {
  const nombre = path.posix.basename(c);
  if (!existe(c) || textos.some(t => t.includes(c) || t.includes(nombre))) continue;
  fs.rmSync(L(c)); console.log('borrado ' + c);
}
console.log(`Listo: queda la portada ${D}; las otras y el mando, fuera.`);
