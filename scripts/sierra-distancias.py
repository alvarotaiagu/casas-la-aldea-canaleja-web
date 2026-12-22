# data/distancias.json para «Alrededor» (agente Sierra; lo pinta Web) y el camino a Alcaraz de la escena 3D.
#
# Desde: la piscina de Casas La Aldea (el origen de scripts/sierra-comun.py, Calle El Rollo 10; ver SIERRA.md).
# Destinos: Nominatim (OSM) con una pausa de 1,2 s; rutas en coche con el OSRM público (router.project-osrm.org).
# Crudo en ref/raw/sierra-nominatim-*.json y ref/raw/sierra-osrm-*.json (User-Agent genérico).
# Comprueba cada ruta: velocidad media entre 20 y 95 km/h y que la distancia por carretera no pase de 2,6 veces la
# recta; si no, lo dice y no la escribe.
# La ruta a Alcaraz se pide además con su trazado (geojson): es «el camino» de la escena 3D (data/sierra-camino.json).
# Uso: python -I -X utf8 scripts/sierra-distancias.py
import sys; sys.dont_write_bytecode = True
import importlib.util, json, math, pathlib, time, urllib.parse
_s = importlib.util.spec_from_file_location('sc', pathlib.Path(__file__).with_name('sierra-comun.py'))
sc = importlib.util.module_from_spec(_s); _s.loader.exec_module(sc)

DESDE = {'nombre': 'Casas La Aldea (Calle El Rollo, 10, Canaleja)', 'lat': sc.LAT0, 'lon': sc.LON0,
         'nota': 'La piscina de la parcela catastral 0737101WH4803N (ver SIERRA.md)'}
# nombre en la web, tipo, búsqueda en Nominatim, clave del fichero crudo
SITIOS = [
    ('Alcaraz (plaza Mayor)', 'pueblo', 'Plaza Mayor, Alcaraz, Albacete', 'alcaraz'),
    ('Riópar', 'pueblo', 'Riópar, Albacete', 'riopar'),
    # el nacimiento (la cueva de Los Chorros) no tiene carretera: se mide al aparcamiento de Los Chorros (OSM way
    # 190213451), desde donde se sube a pie. Nominatim da el punto del sendero, a 600 m de la carretera.
    ('Nacimiento del río Mundo (aparcamiento de Los Chorros)', 'paraje', 'Aparcamiento de los Chorros del río Mundo, Riópar', 'rio-mundo-aparcamiento'),
    ('Albacete', 'ciudad', 'Albacete, Castilla-La Mancha', 'albacete'),
    ('Estación de tren de Albacete', 'tren', 'Albacete-Los Llanos', 'estacion-albacete-llanos'),
]


def nominatim(q, clave):
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 3, 'countrycodes': 'es'})
    p = sc.RAW / f'sierra-nominatim-{clave}.json'
    nuevo = not p.exists()
    d = json.loads(sc.baja(url, p, minimo=10))
    if nuevo: time.sleep(1.2)
    return d


def osrm(lat, lon, clave, trazado=False):
    pasos = f'{DESDE["lon"]},{DESDE["lat"]};{lon},{lat}'
    extra = 'overview=full&geometries=geojson' if trazado else 'overview=false'
    url = f'https://router.project-osrm.org/route/v1/driving/{pasos}?{extra}&alternatives=false&steps={"true" if trazado else "false"}'
    return json.loads(sc.baja(url, sc.RAW / f'sierra-osrm-{clave}.json', minimo=50))


def recta(lat, lon):
    x, z = sc.loc(lat, lon)
    return math.hypot(float(x), float(z)) / 1000


sitios, avisos = [], []
for nombre, tipo, q, clave in SITIOS:
    r = nominatim(q, clave)
    if not r: avisos.append(f'{nombre}: Nominatim no lo encuentra'); continue
    n = r[0]
    lat, lon = float(n['lat']), float(n['lon'])
    o = osrm(lat, lon, clave, trazado=clave == 'alcaraz')
    if o.get('code') != 'Ok': avisos.append(f'{nombre}: OSRM {o.get("code")}'); continue
    ru = o['routes'][0]
    km = ru['distance'] / 1000; mi = ru['duration'] / 60
    v = km / (mi / 60); rc = recta(lat, lon); k = km / rc
    llegada = o['waypoints'][-1]['location']; salida = o['waypoints'][0]['location']
    desvio = math.hypot((llegada[0] - lon) * sc.KX, (llegada[1] - lat) * sc.KZ)
    print(f'{nombre:30s} {km:6.1f} km {mi:5.0f} min  {v:4.0f} km/h  recta {rc:5.1f} km ×{k:.2f}  llega a {desvio:4.0f} m  ← {n["display_name"][:80]}')
    if not (20 <= v <= 95) or k > 2.6 or desvio > 400:
        avisos.append(f'{nombre}: ruta rara ({v:.0f} km/h, ×{k:.2f}, llega a {desvio:.0f} m del destino); no se escribe'); continue
    sitios.append({'nombre': nombre, 'tipo': tipo, 'km': round(km, 1), 'minutos': int(round(mi)), 'lat': round(lat, 6), 'lon': round(lon, 6),
                   'fuente': f'OSRM (OpenStreetMap); destino OSM {n.get("osm_type")}/{n.get("osm_id")}'})
    if clave == 'alcaraz':
        # el camino: el trazado de OSRM en el marco local, cada ~10 m, con las carreteras por las que pasa
        co = ru['geometry']['coordinates']
        xs, zs = sc.loc([c[1] for c in co], [c[0] for c in co])
        calles = []
        for leg in ru['legs']:
            for st in leg['steps']:
                nm = (st.get('ref') or st.get('name') or '').strip()
                if nm and (not calles or calles[-1]['nombre'] != nm): calles.append({'nombre': nm, 'km': round(st['distance'] / 1000, 2)})
                elif nm: calles[-1]['km'] = round(calles[-1]['km'] + st['distance'] / 1000, 2)
        sc.escribe_json(sc.R / 'data' / 'sierra-camino.json', {
            'fecha': '2026-12-22', 'desde': DESDE['nombre'], 'hasta': 'Alcaraz (plaza Mayor)', 'km': round(km, 2), 'minutos': int(round(mi)),
            'lonlat': [[round(c[0], 6), round(c[1], 6)] for c in co],
            'xz': [round(float(v), 1) for p in zip(xs, zs) for v in p], 'carreteras': calles,
            'fuente': 'Ruta en coche de OSRM sobre OpenStreetMap (© colaboradores de OSM, ODbL)'})

sitios.sort(key=lambda s: s['km'])
sc.escribe_json(sc.R / 'data' / 'distancias.json', {
    'desde': DESDE, 'fecha': '2026-12-22',
    'fuente': 'Rutas en coche de OSRM sobre OpenStreetMap (© colaboradores de OSM, ODbL); destinos de Nominatim. Tiempos sin tráfico: orientativos.',
    'sitios': sitios,
}, compacto=False)
for a in avisos: print('AVISO', a)
