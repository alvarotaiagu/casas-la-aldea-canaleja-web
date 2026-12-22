# El horizonte real desde un punto (agente Sierra): ángulo de elevación del perfil del MDT05 (MDT25 más allá) por rumbo.
#
#   horizonte(lat, lon, ojo, paso_az=.1, max_km=45, ignora=25) → (az[], elev°[], dist m[], cotaSuelo, (d, el))
#
# Cada rumbo se recorre a pasos de 5 m hasta 6 km y de 20 m después; descuenta la curvatura con refracción normal
# (radio efectivo R/(1−k), k = 0,13). Los primeros `ignora` metros no cuentan (el MDT es el suelo desnudo: ahí están
# las propias casas).
#
# Uso suelto: python -I -X utf8 scripts/sierra-horizonte.py [lat lon ojo]  → resumen en pantalla.
import sys; sys.dont_write_bytecode = True
import importlib.util, pathlib
import numpy as np
_s = importlib.util.spec_from_file_location('sc', pathlib.Path(__file__).with_name('sierra-comun.py'))
sc = importlib.util.module_from_spec(_s); _s.loader.exec_module(sc)
R_EF = sc.R_EF
_D = np.concatenate([np.arange(5, 6000, 5.0), np.arange(6000, 45000, 20.0)])


def horizonte(lat, lon, ojo, paso_az=.1, max_km=45, ignora=25, cota_ojo=None):
    d = _D[(_D >= ignora) & (_D <= max_km * 1000)]
    az = np.arange(0, 360, paso_az)
    x0, z0 = sc.loc(lat, lon)
    suelo = float(sc.cota(np.array([lat]), np.array([lon]))[0])
    oj = (cota_ojo if cota_ojo is not None else suelo) + ojo
    EL = np.empty((len(az), len(d)), np.float32)
    for k0 in range(0, len(az), 400):          # por bloques: la rejilla entera no cabe cómoda en memoria
        a = np.radians(az[k0:k0 + 400])[:, None]
        X = x0 + np.sin(a) * d[None, :]; Z = z0 - np.cos(a) * d[None, :]
        la, lo = sc.geo(X, Z)
        h = sc.cota(la, lo)
        h = np.where(np.isnan(h), -1e4, h)
        EL[k0:k0 + 400] = np.degrees(np.arctan2(h - oj - d[None, :] ** 2 / (2 * R_EF), d[None, :]))
    k = EL.argmax(1)
    return az, EL[np.arange(len(az)), k], d[k], suelo, (d, EL)


if __name__ == '__main__':
    lat, lon, ojo = (float(v) for v in sys.argv[1:4]) if len(sys.argv) > 3 else (sc.LAT0, sc.LON0, 6)
    az, el, dist, suelo, _ = horizonte(lat, lon, ojo, paso_az=1)
    print(f'suelo {suelo:.1f} m, ojo {ojo} m')
    for i in range(0, len(az), 10):
        print(f'{az[i]:5.0f}° {el[i]:6.2f}° {dist[i] / 1000:6.2f} km')
