# ¿Está bien situada la casa? (agente Sierra). Casa la silueta del cielo de su foto `atardecer-23` (hecha desde el
# jardín de la piscina, al oeste: la sierra lejana a la izquierda y el cerro de la aldea a la derecha) con el horizonte
# del MDT05/MDT25 visto desde el origen (la piscina de Calle El Rollo 10), buscando rumbo, cabeceo, alabeo y focal.
# Si la casa estuviera en otro sitio (p. ej. el pin de su web, 190 m al oeste), la silueta no casaría igual: se mide
# también desde ahí, para comparar.
#
# Modelo: cámara estenopeica sin distorsión, centro óptico en el centro de la foto. El residuo es la elevación de la
# foto menos la del MDT en ese acimut; se minimiza la mediana absoluta (los árboles y la cerca suben la silueta).
#
# Uso: python -I -X utf8 scripts/sierra-casar.py   → tabla en pantalla, ref/sierra-prueba/casar-*.png y
#      ref/sierra-prueba/silueta-atardecer-23.json (la silueta medida en la foto)
import sys; sys.dont_write_bytecode = True
import importlib.util, json, math, pathlib
import numpy as np
import cv2
from scipy.optimize import minimize
_s = importlib.util.spec_from_file_location('sh', pathlib.Path(__file__).with_name('sierra-horizonte.py'))
sh = importlib.util.module_from_spec(_s); _s.loader.exec_module(sh)
sc = sh.sc

FOTO = sc.R / 'ref' / 'fotos' / 'atardecer-23.jpg'
img = cv2.imread(str(FOTO))
H, W = img.shape[:2]
# ---------- la silueta del cielo en la foto: el primer escalón brusco de brillo (cielo claro arriba, tierra abajo)
# bajando por cada columna; el degradado del cielo es suave y los cables son finos, así que ninguno da escalón.
# Solo las columnas sin árboles delante del cielo (los chopos de los lados tapan el horizonte).
L = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 2.0)
COL0, COL1, PASO = 330, 1880, 10
U, V = [], []
for u in range(COL0, COL1, PASO):
    c = L[:, u]
    v = None
    for y in range(160, 900):
        if c[y - 8] - c[y + 8] > 22 and c[y + 8:y + 40].mean() < c[y - 30:y - 8].mean() - 22:
            v = y; break
    if v is not None: U.append(u); V.append(v)
U = np.array(U, float); V = np.array(V, float)
(sc.PRUEBA / 'silueta-atardecer-23.json').write_text(json.dumps({'W': W, 'H': H, 'u': U.tolist(), 'v': V.tolist()}), encoding='utf-8')


def rayos(params, u=U, v=V):
    rumbo, cab, alab, hfov = params
    f = (W / 2) / math.tan(math.radians(hfov) / 2)
    x = u - W / 2; y = -(v - H / 2)
    ca, sa = math.cos(math.radians(alab)), math.sin(math.radians(alab))
    xr, yr = x * ca - y * sa, x * sa + y * ca
    cp, sp = math.cos(math.radians(cab)), math.sin(math.radians(cab))
    zf = f * cp - yr * sp; yu = f * sp + yr * cp
    return (rumbo + np.degrees(np.arctan2(xr, zf))) % 360, np.degrees(np.arctan2(yu, np.hypot(xr, zf)))


def coste(params, tabla, robusto=True):
    az, el = rayos(params)
    r = el - np.interp(az, tabla[0], tabla[1], period=360)
    return float(np.median(np.abs(r))) if robusto else float(np.sqrt(np.mean(r * r)))


def busca(tabla):
    res = []
    for rumbo in range(0, 360, 6):
        mejor = None
        for hfov in (60, 75):
            for cab in (-3, 4):
                o = minimize(lambda p: coste(p, tabla) + .02 * p[2] ** 2 / 25 + (0 if 45 <= p[3] <= 85 else 1e3),
                             np.array([rumbo, cab, 0, hfov], float), method='Nelder-Mead',
                             options={'xatol': .05, 'fatol': 1e-4, 'maxiter': 1500})
                if mejor is None or o.fun < mejor.fun: mejor = o
        res.append((mejor.fun, *mejor.x))
    res.sort()
    unicos = []
    for r in res:
        if all(abs(((r[1] - u[1] + 180) % 360) - 180) > 8 for u in unicos): unicos.append(r)
    return unicos


def dibuja(params, tabla, nombre, titulo):
    """La foto con la silueta medida (fucsia) y el horizonte del MDT proyectado con la cámara casada (cian)."""
    out = img.copy()
    rumbo, cab, alab, hfov = params
    us = np.arange(0, W, 4, dtype=float)
    # para cada columna, buscar la fila cuya elevación iguala la del MDT en su acimut (bisección en v)
    vs = []
    for u in us:
        lo, hi = 0.0, float(H - 1)
        for _ in range(30):
            m = (lo + hi) / 2
            az, el = rayos(params, np.array([u]), np.array([m]))
            if el[0] > np.interp(az[0], tabla[0], tabla[1], period=360): lo = m
            else: hi = m
        vs.append((lo + hi) / 2)
    cv2.polylines(out, [np.stack([us, vs], 1).astype(np.int32)], False, (230, 220, 40), 3, cv2.LINE_AA)
    cv2.polylines(out, [np.stack([U, V], 1).astype(np.int32)], False, (200, 40, 230), 3, cv2.LINE_AA)
    cv2.putText(out, titulo, (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(out, 'fucsia: silueta medida en la foto | cian: horizonte del MDT con la camara casada', (20, H - 24),
                cv2.FONT_HERSHEY_SIMPLEX, .9, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.imwrite(str(sc.PRUEBA / nombre), cv2.resize(out, (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 85])


if __name__ == '__main__':
    print(f'silueta: {len(U)} columnas de {W} px (de {COL0} a {COL1})')
    resumen = {}
    for nombre, (lat, lon), ojo in (('piscina', (sc.LAT0, sc.LON0), 6), ('pin-web', (sc.PIN_WEB['lat'], sc.PIN_WEB['lon']), 6)):
        az, el, _, suelo, _ = sh.horizonte(lat, lon, ojo, paso_az=.1)
        c = busca((az, el))
        # la foto es de un atardecer de verano: el resplandor del ocaso cae en el centro de la foto, así que mira al
        # oeste o al noroeste (240°–330°). Sin esa pista la silueta (una línea casi recta y una subida) casa en varios
        # rumbos con focales distintas: no basta para situar la casa, solo para comprobarla.
        c = [r for r in c if 240 <= r[1] % 360 <= 330] or c
        print(f'\ndesde {nombre} ({lat:.6f}, {lon:.6f}), suelo {suelo:.1f} m, ojo {ojo} m')
        for k, r in enumerate(c[:4]):
            print(f'  {k}: mediana |res| {r[0]:.2f}°  rumbo {r[1] % 360:6.1f}°  cabeceo {r[2]:5.1f}°  alabeo {r[3]:5.1f}°  hfov {r[4]:5.1f}°  rms {coste(r[1:], (az, el), False):.2f}°')
        dibuja(c[0][1:], (az, el), f'casar-{nombre}.jpg', f'desde {nombre}: rumbo {c[0][1] % 360:.1f}, hfov {c[0][4]:.1f}, mediana {c[0][0]:.2f} grados')
        resumen[nombre] = {'mediana': round(c[0][0], 3), 'rumbo': round(c[0][1] % 360, 1), 'cabeceo': round(c[0][2], 2), 'alabeo': round(c[0][3], 2), 'hfov': round(c[0][4], 1)}
    (sc.PRUEBA / 'casar-resumen.json').write_text(json.dumps(resumen, indent=1), encoding='utf-8')
