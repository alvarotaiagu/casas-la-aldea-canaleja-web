"""Casas La Aldea · fotos de las casas (por estancias) y del jardín (agente Web).

Baja de su WordPress (casaslaaldea.es/wp-content/uploads, a 2560 px) las fotos elegidas mirándolas,
a una carpeta de caché fuera de la web (ALDEA_ORIGEN o %TEMP%/aldea-origen; ref/ es solo de lectura), y saca:
  img/casas/<casa>-<n>-{p,g}.webp  y  img/jardin/<nombre>-{p,g}.webp
p = miniatura (lado largo 800, o 560 de ancho si es vertical); g = grande (lado largo 1600).
Nunca amplía: si el original no llega, sale a su tamaño.
Ninguna con personas: pisb-16..19 y pisb-37/39 (gente en la piscina) NO se usan.
Escribe img/casas/lista.json (lo lee verificar.mjs).

Uso (desde la carpeta de la web): python -I -X utf8 scripts/imagenes.py
"""
import json
import os
import pathlib
import tempfile
import urllib.request

from PIL import Image, ImageOps

BASE = pathlib.Path(__file__).resolve().parent.parent
ORI = pathlib.Path(os.environ.get('ALDEA_ORIGEN') or pathlib.Path(tempfile.gettempdir()) / 'aldea-origen')
WP = 'https://casaslaaldea.es/wp-content/uploads/'
# nombre corto -> patrón de su biblioteca de medios (los nombres son los de su WordPress)
SERIES = {
    'tejas': '2023/08/casas-la-aldea-en-canaleja-alcaraz-albacete-casa-las-tejas-{}',
    'bodega': '2023/06/casas-la-aldea-canaleja-alcaraz-albacete-turismo-rural-castilla-la-mancha-{}',
    'callejon': '2023/08/casas-la-aldea-alcaraz-canaleja-albacete-casa-el-callejon-{}',
    'palomar': '2023/08/casas-la-aldea-en-canaleja-alcaraz-albacete-casa-el-palomar-{}',
    'higuera': '2023/08/casas-la-aldea-en-canaleja-alcaraz-casa-la-higuera-{}',
    'jardin': '2023/08/casas-la-aldea-en-canaleja-alcaraz-albacete-jardines-y-exteriores-{}',
    'pisa': '2023/07/casas-la-aldea-casas-rurales-en-canaleja-alcaraz-albacete-{}',
    'pisb': '2023/07/casas-rurales-la-aldea-en-canaleja-alcaraz-albacete-{}',
}


def original(corto):
    """La foto de su WordPress (de la caché, o la baja una vez)."""
    ORI.mkdir(parents=True, exist_ok=True)
    f = ORI / f'{corto}.jpg'
    if f.exists():
        return f
    serie, n = corto.rsplit('-', 1)
    for suf in ('-scaled.jpg', '.jpg', '-scaled.jpeg', '.jpeg'):
        url = WP + SERIES[serie].format(n) + suf
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; web-propuesta)'})
            with urllib.request.urlopen(req, timeout=40) as r:
                f.write_bytes(r.read())
            return f
        except Exception:  # noqa: BLE001 - se prueba el siguiente sufijo
            continue
    raise SystemExit(f'No se pudo bajar {corto}')

# casa -> [(estancia, fichero, alt)]
CASAS = {
    'tejas': [
        ('Fuera', 'tejas-28', 'El rótulo «Casa Las Tejas» sobre la puerta de madera, bajo una viga'),
        ('Salón', 'tejas-27', 'El salón comedor de Las Tejas: vigas de madera, chimenea de ladrillo, sofá y la mesa larga'),
        ('Salón', 'tejas-1', 'La chimenea de ladrillo con un reloj encima, la mesa baja y los sillones'),
        ('Salón', 'tejas-6', 'Dos sillones de piel frente a la chimenea'),
        ('Cocina', 'tejas-7', 'La cocina: muebles de madera, placa de gas, campana y lavavajillas'),
        ('Dormitorios', 'tejas-8', 'Dormitorio de matrimonio con cabecero de forja y techo de vigas'),
        ('Dormitorios', 'tejas-21', 'Dormitorio con tres camas de madera en fila y toallas preparadas'),
        ('Dormitorios', 'tejas-18', 'Dormitorio con dos camas de madera bajo el techo de vigas'),
        ('Baño', 'tejas-17', 'El baño, con azulejo verde, lavabo con mueble y mampara'),
    ],
    'bodega': [
        ('Salón', 'bodega-1', 'El salón de La Bodega: chimenea de ladrillo con reloj, televisión y la mesa de madera'),
        ('Salón', 'bodega-5', 'El comedor junto a la pared de piedra, con dos sillones y la cocina al fondo'),
        ('Cocina', 'bodega-4', 'La cocina: muebles de madera, lavadora, lavavajillas, microondas y ventana'),
        ('Dormitorios', 'bodega-2', 'Dormitorio de matrimonio con cabecero de madera y mesillas'),
        ('Dormitorios', 'bodega-7', 'Dormitorio con dos camas de forja y cortinas de ganchillo'),
        ('Dormitorios', 'bodega-6', 'Dormitorio con dos camas y una cómoda de madera'),
        ('Baño', 'bodega-8', 'El baño, con ducha de mampara, lavabo y ventana'),
    ],
    'callejon': [
        ('Fuera', 'callejon-1', 'La fachada de El Callejón en la calle, con flores en primer plano'),
        ('Salón', 'callejon-28', 'El salón de El Callejón bajo el techo de vigas, con la mesa, el sofá y la nevera'),
        ('Salón', 'callejon-16', 'El sofá y la mesa baja bajo el techo inclinado de vigas'),
        ('Cocina', 'callejon-13', 'La cocina, con muebles verdes, horno, microondas y lavadora'),
        ('Dormitorio', 'callejon-19', 'La cama de matrimonio con colcha morada y las toallas preparadas'),
        ('Dormitorio', 'callejon-17', 'El dormitorio bajo el techo de vigas, con una lámpara de brazos'),
        ('Baño', 'callejon-11', 'El baño, con cabina de ducha'),
    ],
    'palomar': [
        ('Fuera', 'palomar-20', 'El porche de El Palomar visto desde la puerta, con suelo de baldosa'),
        ('Salón', 'palomar-4', 'El salón de El Palomar: chimenea de piedra, sillones, sofá y mesa baja'),
        ('Salón', 'palomar-3', 'La chimenea de piedra y el arco de ladrillo, con la mesa baja delante'),
        ('Salón', 'palomar-6', 'La mesa de comedor junto al arco de ladrillo, con la chimenea y el sofá detrás'),
        ('Cocina', 'palomar-8', 'La cocina: nevera, lavadora, placa y muebles de madera'),
        ('Dormitorios', 'palomar-14', 'Dormitorio con dos camas de madera y un cuadro de azulejos'),
        ('Dormitorios', 'palomar-15', 'Dormitorio con cama de forja bajo el techo de vigas'),
        ('Baño', 'palomar-10', 'El baño, con cabina de ducha y lavabo con mueble'),
    ],
    'higuera': [
        ('Fuera', 'higuera-2', 'El rótulo «Casa La Higuera» en una viga, sobre la pared encalada'),
        ('Salón', 'higuera-4', 'La chimenea de La Higuera, un sillón junto a la ventana y la televisión'),
        ('Salón', 'higuera-9', 'El salón bajo las vigas: sofá y chimenea de piedra'),
        ('Cocina', 'higuera-7', 'La cocina: nevera, microondas, lavadora y muebles de madera'),
        ('Dormitorios', 'higuera-32', 'Dormitorio de matrimonio con la pared de piedra y un armario de madera'),
        ('Dormitorios', 'higuera-15', 'Dormitorio con dos camas de madera'),
        ('Baño', 'higuera-8', 'El baño, con ducha de mampara, inodoro y lavabo'),
    ],
}

# nombre -> (fichero, alt)
JARDIN = {
    'verano': ('pisa-27', 'La piscina al aire libre en verano, con el césped, las sombrillas de brezo y la cubierta recogida al fondo'),
    'cubierta': ('jardin-21', 'La cubierta blanca de la piscina, recogida, con bancos dentro y las tumbonas al lado'),
    'borde': ('pisa-24', 'El borde de la piscina con la escalera, el andén de barro y la casa detrás'),
    'tumbonas': ('jardin-17', 'Sillas verdes y tumbonas bajo un sombrajo, junto a la piscina'),
    'fuente': ('pisa-18', 'La fuente de piedra bajo los plátanos, con macetas'),
    'patio': ('pisa-20', 'El patio empedrado con un olivo en el centro, la barbacoa y una mesa de merendero'),
    'columpios': ('pisa-19', 'El parque infantil en el césped: columpios, un tobogán pequeño y una casita'),
    'barbacoa': ('pisb-28', 'Una parrilla con brasas en la barbacoa de obra'),
    'banco': ('pisa-28', 'Bancos de piedra bajo un arco de parra, con la piscina al fondo'),
}

# de ref/fotos (las que ya bajaron los bocetos): nombre -> (fichero, alt)
REF = {
    'fachada': ('fachada-30.jpg', 'Una de las casas: escalera de piedra hasta el porche de madera, con dos puertas y la parra al lado'),
    'porche': ('porche-21.jpg', 'El patio de piedra con el olivo en su arriate y una casa con porche al fondo'),
    'atardecer': ('atardecer-23.jpg', 'Atardecer sobre la sierra desde el jardín, con las sillas junto a la piscina iluminada'),
}


def sacar(origen, destino, nombre):
    im = ImageOps.exif_transpose(Image.open(origen)).convert('RGB')
    w0, h0 = im.size
    vertical = h0 > w0
    out = {}
    for clave, tope in (('p', 800), ('g', 1600)):
        if vertical:
            ancho = min(w0, 560 if clave == 'p' else round(1600 * w0 / h0))
        else:
            ancho = min(w0, tope)
        alto = round(h0 * ancho / w0)
        r = im if ancho == w0 else im.resize((ancho, alto), Image.LANCZOS)
        f = f'{nombre}-{clave}.webp'
        r.save(destino / f, 'WEBP', quality=80 if clave == 'g' else 78, method=6)
        out[clave] = {'fichero': f, 'w': ancho, 'h': alto}
    return out


def main():
    lista = {'casas': {}, 'jardin': {}}
    sal = BASE / 'img' / 'casas'
    sal.mkdir(parents=True, exist_ok=True)
    for casa, fotos in CASAS.items():
        lista['casas'][casa] = []
        for i, (est, f, alt) in enumerate(fotos, 1):
            nombre = f'{casa}-{i}'
            t = sacar(original(f), sal, nombre)
            lista['casas'][casa].append({'nombre': nombre, 'estancia': est, 'origen': f, 'alt': alt, **t})
    sal = BASE / 'img' / 'jardin'
    sal.mkdir(parents=True, exist_ok=True)
    for nombre, (f, alt) in JARDIN.items():
        t = sacar(original(f), sal, nombre)
        lista['jardin'][nombre] = {'nombre': nombre, 'origen': f, 'alt': alt, **t}
    for nombre, (f, alt) in REF.items():
        t = sacar(BASE / 'ref' / 'fotos' / f, sal, nombre)
        lista['jardin'][nombre] = {'nombre': nombre, 'origen': f, 'alt': alt, **t}
    otros()
    (BASE / 'img' / 'casas' / 'lista.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')
    n = sum(len(v) for v in lista['casas'].values()) + len(lista['jardin'])
    print(f'{n} fotos')


def otros():
    """og:image 1200x630 (Canaleja desde el aire, recortada y reducida) e iconos del sello."""
    im = Image.open(BASE / 'ref' / 'fotos' / 'entorno-19.jpg').convert('RGB')
    w, h = im.size
    cw = round(h * 1200 / 630)
    x0 = (w - cw) // 2
    im.crop((x0, 0, x0 + cw, h)).resize((1200, 630), Image.LANCZOS).save(BASE / 'img' / 'og.jpg', 'JPEG', quality=84, optimize=True, progressive=False)
    sello = Image.open(BASE / 'marca' / 'sello-512.png').convert('RGBA')
    for n in (32, 180, 192):
        sello.resize((n, n), Image.LANCZOS).save(BASE / 'marca' / f'sello-{n}.png', optimize=True)


if __name__ == '__main__':
    main()
