// Rellena en index.html lo que sale de otros ficheros, entre sus marcas (se puede repetir: deja lo mismo):
//   - <!-- PORTADA C --> … <!-- /PORTADA C -->: el HTML de js/portada-c.js, tal cual (la foto es el LCP);
//   - <!-- GALERIA casa --> … <!-- /GALERIA casa -->: las fotos por estancias de img/casas/lista.json
//     (las escribe scripts/imagenes.py);
//   - <!-- ICONOS --> … <!-- /ICONOS -->: el sprite de Phosphor, solo si se pasa un fichero con los <symbol>.
// Uso: node scripts/montar-html.mjs [sprite.txt]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ruta = f => join(RAIZ, f);
let html = readFileSync(ruta('index.html'), 'utf8').replace(/\r\n/g, '\n');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function entre(marca, dentro) {
  const re = new RegExp(`<!-- ${marca} -->[\\s\\S]*?<!-- /${marca} -->`);
  if (!re.test(html)) throw new Error(`falta la marca <!-- ${marca} --> en index.html`);
  html = html.replace(re, () => `<!-- ${marca} -->\n${dentro}\n<!-- /${marca} -->`);
}

// 1. la portada que va pintada en index.html (la C; tras quitar-portada.mjs, la que se quedó)
for (const x of ['a', 'b', 'c']) {
  const X = x.toUpperCase();
  if (!html.includes(`<!-- PORTADA ${X} -->`) || !existsSync(ruta(`js/portada-${x}.js`))) continue;
  const js = readFileSync(ruta(`js/portada-${x}.js`), 'utf8').replace(/\r\n/g, '\n');
  const bloque = js.match(new RegExp(`<!-- PORTADA ${X} -->\\n([\\s\\S]*?)\\n<!-- /PORTADA ${X} -->`));
  if (!bloque) throw new Error(`no encuentro el HTML de la portada ${X} en js/portada-${x}.js`);
  if (bloque[1].includes('${')) throw new Error(`el HTML de la portada ${X} no puede llevar \${…}`);
  entre(`PORTADA ${X}`, bloque[1]);
}

// 2. las galerías por estancias
const NOMBRES = { tejas: 'Las Tejas', bodega: 'La Bodega', palomar: 'El Palomar', higuera: 'La Higuera', callejon: 'El Callejón' };
const lista = JSON.parse(readFileSync(ruta('img/casas/lista.json'), 'utf8'));
for (const [casa, fotos] of Object.entries(lista.casas)) {
  const grupos = [];
  for (const f of fotos) {
    let g = grupos.find(x => x.estancia === f.estancia);
    if (!g) grupos.push(g = { estancia: f.estancia, fotos: [] });
    g.fotos.push(f);
  }
  const boton = f => {
    const vertical = f.p.h > f.p.w;
    return `            <button class="foto${vertical ? ' vertical' : ''}" type="button" data-foto="${f.nombre}" data-grande="img/casas/${f.g.fichero}" data-gw="${f.g.w}" data-gh="${f.g.h}" aria-label="Ver la foto: ${esc(f.alt)}">` +
      `<img src="img/casas/${f.p.fichero}" width="${f.p.w}" height="${f.p.h}" alt="${esc(f.alt)}" loading="lazy" decoding="async"></button>`;
  };
  const dentro = `        <div class="tira" data-serie="${casa}" role="group" aria-label="Fotos de ${NOMBRES[casa]}, por estancias">\n` +
    grupos.map(g => `          <div class="tira-grupo">\n            <p class="tira-tit">${esc(g.estancia)}</p>\n            <div class="tira-fotos">\n${g.fotos.map(boton).join('\n')}\n            </div>\n          </div>`).join('\n') +
    '\n        </div>';
  entre(`GALERIA ${casa}`, dentro);
}

// 3. los iconos (solo si se pasa el fichero)
if (process.argv[2]) {
  const sprite = readFileSync(process.argv[2], 'utf8').trim();
  if (html.includes('<!-- ICONOS -->\n') && !html.includes('<!-- /ICONOS -->')) html = html.replace('<!-- ICONOS -->\n', '<!-- ICONOS -->\n<!-- /ICONOS -->\n');
  entre('ICONOS', `<svg class="sprite" aria-hidden="true" focusable="false">\n${sprite.replace(/^<svg[^>]*>\s*|\s*<\/svg>$/g, '')}\n</svg>`);
}

writeFileSync(ruta('index.html'), html);
console.log('index.html: portada, galerías' +(process.argv[2] ? ' e iconos' : '') + ' al día');
