// Casas La Aldea · prueba la receta «Quitar el mando» del README sobre COPIAS de la web (la web no se toca).
// Uso: node scripts/probar-quitar.mjs                 (las tres recetas: se queda la A, la B o la C)
//      node scripts/probar-quitar.mjs b               (solo una)
//      SIN_VERIFICAR=1 node scripts/probar-quitar.mjs (solo la receta y las referencias, sin navegador)
// En cada copia: quitar-portada → no queda ninguna referencia → comprobar-codigo → verificar.mjs (puerto 9058,
// sin la medida de rendimiento). verificar abre un navegador: una receta detrás de otra, nunca a la vez.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const recetas = process.argv[2] ? [process.argv[2]] : ['a', 'b', 'c'];
const FUERA = new Set(['ref', '.git', 'node_modules']);
let mal = 0;

for (const portada of recetas) {
  const otras = ['a', 'b', 'c'].filter(x => x !== portada);
  if (!fs.existsSync(path.join(RAIZ, `js/portada-${portada}.js`))) { console.log(`\n· la portada ${portada.toUpperCase()} no existe: receta sin probar`); continue; }
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), `aldea-quitar-${portada}-`));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: f => !FUERA.has(path.relative(RAIZ, f).split(path.sep)[0]) });
  console.log(`\n=== Receta: se queda la portada ${portada.toUpperCase()} ===`);
  const corre = (...a) => execFileSync(process.execPath, a, { cwd: copia, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try { process.stdout.write(corre('scripts/quitar-portada.mjs', portada)); }
  catch (e) { console.log('✘ la receta falla:', e.stderr || e.message); mal++; fs.rmSync(copia, { recursive: true, force: true }); continue; }

  const ficheros = ['index.html', 'js/main.js', 'css/estilo.css', 'js/portada-comun.js', `js/portada-${portada}.js`, `css/portada-${portada}.css`, 'js/reserva.js'].filter(f => fs.existsSync(path.join(copia, f)));
  const prohibidas = ['MANDO DE', "q.has('revision')", "q.get('portada')", 'id="mando"', 'cambiarPortada', 'marcarMando', 'ponerEnUrl', 'solo-mando', 'solo-portada', 'html.revision',
    ...otras.flatMap(x => [`portada-${x}.js`, `portada-${x}.css`]), ...(portada === 'b' ? [] : ['LUZ DE PORTADA', 'FOTO_LUZ'])];
  const quedan = [];
  for (const f of ficheros) {
    const s = fs.readFileSync(path.join(copia, f), 'utf8');
    for (const p of prohibidas) if (s.includes(p)) quedan.push(`${f}: «${p}»`);
  }
  for (const x of otras) for (const f of [`js/portada-${x}.js`, `css/portada-${x}.css`]) if (fs.existsSync(path.join(copia, f))) quedan.push(`sigue el fichero ${f}`);
  const html = fs.readFileSync(path.join(copia, 'index.html'), 'utf8');
  if (!html.includes(`href="css/portada-${portada}.css" id="css-portada"`)) quedan.push(`index.html: no enlaza css/portada-${portada}.css`);
  if (!html.includes(`h.dataset.portada = '${portada}'`)) quedan.push(`index.html: el <head> no pone data-portada="${portada}"`);
  if (!html.includes(`<!-- PORTADA ${portada.toUpperCase()} -->`)) quedan.push(`index.html: no lleva pintada la portada ${portada.toUpperCase()}`);
  // las imágenes que se quedan: todas las que cita lo que queda existen
  for (const f of ['index.html', `js/portada-${portada}.js`, `css/portada-${portada}.css`]) {
    const s = fs.readFileSync(path.join(copia, f), 'utf8');
    for (const m of s.matchAll(/img\/[\w./-]+\.(?:webp|jpg|png|svg)/g)) if (!fs.existsSync(path.join(copia, m[0]))) quedan.push(`${f}: falta ${m[0]}`);
  }
  if (quedan.length) { mal++; console.log('✘ quedan referencias o faltan cosas:\n  ' + [...new Set(quedan)].join('\n  ')); }
  else console.log('✔ no queda ninguna referencia al mando ni a las otras portadas, y no falta ninguna imagen');

  const comprobador = path.resolve(RAIZ, '..', 'plantillas-negocios-web', 'scripts', 'comprobar-codigo.mjs');
  if (fs.existsSync(comprobador)) {
    try { execFileSync(process.execPath, [comprobador, copia], { encoding: 'utf8', stdio: 'pipe' }); console.log('✔ comprobar-codigo: nada prohibido'); }
    catch (e) { mal++; console.log('✘ comprobar-codigo:\n' + (e.stdout || e.message)); }
  }

  if (!process.env.SIN_VERIFICAR) {
    try {
      const salida = execFileSync(process.execPath, ['verificar.mjs'], { cwd: copia, encoding: 'utf8', env: { ...process.env, PUERTO: '9058', SIN_RENDIMIENTO: '1' }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });
      console.log('✔ verificar.mjs en la copia: ' + salida.trim().split('\n').pop());
    } catch (e) { mal++; console.log('✘ verificar.mjs en la copia:\n' + (e.stdout || '').split('\n').filter(l => l.startsWith('✘')).join('\n') + '\n' + (e.stdout || e.stderr || e.message).trim().split('\n').pop()); }
  }
  fs.rmSync(copia, { recursive: true, force: true });
}
console.log(mal ? `\n${mal} problemas en las recetas` : '\nLas recetas funcionan');
process.exit(mal ? 1 : 0);
