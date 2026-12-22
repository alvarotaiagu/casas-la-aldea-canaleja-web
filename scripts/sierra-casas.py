# Dónde están las casas (agente Sierra): las parcelas y los edificios del Catastro (INSPIRE) sobre la ortofoto PNOA.
#
# Entrada (bajada una vez a ref/raw/, User-Agent genérico):
#   sierra-catastro-rollo-10.xml       Catastro, callejero: CL ROLLO 10 (Canalejas, Alcaraz) → RC 0737101WH4803N
#   sierra-catastro-cpmrc.xml          Catastro: el centro de esa parcela en EPSG:4326
#   sierra-catastro-dnprc.xml          Catastro: la ficha (uso «Ocio y Hostelería», 464 m² construidos)
#   sierra-catastro-rccoor.xml         Catastro: qué parcela cae en el pin de su web (38.6994643, -2.5343054)
#   sierra-catastro-parcelas-zona.gml  parcelas de la zona (WFS CP)
#   sierra-catastro-edificios-zona.gml edificios de la zona (WFS BU)
#   sierra-pnoa-casas.jpg              ortofoto PNOA máxima actualidad de la misma caja (WMS del IGN)
# Sale:
#   ref/sierra-prueba/casas-ortofoto.png   la ortofoto con las parcelas (amarillo), la de Rollo 10 (rojo), sus
#                                           edificios (cian), el pin de su web (aspa magenta) y una escala de 20 m
#   ref/sierra-prueba/casas-zoom.png       lo mismo, de cerca, alrededor de la parcela de Rollo 10
# Uso: python -I -X utf8 scripts/sierra-casas.py
import sys; sys.dont_write_bytecode = True
import pathlib, re
from PIL import Image, ImageDraw

R = pathlib.Path(__file__).resolve().parent.parent
RAW, PRUEBA = R / 'ref' / 'raw', R / 'ref' / 'sierra-prueba'
PRUEBA.mkdir(parents=True, exist_ok=True)
LAT_S, LON_O, LAT_N, LON_E = 38.6985, -2.5335, 38.7005, -2.5309   # la caja de la ortofoto bajada
PIN_WEB = (38.6994643, -2.5343054)
RC = '0737101WH4803N'

im = Image.open(RAW / 'sierra-pnoa-casas.jpg').convert('RGB')
W, H = im.size
px = lambda lat, lon: ((lon - LON_O) / (LON_E - LON_O) * W, (LAT_N - lat) / (LAT_N - LAT_S) * H)


def poligonos(f, etiqueta):
    t = (RAW / f).read_text(encoding='latin-1')
    out = []
    for trozo in re.split(r'<' + etiqueta + r'[ >]', t)[1:]:
        ref = re.search(r'gml:id="[^"]*?\.([0-9A-Z]{14})', trozo)
        for pl in re.findall(r'<gml:posList[^>]*>([^<]+)', trozo):
            v = [float(x) for x in pl.split()]
            out.append((ref.group(1) if ref else '?', list(zip(v[0::2], v[1::2]))))
    return out


parcelas = poligonos('sierra-catastro-parcelas-zona.gml', 'cp:CadastralParcel')
edificios = poligonos('sierra-catastro-edificios-zona.gml', 'bu-ext2d:Building')
print('parcelas', len(parcelas), '· edificios', len(edificios))
d = ImageDraw.Draw(im)
for ref, pts in parcelas:
    d.line([px(*p) for p in pts], fill=(255, 0, 0) if ref == RC else (255, 220, 60), width=4 if ref == RC else 1)
for ref, pts in edificios:
    d.line([px(*p) for p in pts], fill=(0, 230, 255) if ref == RC else (120, 200, 255), width=2 if ref == RC else 1)
# el centro de la parcela que da el Catastro
cen = re.search(r'<xcen>([-0-9.]+)</xcen>\s*<ycen>([-0-9.]+)', (RAW / 'sierra-catastro-cpmrc.xml').read_text(encoding='utf-8'))
cx, cy = px(float(cen.group(2)), float(cen.group(1)))
d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], outline=(255, 0, 0), width=3)
# el pin de su web
x, y = px(*PIN_WEB)
d.line([x - 14, y - 14, x + 14, y + 14], fill=(255, 0, 200), width=4); d.line([x - 14, y + 14, x + 14, y - 14], fill=(255, 0, 200), width=4)
# escala: 20 m
m_px = W / ((LON_E - LON_O) * 111320 * 0.7806)
d.rectangle([20, H - 40, 20 + 20 * m_px, H - 32], fill=(255, 255, 255))
im.save(PRUEBA / 'casas-ortofoto.png')
# de cerca
z = im.crop((int(cx - 260), int(cy - 220), int(cx + 260), int(cy + 220))).resize((1040, 880), Image.LANCZOS)
z.save(PRUEBA / 'casas-zoom.png')
print('centro Rollo 10 en px', round(cx), round(cy), '· pin web', round(x), round(y), '· m/px', round(1 / m_px, 3))
print('distancia pin web → centro Rollo 10:', round(((x - cx) ** 2 + (y - cy) ** 2) ** .5 / m_px), 'm')
