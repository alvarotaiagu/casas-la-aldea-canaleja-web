# Lo común de los scripts de la Sierra (agente Sierra): el marco local, el relieve y las descargas.
#
# Marco del mundo: origen en la piscina de Casas La Aldea (ORIGEN, abajo; ver SIERRA.md), x = este, z = sur,
# y = cota (m). Plano tangente equirrectangular con los radios del origen: en ±25 km se separa del elipsoide unos
# metros en planta, nada que se vea, y el norte verdadero es −z en todas partes. La curvatura de la Tierra no va en
# el marco: la aplica quien mide horizontes (bajada = d² / 2R · (1 − k)).
#
# Fuentes (se bajan una vez a ref/raw/fuente/, que no se publica; User-Agent genérico, sin datos personales):
#   MDT05 y MDT25 del IGN por WCS (Elevacion4258_5 y _25), © Instituto Geográfico Nacional, CC BY 4.0.
import json, math, pathlib, sys, time, urllib.error, urllib.request
import numpy as np
import tifffile

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

R = pathlib.Path(__file__).resolve().parent.parent
RAW = R / 'ref' / 'raw'
FUENTE = RAW / 'fuente'
PRUEBA = R / 'ref' / 'sierra-prueba'
for d in (RAW, FUENTE, PRUEBA): d.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'mapa-relieve-script/1.0 (uso puntual)'}

# ---------- el origen: el centro de la piscina de la parcela de Calle El Rollo, 10 (Catastro 0737101WH4803N), medido
# sobre la ortofoto PNOA con scripts/sierra-casas.py. El pin de su web cae 190 m al oeste, en una parcela rústica.
LAT0, LON0 = 38.699718, -2.532168
PARCELA = {'rc': '0737101WH4803N', 'lat': 38.6994986, 'lon': -2.5321388, 'direccion': 'CL ROLLO 10, Canalejas, Alcaraz (Albacete)'}
PIN_WEB = {'lat': 38.6994643, 'lon': -2.5343054}

_a, _f = 6378137.0, 1 / 298.257223563
_e2 = _f * (2 - _f)
_s = math.sin(math.radians(LAT0))
RM = _a * (1 - _e2) / (1 - _e2 * _s * _s) ** 1.5
RN = _a / math.sqrt(1 - _e2 * _s * _s)
KX = math.radians(1) * RN * math.cos(math.radians(LAT0))   # metros por grado de longitud
KZ = math.radians(1) * RM                                   # metros por grado de latitud
R_TIERRA = 6371000.0
K_REFR = 0.13
R_EF = R_TIERRA / (1 - K_REFR)


def loc(lat, lon):
    """lat/lon → (x este, z sur) en metros desde el origen"""
    return (np.asarray(lon, np.float64) - LON0) * KX, -(np.asarray(lat, np.float64) - LAT0) * KZ


def geo(x, z):
    """(x, z) → (lat, lon)"""
    return LAT0 - np.asarray(z, np.float64) / KZ, LON0 + np.asarray(x, np.float64) / KX


def baja(url, destino, minimo=2000, datos=None, timeout=240, cabeceras=None):
    p = pathlib.Path(destino)
    if p.exists() and p.stat().st_size > minimo: return p.read_bytes()
    print('pido', p.name, flush=True)
    for intento in range(5):
        try:
            req = urllib.request.Request(url, headers={**UA, **(cabeceras or {})}, data=datos)
            d = urllib.request.urlopen(req, timeout=timeout).read()
            if len(d) < minimo or (d.lstrip()[:1] == b'<' and b'Exception' in d[:800]): raise IOError(d[:300])
            break
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, IOError) as e:
            print('  falla', str(e)[:200], flush=True)
            if intento == 4: raise
            time.sleep(6 + 10 * intento)
    p.write_bytes(d); print('  ', p.name, len(d) // 1024, 'KB', flush=True); time.sleep(1)
    return d


class Raster:
    """Un GeoTIFF en lat/lon (EPSG:4258) del IGN."""
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]; tp = p.tags['ModelTiepointTag'].value
        self.O, self.N, self.sx, self.sy = tp[3], tp[4], sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        t.close()
        bad = (self.a < -100) | (self.a > 4000)
        if bad.any(): self.a[bad] = np.nan

    def contiene(self, lat, lon, m=2):
        return (lon > self.O + m * self.sx) & (lon < self.E - m * self.sx) & (lat < self.N - m * self.sy) & (lat > self.S + m * self.sy)

    def muestra(self, lat, lon):
        fx = (np.asarray(lon) - self.O) / self.sx - .5; fy = (self.N - np.asarray(lat)) / self.sy - .5
        h, w = self.a.shape
        fx = np.clip(fx, 0, w - 1.001); fy = np.clip(fy, 0, h - 1.001)
        i = np.floor(fx).astype(int); j = np.floor(fy).astype(int); a = fx - i; b = fy - j
        A = self.a
        return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b


WCS = 'https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID={cov}&SUBSET=Lat({s:.5f},{n:.5f})&SUBSET=Long({o:.5f},{e:.5f})&FORMAT=image/tiff'


def teselas(nombre, cov, s, n, o, e, ni, nj, solape=.004):
    """Baja la caja (s, n, o, e) en ni × nj teselas del WCS (con solape) y las devuelve como Raster."""
    out = []
    for i in range(ni):
        for j in range(nj):
            oo = o + (e - o) * i / ni - solape; ee = o + (e - o) * (i + 1) / ni + solape
            ss = s + (n - s) * j / nj - solape; nn = s + (n - s) * (j + 1) / nj + solape
            f = FUENTE / f'{nombre}-{i}{j}.tif'
            baja(WCS.format(cov=cov, s=ss, n=nn, o=oo, e=ee), f, 50_000, timeout=300)
            out.append(Raster(f))
    return out


# las dos fuentes del relieve: MDT05 en la caja de detalle (Canaleja–Alcaraz y la sierra cercana) y MDT25 en todo
# lo que se ve desde la aldea (hasta ~40 km: la sierra de Alcaraz y el Calar del Mundo)
CAJA_MDT05 = (38.60, 38.75, -2.60, -2.42)        # s, n, o, e
CAJA_MDT25 = (38.36, 38.98, -2.95, -2.10)
_mdt5 = None
_mdt25 = None


def mdt5():
    global _mdt5
    if _mdt5 is None: _mdt5 = teselas('mdt5', 'Elevacion4258_5', *CAJA_MDT05, 3, 3)
    return _mdt5


def mdt25():
    global _mdt25
    if _mdt25 is None: _mdt25 = teselas('mdt25', 'Elevacion4258_25', *CAJA_MDT25, 2, 2)
    return _mdt25


def cota(lat, lon, solo25=False):
    """Cota del MDT05 donde lo hay; si no, del MDT25."""
    lat = np.asarray(lat, np.float64); lon = np.asarray(lon, np.float64)
    lat_b, lon_b = np.broadcast_arrays(lat, lon)
    out = np.full(lat_b.shape, np.nan)
    if not solo25:
        for r in mdt5():
            m = np.isnan(out) & r.contiene(lat_b, lon_b)
            if m.any(): out[m] = r.muestra(lat_b[m], lon_b[m])
    for r in mdt25():
        m = np.isnan(out) & r.contiene(lat_b, lon_b)
        if m.any(): out[m] = r.muestra(lat_b[m], lon_b[m])
    return out


def rejilla_local(x0, z0, x1, z1, paso, solo25=False):
    """Rejilla de cotas en el marco local: filas de norte (z0) a sur (z1), columnas de oeste (x0) a este (x1)."""
    xs = np.arange(x0, x1 + paso / 2, paso); zs = np.arange(z0, z1 + paso / 2, paso)
    X, Z = np.meshgrid(xs, zs)
    lat, lon = geo(X, Z)
    return xs, zs, cota(lat, lon, solo25).astype(np.float32)


def escribe_json(p, obj, compacto=True):
    p = pathlib.Path(p)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':') if compacto else None,
                            indent=None if compacto else 1), encoding='utf-8')
    print('escrito', p.relative_to(R), p.stat().st_size // 1024, 'KB')
