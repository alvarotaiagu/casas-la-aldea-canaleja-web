/* ------------------------------------------------------------------
   Casas La Aldea · reserva.js (agente Web)
   Simulador de reservas, para enseñar cómo sería uno propio en su web. Hoy
   se reserva llamando o escribiendo (su web no tiene motor). Decisión de
   Álvaro: solo simulador, marcado como tal; sin Booking ni WhatsApp.
   - Eliges una casa, varias o todas; las fechas; las personas. Avisa si no
     cabéis. No pide datos personales ni guarda ni envía nada.
   - Precios: los de sus fichas (config.js). Por noche: entre semana, viernes
     y sábado (fin de semana) y festivos. Lo que es SUPUESTO se dice en la
     página (#motor-supuestos): qué noches son de fin de semana y de festivo,
     el precio de festivo de El Palomar y La Higuera (su ficha no lo da: el
     de fin de semana) y la supletoria por noche.
   - Festivos: los nacionales, Jueves Santo y el 31 de mayo (Castilla-La
     Mancha), para este año y el siguiente, con sus puentes. No están
     comprobados con el calendario oficial del año: se dice.
   - Mínimos de noches: los publicados (agosto, fin de semana, festivos);
     con varias casas manda el mayor.
   - Las noches ocupadas son DE EJEMPLO, deterministas por casa y año; con
     varias casas, una noche está libre solo si lo está en todas.
   Al final: «Llamar» (tel:) y «Escribir» (mailto: con casas, fechas y
   personas ya escritas).
   ------------------------------------------------------------------ */
const raiz = document.getElementById('motor');
if (raiz) iniciar();

function iniciar() {
  const C = window.ALDEA_CONFIG || {};
  const CASAS = (C.casas || []).filter(c => c && c.id);
  const TEL = C.telefonoEnlace || '+34670482527', EMAIL = C.email || 'info@casaslaaldea.es';
  const MESES = 12;

  /* ---------- fechas como claves 'aaaa-mm-dd' ---------- */
  const dos = n => String(n).padStart(2, '0');
  const clave = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const fecha = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const suma = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
  const noches = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
  const HOY = clave(new Date());
  const fLarga = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const fCorta = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const fMensaje = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' });
  const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
  const eur = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0€';
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  function pascua(y) {   // domingo de Pascua (algoritmo de Meeus)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return clave(new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
  }

  /* ---------- noches de festivo y de puente (SUPUESTO: qué noches cuentan) ---------- */
  const festivos = new Set();   // los días de fiesta (para marcarlos en el calendario)
  const nochesFestivo = new Set();
  {
    const y0 = +HOY.slice(0, 4);
    const marcar = (k, c) => { for (let i = 0; i < c; i++) nochesFestivo.add(suma(k, i)); };
    for (const y of [y0, y0 + 1]) {
      const p = pascua(y);
      // Semana Santa: Jueves Santo (Castilla-La Mancha) y Viernes Santo; noches de miércoles a sábado
      festivos.add(suma(p, -3)); festivos.add(suma(p, -2));
      marcar(suma(p, -4), 4);
      // nacionales y el Día de Castilla-La Mancha: la noche de antes y, si caen junto al fin de semana, el puente
      for (const md of ['01-01', '01-06', '05-01', '05-31', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25']) {
        const k = `${y}-${md}`, dia = fecha(k).getDay();
        festivos.add(k);
        if (dia === 1) marcar(suma(k, -3), 3);          // lunes: viernes, sábado y domingo
        else if (dia === 2) marcar(suma(k, -4), 4);     // martes: de viernes a lunes
        else if (dia === 4) marcar(suma(k, -1), 4);     // jueves: de miércoles a sábado
        else if (dia === 5) marcar(suma(k, -1), 3);     // viernes: de jueves a sábado
        else marcar(suma(k, -1), 1);
      }
    }
  }
  const esFestivo = k => nochesFestivo.has(k);
  const esFinde = k => { const d = fecha(k).getDay(); return d === 5 || d === 6; };   // las noches del viernes y del sábado
  const esAgosto = k => k.slice(5, 7) === '08';
  const tipo = k => (esFestivo(k) ? 'festivo' : esFinde(k) ? 'finde' : 'entre');
  /** precio de la noche `k` en la casa `c` */
  function precio(c, k) {
    const t = tipo(k);
    if (t === 'festivo') return c.festivo ?? c.finde;   // sin precio de festivo publicado: el de fin de semana (supuesto)
    return t === 'finde' ? c.finde : c.entreSemana;
  }
  /** el mínimo de noches de una casa para una estancia (los publicados; el mayor que toque) */
  function minimo(c, entrada, salida) {
    let m = c.min || 1, por = c.min ? 'entre semana' : '';
    for (let k = entrada; k < salida; k = suma(k, 1)) {
      if (esAgosto(k) && c.minAgosto && c.minAgosto > m) { m = c.minAgosto; por = 'en agosto'; }
      if (esFestivo(k) && c.minFestivo && c.minFestivo > m) { m = c.minFestivo; por = 'en puentes y festivos'; }
      if ((esFinde(k) || esFestivo(k)) && c.minFinde && c.minFinde > m) { m = c.minFinde; por = 'en fin de semana'; }
    }
    return { m, por };
  }

  /* ---------- noches ocupadas DE EJEMPLO (deterministas por casa y año) ---------- */
  function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ocupadasDe = {};
  CASAS.forEach((c, ci) => {
    const set = (ocupadasDe[c.id] = new Set());
    const y0 = +HOY.slice(0, 4);
    for (const y of [y0, y0 + 1]) {
      const r = azar(y * 2654435761 + 31 * (ci + 1));
      const tomar = (k, n) => { for (let i = 0; i < n; i++) set.add(suma(k, i)); };
      for (let k = `${y}-01-01`; k <= `${y}-12-31`; k = suma(k, 1)) {
        const dia = fecha(k).getDay();
        if (dia === 5 && r() < .32) tomar(k, 2);
        if (dia === 1 && r() < .06) tomar(k, 2 + Math.floor(r() * 3));
      }
      tomar(suma(pascua(y), -4), 4);                                  // Semana Santa, casi todo
      let k = `${y}-07-10`;                                           // verano muy lleno
      while (k < `${y}-08-31`) { const n = 4 + Math.floor(r() * 5); if (r() < .8) tomar(k, n); k = suma(k, n + (r() < .3 ? 1 : 0)); }
      if (r() < .7) tomar(`${y}-12-05`, 3);                           // puente de diciembre
      if (r() < .6) tomar(`${y}-12-30`, 3);                           // fin de año
    }
  });

  /* ---------- estado ---------- */
  let elegidas = CASAS.length ? [CASAS[0].id] : [];
  let entrada = null, salida = null, foco = null;
  let mes = new Date(); mes.setDate(1);
  const mes0 = new Date(mes), mesTope = new Date(mes); mesTope.setMonth(mesTope.getMonth() + MESES - 1);
  const casas = () => CASAS.filter(c => elegidas.includes(c.id));
  const libre = k => casas().every(c => !ocupadasDe[c.id].has(k));
  const tramoLibre = (a, b) => { for (let k = a; k < b; k = suma(k, 1)) if (!libre(k)) return false; return true; };

  const $ = id => document.getElementById(id);
  const chips = $('motor-casas'), cal = $('motor-cal'), resumen = $('motor-resumen');
  const selP = $('motor-personas'), selS = $('motor-supletoria'), cuna = $('motor-cuna');
  const campoS = $('campo-supletoria'), campoC = $('campo-cuna');
  const llamar = $('motor-llamar'), escribir = $('motor-escribir'), supuestos = $('motor-supuestos');
  const verDos = () => cal.clientWidth >= 600;

  /* ---------- las casas: casillas en píldora ---------- */
  chips.innerHTML = CASAS.map(c => `<label class="chip"><input type="checkbox" name="casa" value="${c.id}"><span>${c.nombre} <small>${plural(c.personas, 'persona', 'personas')}</small></span></label>`).join('') +
    '<button type="button" class="chip-todas" id="motor-todas">Todas</button>';
  const marcarChips = () => chips.querySelectorAll('input').forEach(i => { i.checked = elegidas.includes(i.value); });
  chips.addEventListener('change', e => {
    const i = e.target.closest('input'); if (!i) return;
    const nuevas = CASAS.map(c => c.id).filter(id => (id === i.value ? i.checked : elegidas.includes(id)));
    if (!nuevas.length) { i.checked = true; return; }   // siempre al menos una
    cambiarCasas(nuevas);
  });
  $('motor-todas').addEventListener('click', () => cambiarCasas(CASAS.map(c => c.id)));
  function cambiarCasas(ids) {
    elegidas = ids;
    marcarChips();
    // las fechas elegidas siguen si siguen libres en todas
    if (entrada && !libre(entrada)) { entrada = null; salida = null; }
    if (entrada && salida && !tramoLibre(entrada, salida)) salida = null;
    camposExtra(); pintar(); contar();
  }

  /* ---------- personas, supletoria y cuna ---------- */
  const total = CASAS.reduce((s, c) => s + c.personas, 0) || 24;
  for (let i = 1; i <= total; i++) selP.add(new Option(plural(i, 'persona', 'personas'), String(i), false, i === 2));
  function camposExtra() {
    const conSup = casas().filter(c => c.supletoria);
    const antes = +selS.value || 0;
    selS.innerHTML = '';
    for (let i = 0; i <= conSup.length; i++) selS.add(new Option(i ? plural(i, 'cama', 'camas') : 'Ninguna', String(i), false, i === Math.min(antes, conSup.length)));
    campoS.hidden = !conSup.length;
    campoC.hidden = !casas().some(c => c.cuna);
    if (campoC.hidden) cuna.checked = false;
  }
  const plazas = () => casas().reduce((s, c) => s + c.personas, 0) + (+selS.value || 0);

  /* ---------- el calendario ---------- */
  function pintar() {
    const nMeses = verDos() ? 2 : 1;
    const bloques = [];
    for (let m = 0; m < nMeses; m++) {
      const d = new Date(mes); d.setMonth(d.getMonth() + m);
      bloques.push(mesHTML(d, m === 0, m === nMeses - 1));
    }
    cal.innerHTML = `<div class="cal-meses" style="grid-template-columns:repeat(${nMeses},minmax(0,1fr))">${bloques.join('')}</div>
      <p class="cal-leyenda"><span>Tachado: ocupado (ejemplo)</span><span class="festivo">Festivo</span></p>`;
    cal.querySelector('[data-mes="-1"]')?.addEventListener('click', () => mover(-1));
    cal.querySelector('[data-mes="1"]')?.addEventListener('click', () => mover(1));
    const enfocable = cal.querySelector(`[data-k="${foco}"]:not(:disabled)`) || cal.querySelector('.cal-dia[aria-pressed="true"]') || cal.querySelector('.cal-dia:not(:disabled)');
    if (enfocable) enfocable.tabIndex = 0;
  }
  function mesHTML(d, primero, ultimo) {
    const y = d.getFullYear(), m = d.getMonth();
    const hueco = (new Date(y, m, 1).getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate();
    let h = `<div class="cal-mes"><div class="cal-cabeza">
      ${primero ? `<button class="cal-nav" type="button" data-mes="-1" aria-label="Mes anterior" ${mes <= mes0 ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-caret-left"/></svg></button>` : '<span></span>'}
      <p>${fMes.format(d)}</p>
      ${ultimo ? `<button class="cal-nav" type="button" data-mes="1" aria-label="Mes siguiente" ${d >= mesTope ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-caret-right"/></svg></button>` : '<span></span>'}
    </div><div class="cal-rejilla" role="group" aria-label="${fMes.format(d)}">`;
    for (const s of ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']) h += `<span class="cal-sem" aria-hidden="true">${s}</span>`;
    for (let i = 0; i < hueco; i++) h += '<span class="cal-vacio"></span>';
    for (let di = 1; di <= dias; di++) {
      const k = `${y}-${dos(m + 1)}-${dos(di)}`;
      const pasado = k < HOY, lib = libre(k);
      // como salida vale un día ocupado (esa noche ya no es tuya)
      const vale = !pasado && (lib || (entrada && !salida && k > entrada && tramoLibre(entrada, k)));
      const cls = ['cal-dia'];
      if (pasado) cls.push('es-pasado'); else if (!lib) cls.push('es-ocupado');
      if (festivos.has(k)) cls.push('es-festivo');
      if (entrada && salida && k > entrada && k < salida) cls.push('es-tramo');
      const estado = pasado ? ', pasado' : !lib ? ', ocupado' : ', libre';
      const etiqueta = `${fLarga.format(fecha(k))}${festivos.has(k) ? ', festivo' : ''}${estado}${k === entrada ? ', llegada' : ''}${k === salida ? ', salida' : ''}`;
      h += `<button type="button" class="${cls.join(' ')}" data-k="${k}" tabindex="-1" aria-label="${etiqueta}" aria-pressed="${k === entrada || k === salida}" ${vale ? '' : 'disabled'}>${di}</button>`;
    }
    return h + '</div></div>';
  }
  function mover(n) {
    const d = new Date(mes); d.setMonth(d.getMonth() + n);
    if (d < mes0 || d > mesTope) return;
    mes = d; pintar();
  }

  /* ---------- elegir fechas ---------- */
  function noLlega(a, b) {
    const n = noches(a, b);
    for (const c of casas()) { const { m, por } = minimo(c, a, b); if (n < m) return { c, m, por }; }
    return null;
  }
  function elegir(k) {
    if (!entrada || salida || k <= entrada || !tramoLibre(entrada, k)) { entrada = libre(k) ? k : null; salida = null; }
    else {
      const falta = noLlega(entrada, k);
      if (falta) {
        foco = k; pintar();
        aviso(`${falta.c.nombre} pide un mínimo de ${plural(falta.m, 'noche', 'noches')} ${falta.por}. Elige otro día de salida.`);
        cal.querySelector(`[data-k="${k}"]`)?.focus();
        return;
      }
      salida = k;
    }
    foco = k;
    pintar(); contar();
    cal.querySelector(`[data-k="${k}"]`)?.focus();
  }
  function aviso(t) { resumen.innerHTML = `<p class="aviso">${t}</p>`; enlaces(); }
  const nombres = () => {
    const n = casas().map(c => c.nombre);
    if (n.length === CASAS.length && n.length > 1) return 'las cinco casas';
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0];
  };

  function enlaces() {
    llamar.href = `tel:${TEL}`;
    // el correo ya escrito: casas, fechas y personas (no se guarda ni se envía nada desde la web)
    let txt = `Hola. Me interesa reservar ${nombres()}`;
    if (entrada && salida) txt += ` del ${fMensaje.format(fecha(entrada))} al ${fMensaje.format(fecha(salida))} (${plural(noches(entrada, salida), 'noche', 'noches')})`;
    txt += `, para ${plural(+selP.value, 'persona', 'personas')}`;
    const extra = [];
    if (+selS.value) extra.push(plural(+selS.value, 'cama supletoria', 'camas supletorias'));
    if (cuna.checked) extra.push('cuna');
    txt += extra.length ? `, con ${extra.join(' y ')}.` : '.';
    txt += ' ¿Está libre? Gracias.';
    escribir.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Reserva en Casas La Aldea')}&body=${encodeURIComponent(txt)}`;
  }
  function contar() {
    enlaces();
    const p = +selP.value, caben = plazas();
    const capacidad = p > caben
      ? `<p class="aviso">No cabéis: sois ${plural(p, 'persona', 'personas')} y ${nombres()} ${casas().length > 1 ? 'son' : 'es'} para ${caben}. Añade otra casa${caben < total ? ' o elige todas' : ''}.</p>` : '';
    if (!entrada) { resumen.innerHTML = capacidad + '<p>Elige el día de llegada.</p>'; return; }
    if (!salida) { resumen.innerHTML = capacidad + `<p>Llegada el ${fLarga.format(fecha(entrada))}. Ahora, el día de salida.</p>`; return; }
    const n = noches(entrada, salida);
    const lineas = [];
    let totalEur = 0;
    for (const c of casas()) {
      const cuenta = { entre: 0, finde: 0, festivo: 0 }, importe = { entre: 0, finde: 0, festivo: 0 };
      for (let k = entrada; k < salida; k = suma2(k)) { const t = tipo(k); cuenta[t]++; importe[t] += precio(c, k); }
      const partes = [];
      if (cuenta.entre) partes.push(`${plural(cuenta.entre, 'noche', 'noches')} entre semana × ${eur(c.entreSemana)}`);
      if (cuenta.finde) partes.push(`${plural(cuenta.finde, 'noche', 'noches')} de fin de semana × ${eur(c.finde)}`);
      if (cuenta.festivo) partes.push(`${plural(cuenta.festivo, 'noche', 'noches')} de festivo × ${eur(c.festivo ?? c.finde)}`);
      const sub = importe.entre + importe.finde + importe.festivo;
      totalEur += sub;
      lineas.push(`<p><b>${c.nombre}</b>: ${partes.join(', ')}</p>`);
      if (c.agostoNota && (() => { for (let k = entrada; k < salida; k = suma2(k)) if (esAgosto(k)) return true; return false; })()) lineas.push(`<p>${c.agostoNota}</p>`);
    }
    const sup = +selS.value || 0;
    if (sup) {
      const precioSup = casas().find(c => c.supletoria)?.supletoria || 20;
      totalEur += sup * precioSup * n;
      lineas.push(`<p>${plural(sup, 'cama supletoria', 'camas supletorias')} × ${eur(precioSup)} × ${plural(n, 'noche', 'noches')}</p>`);
    }
    if (cuna.checked) lineas.push('<p>Cuna, gratis.</p>');
    resumen.innerHTML = capacidad + `<p><b>${fCorta.format(fecha(entrada))}</b> a <b>${fCorta.format(fecha(salida))}</b>, ${plural(n, 'noche', 'noches')}</p>
      ${lineas.join('')}
      <p>${plural(p, 'persona', 'personas')}</p>
      <p class="motor-total"><span>Total de ejemplo</span><b class="precio-ejemplo">${eur(totalEur)}</b></p>`;
  }
  const suma2 = k => suma(k, 1);

  supuestos.textContent = 'Supuestos de la simulación: el precio de fin de semana es el de las noches del viernes y del sábado; '
    + 'el de festivo, el de la noche de antes de un festivo y las de su puente, y las de Semana Santa (de miércoles a sábado). '
    + 'El Palomar y La Higuera no publican precio de festivo: se cobra como fin de semana. La supletoria se cuenta por noche. '
    + 'Festivos nacionales y de Castilla-La Mancha (Jueves Santo y 31 de mayo), sin comprobar con el calendario oficial del año.';

  selP.addEventListener('change', contar);
  selS.addEventListener('change', contar);
  cuna.addEventListener('change', contar);
  cal.addEventListener('click', e => { const b = e.target.closest('.cal-dia'); if (b && !b.disabled) elegir(b.dataset.k); });
  cal.addEventListener('keydown', e => {
    const b = e.target.closest('.cal-dia'); if (!b) return;
    const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!pasos) return;
    e.preventDefault();
    let k = b.dataset.k;
    for (let i = 0; i < 60; i++) {
      k = suma(k, pasos);
      const otro = cal.querySelector(`[data-k="${k}"]`);
      if (!otro) {   // cambia de mes
        const d = fecha(k);
        if (d < mes0 || d > new Date(mesTope.getFullYear(), mesTope.getMonth() + 1, 0)) return;
        mes = new Date(d.getFullYear(), d.getMonth() - (pasos > 0 && verDos() ? 1 : 0), 1);
        if (mes < mes0) mes = new Date(mes0);
        foco = k; pintar();
        const n = cal.querySelector(`[data-k="${k}"]`);
        if (n && !n.disabled) { n.tabIndex = 0; n.focus(); return; }
        continue;
      }
      if (!otro.disabled) { b.tabIndex = -1; otro.tabIndex = 0; otro.focus(); foco = k; return; }
    }
  });
  let dosAntes = null;
  new ResizeObserver(() => { const v = verDos(); if (v !== dosAntes) { dosAntes = v; pintar(); } }).observe(cal);

  window.ALDEA = window.ALDEA || {};
  window.ALDEA.reserva = {
    // para main.js («Ver fechas» de una casa) y verificar.mjs
    elegirCasas(ids) { cambiarCasas(ids === 'todas' ? CASAS.map(c => c.id) : ids.filter(id => CASAS.some(c => c.id === id))); },
    precio: (id, k) => precio(CASAS.find(c => c.id === id), k),
    minimo: (id, a, b) => minimo(CASAS.find(c => c.id === id), a, b).m,
    tipo, esFestivo, libre, tramoLibre, plazas, casas: () => elegidas.slice(),
    /** fija fechas sin pasar por el calendario (verificar.mjs) y devuelve el resumen */
    fechas(a, b) { entrada = a; salida = null; if (b) elegir(b); else { pintar(); contar(); } return resumen.textContent; },
  };
  raiz.hidden = false;
  marcarChips(); camposExtra(); pintar(); contar();
}
