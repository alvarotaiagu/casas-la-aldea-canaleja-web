# Créditos · Casas La Aldea

Propuesta de web, sin publicar. Todo lo que no es código propio, con su licencia.

## Del negocio

- **Fotos de las casas, la piscina, el jardín y Canaleja:** de su WordPress (`casaslaaldea.es/wp-content/uploads/`) y de las que bajó el chat principal a `ref/fotos/`. Elegidas mirándolas, a su tamaño o más pequeñas (nunca ampliadas) y sin ninguna con niños (`ref/DATOS.md`, «Fotos»). Se procesan con `scripts/imagenes.py`.
- **El sello de las amapolas:** su logo (`marca/`). El favicon, el icono del `manifest.json` y el sello del pie salen de él, sin redibujarlo.
- **Textos citados:** «En Casas La Aldea, más que un hospedaje, te ofrecemos un hogar.» (su web). Las tarifas, los mínimos de noches y las preguntas frecuentes, de sus fichas de abril de 2026.

## Letras e iconos

- **Gloock** (titulares) y **Albert Sans** (texto): SIL Open Font License 1.1, autoalojadas en `fuentes/`.
- **Phosphor Icons** (los símbolos del sprite al final de `index.html`): MIT.

## Datos de la web

- **El tiempo de ahora** (portada C, «Agua templada»): Open-Meteo (open-meteo.com), datos CC BY 4.0. La petición sale del navegador sin cookies; se explica en `privacidad.html` y `cookies.html`.
- **El sol de ahora** (portada B y la luz del `<head>`): cálculo propio de la altura del sol en Canaleja, sin servicios de fuera.
- **Mapa:** Google Maps, solo cuando se pulsa «Ver el mapa».

## La Sierra en 3D y «Alrededor» (agente Sierra, `SIERRA.md`)

- **Relieve MDT05 y MDT25 y ortofoto PNOA:** © Instituto Geográfico Nacional, CC BY 4.0 (scne.es).
- **Nombres:** Nomenclátor Geográfico Básico de España (IGN) y © colaboradores de OpenStreetMap (ODbL).
- **Rutas en coche** (`data/distancias.json`): OSRM sobre OpenStreetMap (© colaboradores de OpenStreetMap, ODbL).
- **Dónde están las casas:** Sede Electrónica del Catastro y ortofoto PNOA (SIERRA.md, «Dónde están»).
- **Three.js r160:** MIT, en `js/sierra/vendor/`.
- **Sol y luna:** fórmulas de SunCalc (V. Agafonkin, BSD-2).

## Herramientas (no viajan con la web)

- Playwright (Apache 2.0) para `verificar.mjs`; Pillow (HPND) para `scripts/imagenes.py`.
