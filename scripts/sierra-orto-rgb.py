# Pasa las ortofotos de la escena (img/sierra/orto-*.webp) a RGB crudo en ref/sierra-prueba/ para que la vista previa
# por software (scripts/sierra-previa.mjs, Node sin dependencias, que no lee WebP) pinte el terreno con su color.
# Uso: python -I -X utf8 scripts/sierra-orto-rgb.py
import json, pathlib
from PIL import Image
R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / 'ref' / 'sierra-prueba'; OUT.mkdir(parents=True, exist_ok=True)
info = {}
for f in sorted((R / 'img' / 'sierra').glob('orto-*.webp')):
    im = Image.open(f).convert('RGB')
    (OUT / (f.stem + '.rgb')).write_bytes(im.tobytes())
    info[f.stem] = im.size
    print(f.stem, im.size)
(OUT / 'orto-rgb.json').write_text(json.dumps(info), encoding='utf-8')
