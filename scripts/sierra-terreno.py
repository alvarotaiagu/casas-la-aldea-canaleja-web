# Los datos de «Canaleja en su sierra» en 3D (agente Sierra): relieve, ortofoto, montes, lugares, el camino a Alcaraz
# y el horizonte desde la aldea.
#
# Salen:
#   img/sierra/alturas-{g,d,c}-{e,m}.bin   cotas en decímetros (Uint16, fila 0 = norte) de tres cajas: la grande (g,
#                                          la sierra hasta el Padrón y la Almenara), la de detalle (d, Canaleja,
#                                          Alcaraz y La Molata) y la de las casas (c, 700 m alrededor de la piscina);
#                                          en escritorio (e) y en móvil o ?ligera (m)
#   img/sierra/orto-{g,d,c}-{e,m}.webp     ortofoto PNOA de cada caja (norte arriba)
#   data/sierra.json                       la casa, las cámaras, las cajas, montes y lugares, el camino a Alcaraz
#   data/sierra-horizonte.json             el horizonte desde la aldea por capas de distancia (plan B 2D)
#
# Marco: el de scripts/sierra-comun.py (origen en la piscina, x este, z sur, y = cota real en metros, sin exagerar).
# Fuentes: MDT05/MDT25 y ortofoto PNOA máxima actualidad © IGN (CC BY 4.0); montes y lugares © colaboradores de
# OpenStreetMap (ODbL), con el nombre comprobado en el Nomenclátor Geográfico Básico de España (IGN, NGBE) y la cota
# contra el MDT; el camino, OSRM sobre OSM (scripts/sierra-distancias.py).
# Uso: python -I -X utf8 scripts/sierra-terreno.py
import sys; sys.dont_write_bytecode = True
import importlib.util, io, json, math, pathlib, re, unicodedata
import numpy as np
from PIL import Image, ImageEnhance
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
_s = importlib.util.spec_from_file_location('sh', pathlib.Path(__file__).with_name('sierra-horizonte.py'))
sh = importlib.util.module_from_spec(_s); _s.loader.exec_module(sh)
sc = sh.sc
R = sc.R
OUT = R / 'img' / 'sierra'; OUT.mkdir(parents=True, exist_ok=True)

OJO = 6.0          # el ojo del plan B y del horizonte: el jardín de la piscina, a la altura de la terraza

# ---------- las cajas (x0, z0, x1, z1) en metros desde la piscina; paso de la malla y tamaño de la ortofoto ----------
CAJAS = {
    'g': {'caja': (-10000, -8000, 16000, 28000), 'paso': (45, 90), 'orto': ((2048, 2836), (1280, 1772)), 'suave': 0},
    'd': {'caja': (-2600, -2600, 6600, 6600), 'paso': (15, 30), 'orto': ((2048, 2048), (1280, 1280)), 'suave': 0},
    'c': {'caja': (-350, -350, 350, 350), 'paso': (5, 10), 'orto': ((1400, 1400), (700, 700)), 'suave': 1.0},
}


def cotas(caja, paso, suave):
    x0, z0, x1, z1 = caja
    xs, zs, alt = sc.rejilla_local(x0, z0, x1, z1, paso)
    assert np.isfinite(alt).all(), 'hay huecos en el MDT'
    if suave: alt = nd.gaussian_filter(alt, suave)     # el WCS viene en metros enteros: quitar escalones a 5 m
    return alt


def orto(clave, caja, tam):
    """PNOA por WMS en EPSG:4326 con la caja exacta (el marco local es lineal en lat/lon: la imagen casa sin deformar)."""
    x0, z0, x1, z1 = caja
    latN, lonO = sc.geo(x0, z0); latS, lonE = sc.geo(x1, z1)
    W, H = tam
    url = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES='
           f'&CRS=EPSG:4326&BBOX={float(latS):.6f},{float(lonO):.6f},{float(latN):.6f},{float(lonE):.6f}&WIDTH={W}&HEIGHT={H}&FORMAT=image/jpeg')
    d = sc.baja(url, sc.FUENTE / f'pnoa-{clave}-{W}x{H}.jpg', minimo=50_000, timeout=300)
    return Image.open(io.BytesIO(d)).convert('RGB')


meta = {'fecha': '2026-12-22', 'cajas': {}}
for k, c in CAJAS.items():
    ent = {'caja': list(c['caja'])}
    for i, sufijo in enumerate(('e', 'm')):
        paso = c['paso'][i]
        alt = cotas(c['caja'], paso, c['suave'])
        nz, nx = alt.shape
        (OUT / f'alturas-{k}-{sufijo}.bin').write_bytes(np.round(alt * 10).astype('<u2').tobytes())
        ent[sufijo] = {'nx': int(nx), 'nz': int(nz), 'paso': paso, 'bin': f'alturas-{k}-{sufijo}.bin', 'orto': f'orto-{k}-{sufijo}.webp'}
        print(k, sufijo, nx, 'x', nz, 'cotas', round(float(alt.min())), '–', round(float(alt.max())), flush=True)
    im = orto(k, c['caja'], c['orto'][0])
    # la PNOA de aquí es de verano (rastrojos claros): un punto de contraste, el color tal cual
    im = ImageEnhance.Contrast(im).enhance(1.05)
    im.save(OUT / f'orto-{k}-e.webp', quality=80 if k == 'c' else 76, method=6)
    im.resize(c['orto'][1], Image.LANCZOS).save(OUT / f'orto-{k}-m.webp', quality=80, method=6)
    meta['cajas'][k] = ent

# ---------- la casa: la piscina (origen) y la parcela ----------
suelo = float(sc.cota(np.array([sc.LAT0]), np.array([sc.LON0]))[0])
px, pz = (float(v) for v in sc.loc(sc.PARCELA['lat'], sc.PARCELA['lon']))
wx, wz = (float(v) for v in sc.loc(sc.PIN_WEB['lat'], sc.PIN_WEB['lon']))
meta['casa'] = {'lat': sc.LAT0, 'lon': sc.LON0, 'suelo': round(suelo, 1), 'ojo': OJO,
                'parcela': {**sc.PARCELA, 'x': round(px, 1), 'z': round(pz, 1)},
                'pinWeb': {**sc.PIN_WEB, 'x': round(wx, 1), 'z': round(wz, 1)},
                'nota': 'Origen = centro de la piscina, sobre la ortofoto PNOA, dentro de la parcela catastral de CL ROLLO 10. Ver SIERRA.md.'}

# ---------- montes: OSM con el nombre comprobado en el NGBE del IGN ----------
osm = json.loads((sc.RAW / 'sierra-osm.json').read_text(encoding='utf-8'))
nodos = [e for e in osm['elements'] if e['type'] == 'node']
QUITA = r'^(pico|picos|cerro|alto|monte|loma|puntal|pena|peña|morra|mesa|poyo|la|las|el|los|de|del|y)\b\s*'


def nucleo(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    s = re.sub(r'[^a-z ]', ' ', s).strip()
    for _ in range(4): s = re.sub(QUITA.replace('peña', 'pena'), '', s).strip()
    return re.sub(r's\b', '', s).strip()


def ngbe(lat, lon, clave, r=.006):
    url = ('https://www.ign.es/wfs-inspire/ngbe?service=WFS&version=2.0.0&request=GetFeature&typenames=GN:NamedPlace&count=300'
           f'&bbox={lat - r:.5f},{lon - r * 1.3:.5f},{lat + r:.5f},{lon + r * 1.3:.5f},urn:ogc:def:crs:EPSG::4326')
    t = sc.baja(url, sc.RAW / f'sierra-ngbe-{clave}.xml', minimo=300).decode('utf-8', 'replace')
    out = []
    for m in re.split(r'<wfs:member>', t)[1:]:
        pos = re.search(r'<gml:pos>([-0-9.]+) ([-0-9.]+)', m); tx = re.findall(r'<gn:text>([^<]+)', m)
        tipo = re.search(r'locale="es-ES">([^<]+)', m)
        if pos and tx: out.append({'nombre': tx[0], 'lat': float(pos.group(1)), 'lon': float(pos.group(2)), 'tipo': tipo.group(1) if tipo else ''})
    return out


az, el, dist, _, (dd, EL) = sh.horizonte(sc.LAT0, sc.LON0, OJO, paso_az=.1, max_km=45)
oj = suelo + OJO
gx0, gz0, gx1, gz1 = CAJAS['g']['caja']
# prioridad 1 = siempre (si se ve), 2 = si cabe
QUIERO = {'Almenara': 1, 'Monte Padrón': 1, 'Pico de La Sarga': 2, 'La Almenarilla': 2, 'Alto de los Muletos': 1,
          'Peña del Águila': 1, 'Moclín': 2, 'Pico de la Cabeza': 2, 'Alto del Gallinero': 2, 'Cerro del Judío': 2,
          'Cerro Matamoros': 2, 'Peña Cambrón': 2, 'Alto de Peñalta': 2, 'Cerro Majalón': 2, 'Cerro de los Cucuruchos': 2,
          'Alto de la Hoya de los Guijarros': 2, 'Cerro Alto': 2, 'Pico de la Tejera': 2}
picos, descartes, vistos = [], [], set()
for e in nodos:
    t = e.get('tags', {})
    if t.get('natural') != 'peak' or t.get('name') not in QUIERO or t['name'] in vistos: continue
    if t['name'] == 'Peña del Águila' and float(t.get('ele', 0)) < 1200: continue          # hay dos: la de Peñascosa (1.301)
    x, z = (float(v) for v in sc.loc(e['lat'], e['lon']))
    if not (gx0 + 300 < x < gx1 - 300 and gz0 + 300 < z < gz1 - 300): continue
    h = float(sc.cota(e['lat'], e['lon']))
    # el pico del MDT a menos de 60 m (el nodo de OSM a veces cae en la ladera)
    rr = np.arange(-60, 61, 10.0); XX, ZZ = np.meshgrid(x + rr, z + rr); la_, lo_ = sc.geo(XX, ZZ); hh = sc.cota(la_, lo_)
    hmax = float(np.nanmax(hh))
    ele = float(t['ele']) if t.get('ele') else None
    nombres = ngbe(e['lat'], e['lon'], f'peak-{e["id"]}')
    casa = [n for n in nombres if nucleo(n['nombre']) and (nucleo(n['nombre']) in nucleo(t['name']) or nucleo(t['name']) in nucleo(n['nombre']))]
    dm = min((math.hypot((n['lon'] - e['lon']) * sc.KX, (n['lat'] - e['lat']) * sc.KZ) for n in casa), default=None)
    motivo = None
    if not casa: motivo = 'el NGBE no tiene ese nombre a menos de 650 m'
    elif ele is not None and abs(ele - hmax) > 30: motivo = f'cota OSM {ele:.0f} y MDT {hmax:.0f} no casan'
    if motivo:
        descartes.append({'nombre': t['name'], 'osm': e['id'], 'motivo': motivo, 'ngbe': [n['nombre'] for n in nombres][:12]})
        print(f'  descarto {t["name"]}: {motivo}'); continue
    vistos.add(t['name'])
    d = math.hypot(x, z); a = math.degrees(math.atan2(x, -z)) % 360
    ang = math.degrees(math.atan2(hmax - oj - d * d / (2 * sc.R_EF), d)); hz = float(np.interp(a, az, el, period=360))
    picos.append({'nombre': t['name'], 'ele': round(ele) if ele else round(hmax), 'x': round(x), 'z': round(z), 'y': round(h, 1),
                  'osm': e['id'], 'ngbe': casa[0]['nombre'], 'ngbeTipo': casa[0]['tipo'], 'ngbeM': round(dm),
                  'prioridad': QUIERO[t['name']], 'rumbo': round(a, 1), 'km': round(d / 1000, 2), 'desdeAldea': bool(ang >= hz - .12)})
picos.sort(key=lambda p: -p['ele'])
for p in picos: print(f"  {p['nombre']:32s} {p['ele']} m (MDT {p['y']:.0f})  NGBE «{p['ngbe']}» a {p['ngbeM']} m  rumbo {p['rumbo']:5.1f}  {p['km']} km  {'se ve' if p['desdeAldea'] else 'tapado'}")
faltan = set(QUIERO) - vistos - {d['nombre'] for d in descartes}
if faltan: print('  sin encontrar en la caja:', faltan)

# ---------- lugares: pueblos y aldeas (OSM place, comprobados en el NGBE), el castillo y la microrreserva ----------
LUGARES = [('Alcaraz', 'pueblo'), ('Canaleja', 'aldea'), ('Solanilla', 'aldea'), ('Vianos', 'pueblo'), ('Povedilla', 'pueblo'),
           ('Peñascosa', 'pueblo'), ('La Hoz', 'aldea'), ('El Horcajo', 'aldea'), ('Reolid', 'aldea'), ('La Mesta', 'aldea')]
lugares = []
for nombre, tipo in LUGARES:
    n = next((e for e in nodos if e.get('tags', {}).get('name') == nombre and e['tags'].get('place')), None)
    if not n: print('  sin', nombre); continue
    nombres = ngbe(n['lat'], n['lon'], f'place-{n["id"]}', r=.004)
    ok = any(nucleo(m['nombre']) == nucleo(nombre) or nucleo(nombre) in nucleo(m['nombre']) for m in nombres)
    if not ok: print(f'  descarto lugar {nombre}: no está en el NGBE'); descartes.append({'nombre': nombre, 'osm': n['id'], 'motivo': 'no está en el NGBE'}); continue
    x, z = (float(v) for v in sc.loc(n['lat'], n['lon']))
    lugares.append({'nombre': nombre, 'tipo': tipo, 'x': round(x), 'z': round(z), 'osm': n['id'], 'km': round(math.hypot(x, z) / 1000, 2)})
cas = next(e for e in osm['elements'] if e.get('tags', {}).get('name') == 'Castillo de Alcaraz')
cla, clo = (cas.get('lat') or cas['center']['lat']), (cas.get('lon') or cas['center']['lon'])
x, z = (float(v) for v in sc.loc(cla, clo))
lugares.append({'nombre': 'Castillo de Alcaraz', 'tipo': 'castillo', 'x': round(x), 'z': round(z), 'osm': cas['id'], 'km': round(math.hypot(x, z) / 1000, 2)})
rut = json.loads((sc.RAW / 'sierra-osm-rutas.json').read_text(encoding='utf-8'))
mr = next(e for e in rut['elements'] if e.get('tags', {}).get('name') == 'Microrreserva La Molata y Los Batanes')
x, z = (float(v) for v in sc.loc(mr['center']['lat'], mr['center']['lon']))
lugares.append({'nombre': 'Microrreserva La Molata y Los Batanes', 'tipo': 'paraje', 'x': round(x), 'z': round(z), 'osm': mr['id'], 'km': round(math.hypot(x, z) / 1000, 2)})
for l in lugares: print(f"  lugar {l['nombre']:40s} {l['km']} km")

# ---------- el camino a Alcaraz (OSRM, scripts/sierra-distancias.py), remuestreado cada 10 m ----------
cam = json.loads((R / 'data' / 'sierra-camino.json').read_text(encoding='utf-8'))
X = np.array(cam['xz'][0::2]); Z = np.array(cam['xz'][1::2])
cum = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Z)))])
s = np.arange(0, cum[-1], 10.0)
rx, rz = np.interp(s, cum, X), np.interp(s, cum, Z)
meta['camino'] = {'nombre': 'De Canaleja a Alcaraz', 'km': cam['km'], 'minutos': cam['minutos'], 'paso': 10,
                  'carreteras': cam['carreteras'], 'xz': [int(round(float(v))) for p in zip(rx, rz) for v in p],
                  'fuente': cam['fuente']}

# ---------- las cámaras (elegidas con scripts/sierra-previa.mjs; ver SIERRA.md) ----------
meta['camaras'] = {
    # desde la aldea: 450 m por detrás de la piscina, sobre el cerro de encima de la aldea (de donde son sus fotos
    # aéreas entorno-19 y -20) y 110 m sobre ella, mirando a la sierra por encima de las casas y de Alcaraz
    'aldea': {'atras': 450, 'alto': 110, 'rumbo': 152, 'cabeceo': -7, 'hfov': 58},
    # el camino: a 70 m sobre la carretera, mirando por delante; al llegar a Alcaraz sube a 430 m y mira a la Almenara
    'camino': {'alto': 70, 'baja': 4, 'hfov': 64, 'altoFin': 430, 'elevFin': -3.5},
    # desde arriba: en órbita sobre el punto medio entre la aldea y Alcaraz
    'arriba': {'centro': [1900, 1900], 'dist': 8500, 'alto': 3000, 'hfov': 58},
}
meta['picos'] = picos
meta['lugares'] = lugares
meta['descartes'] = descartes
meta['creditos'] = 'Relieve MDT05/MDT25 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0) · Nombres: NGBE (IGN) y © colaboradores de OpenStreetMap · Camino: OSRM'
sc.escribe_json(R / 'data' / 'sierra.json', meta)

# ---------- el horizonte desde la aldea por capas (plan B): el máximo de cada banda de distancia ----------
BANDAS = [(25, 2500), (2500, 9000), (9000, 45000)]
capas = []
for b0, b1 in BANDAS:
    m = (dd >= b0) & (dd < b1)
    capas.append([round(float(v), 2) for v in EL[:, m].max(1)[::2]])     # cada 0,2°
pb = []
for p in picos:
    d = p['km'] * 1000
    pb.append({k: p[k] for k in ('nombre', 'ele', 'rumbo', 'km', 'desdeAldea', 'prioridad')} | {'elev': round(math.degrees(math.atan2(p['y'] - oj - d * d / (2 * sc.R_EF), d)), 2)})
for l in lugares:
    if l['tipo'] not in ('pueblo', 'castillo'): continue
    d = l['km'] * 1000; la_, lo_ = sc.geo(l['x'], l['z']); h = float(sc.cota(la_, lo_))
    a = math.degrees(math.atan2(l['x'], -l['z'])) % 360
    ang = math.degrees(math.atan2(h - oj - d * d / (2 * sc.R_EF), d)); hz = float(np.interp(a, az, el, period=360))
    pb.append({'nombre': l['nombre'], 'tipo': l['tipo'], 'rumbo': round(a, 1), 'km': l['km'], 'elev': round(ang, 2), 'desdeAldea': bool(ang >= hz - .3)})
sc.escribe_json(R / 'data' / 'sierra-horizonte.json', {
    'paso': .2, 'ojo': OJO, 'suelo': round(suelo, 1), 'bandas': BANDAS, 'capas': capas,
    # el plan B empieza mirando a la Almenara, con 44° a lo ancho (Muletos a la izquierda, el Padrón a la derecha)
    'camara': {'rumbo': 158, 'hfov': 44},
    'rotulos': pb,
    'fuente': 'MDT05 y MDT25 © IGN (CC BY 4.0), con la curvatura y la refracción normal; nombres de OSM comprobados en el NGBE (IGN)',
})
for f in sorted(OUT.iterdir()): print(f'  {f.name:22s} {f.stat().st_size // 1024:6d} KB')
