# Casas La Aldea · web (propuesta, sin publicar)

Cinco casas rurales de piedra con piscina en Canaleja (Alcaraz, Albacete), Calle El Rollo 10. Web estática (HTML, CSS y JS sin compilar), en castellano, con `noindex` en todas las páginas. En local y sin commit.

- **Encargo:** `ENCARGO.md`. **Datos:** `ref/DATOS.md` (solo eso; lo que falta está en `PENDIENTES.md`).
- **Dos agentes:** Web (todo menos lo de Sierra) y Sierra (`js/sierra/`, `css/sierra.css`, `img/sierra/`, `data/sierra*.json`, `data/distancias.json`, `scripts/sierra-*`; ver `SIERRA.md`).

## Cómo verla

```
npx http-server -p 9051 -c-1 .        (o cualquier servidor estático; Sierra usa el 9052)
http://127.0.0.1:9051/                la web limpia, con la portada C
http://127.0.0.1:9051/?revision       con el mando para elegir portada (A, B o C)
http://127.0.0.1:9051/?revision&portada=b
?luz=dia|tarde|noche                  fuerza la luz de la B
?tiempo=nieve                         fuerza vapor y nieve en la C
?sin-3d                               la Sierra en su plan B en 2D
```

## El concepto

**El sello de las amapolas, abierto.** Su logo es un sello de tinta con amapolas, y la web está hecha con sus materiales: el papel (#EAE4D9), la tinta (#1D221F), el verde azulado de su web (#008186, que baja a #00666A en texto y botones) y la noche (#111715). El rojo de las amapolas (#C2301F) solo vive en la portada A y en el pie. Gloock en los titulares, Albert Sans en el texto, esquinas de 2 px y botones en píldora. Modo oscuro según el sistema.

La portada abre (una de tres escenas del sitio) y el pie cierra: el sello termina de dibujarse.

## Las tres portadas y el mando

La dueña elige. Se portaron de los bocetos aprobados (`ref/bocetos/`), no se rehicieron. Cada una es un módulo que exporta `HTML` y `montar(seccion) → desmontar()`; solo se descarga la que se ve.

| | Portada | Qué es | Su gesto (§5 bis) |
|---|---|---|---|
| A | «Amapolas» | Un prado de amapolas del sello en canvas, que se mece. Al bajar, el prado cae y aparece Canaleja desde el aire. Las amapolas tienen ahora hojas recortadas en la base, matas de alturas distintas y flores de frente y de perfil. Ninguna pisa el texto (se mide). | El dedo o el ratón dejan rachas de viento por donde pasan, sin frenar el scroll. |
| B | «La luz de ahora» | Canaleja desde el aire, con la luz que hace allí ahora (día, tarde o noche, por la altura real del sol; de noche, estrellas y farolas). Al bajar, se acerca a la chincheta y se abre una lente sobre la piscina. | Arrastrar la foto a los lados, con inercia. |
| C | «Agua templada» (por defecto) | La piscina de noche con agua de verdad (malla de alturas y WebGL). Encima, el tiempo de ahora en Canaleja (Open-Meteo): con frío sale vapor y, si nieva, nieva. Sin dato no se pinta nada. Sin WebGL, la foto quieta. | Tocar el agua deja ondas. |

**El mando** (no viaja al cliente): solo con `?revision`. Pastilla abajo a la izquierda; en el móvil, tres botones cortos de 34 px en una fila, encima del aviso de cookies sin pisarlo. La elección vive en la URL (`?revision&portada=a`, con `replaceState`), nunca en `localStorage`, y se resuelve en el script bloqueante del `<head>` (sin salto). Cambiar en vivo no deja nada vivo: cada portada registra sus fotogramas, oyentes, observadores y temporizadores en `recursos()`, y `verificar.mjs` comprueba con `inventario()` que tras cambiar no queda nada de la anterior.

**La cabecera:** transparente sobre la portada, con el tono que pide cada una (evento `aldea:cabecera`); sólida en cuanto la portada empieza a irse, para que nunca quede texto suelto sobre una foto.

### Quitar el mando (cuando la dueña elija)

```
node scripts/quitar-portada.mjs c        (a, b o c: la que SE QUEDA)
node verificar.mjs
```

Qué hace: borra los bloques `MANDO DE PORTADA` (index, `js/portada-comun.js`, `css/estilo.css`), las líneas `solo-mando-portada` y `solo-portada-<x>` de las que se van y el bloque `LUZ DE PORTADA B` del `<head>` si no se queda la B; pone en `index.html` el HTML de la que se queda (sacado tal cual de su módulo); borra los JS, CSS e imágenes que solo usaban las otras. Se niega a escribir si un fichero pierde más líneas de las que tocan las marcas.

**Comprobada por script** sobre copias temporales (la web no se toca): `node scripts/probar-quitar.mjs` prueba las tres recetas, una detrás de otra: quitar → no queda ninguna referencia al mando ni a las otras portadas ni falta ninguna imagen → `comprobar-codigo` → `verificar.mjs` en la copia (puerto 9058, sin la medida de rendimiento).

## Secciones (el orden del encargo, sin cambios)

0. **Portada** (A, B o C).
1. **La aldea:** cinco casas, 24 plazas, 5 km a Alcaraz (en línea recta); su frase «más que un hospedaje, te ofrecemos un hogar»; la piscina cubierta y climatizada de octubre a junio, mascotas sin suplemento y lo que incluye. Primero, lo que decide una reserva.
2. **Las cinco casas:** pestañas (sin JS, una debajo de otra; enlace directo `#casa-bodega`). Cada ficha: personas, m², dormitorios y baños si se saben, sus tarifas reales con los mínimos y «Ver fechas», que abre el simulador con esa casa. Fotos **por estancias** en una tira horizontal a altura fija (nunca ampliadas: son de móvil). El visor abre por nombre (`ALDEA.abrirFoto('higuera cocina')`) y pasa de foto dentro de la misma casa. Aviso de grupo: «Todas juntas, hasta 24 personas».
3. **La piscina y el jardín:** las dos estaciones de la piscina, con la de este mes marcada; el jardín en un mosaico por sitios (merendero, patio con fuente, barbacoa, columpios…), sin ninguna foto con niños.
4. **La Sierra en 3D** (agente Sierra): la web pone el hueco `<figure id="sierra3d" hidden>` y la foto del atardecer de respaldo, que se esconde cuando la figura se ve. `main.js` carga `js/sierra/arranque.js` con un `import()` dinámico al final (si falta, queda la foto y `html.sierra-ausente`), en vez de una etiqueta `<script>` aparte: así un fallo de Sierra no rompe nada de la página.
5. **Alrededor:** la carretera con sus mojones (abajo) y la lista de sitios con «Cómo llegar» en Google Maps, de `data/distancias.json` (OSRM, minutos aproximados sin tráfico). Sin textos de cada sitio hasta tener fuentes oficiales.
6. **Con perro:** sin suplemento (su FAQ); condiciones por confirmar.
7. **Reservar:** el simulador (abajo).
8. **Preguntas y contacto:** sus seis FAQ, las condiciones por confirmar, teléfono, correo, dirección y el mapa solo bajo clic.
9. **Pie:** el sello que se cierra.

## El simulador de reservas

`js/reserva.js`. Eliges una casa, varias o todas, las fechas en un calendario (uno o dos meses, con teclado) y las personas, con supletoria y cuna donde las hay. Avisa si no cabéis y si no llegas al mínimo de noches («La Bodega pide un mínimo de 5 noches en agosto»). Precios por noche de sus fichas: entre semana, viernes y sábado, festivos y puentes. Los días ocupados son **de ejemplo** y está dicho a la vista («Simulación: los días ocupados son de ejemplo.»); los supuestos (qué noches cuentan como festivo, el festivo de El Palomar y La Higuera, la supletoria por noche, festivos sin cruzar con el calendario oficial) se dicen debajo. Termina en **Llamar** (`tel:`) y **Escribir** (`mailto:` con casas, fechas y personas ya escritas). No pide datos personales ni guarda nada.

## §5 bis: qué cumple cada pieza

- **La pieza propia de cada portada y su gesto táctil:** la tabla de arriba. Las tres dejan el scroll vertical al navegador (`touch-action: pan-y`) y con movimiento reducido quedan quietas en una pantalla.
- **La carretera de «Alrededor» (pieza nueva):** los sitios como mojones de carretera, colocados según los minutos; si dos se pisan, el segundo sube de carril (se calcula con el ancho real). Al pasar por un sitio de la lista se levanta su mojón. La lista es la versión accesible; la carretera es `aria-hidden`.
- **El objeto completo en el pie:** el sello de las amapolas se dibuja al llegar: la imagen se revela en giro (máscara cónica con `@property`), los tres aros se trazan y al final entra el rojo de las amapolas. Lo que abrió la portada queda cerrado.
- **El foco con forma propia:** el aro doble del sello (contorno de 2 px y un segundo aro separado por el color del fondo) en todo lo que se enfoca.
- **El presupuesto de rendimiento, medido:** `verificar.mjs` mide el LCP y el tiempo de abrir el visor en un móvil de 390 × 844 con la CPU ×4 y sin WebGL, y falla por encima de 2,5 s y 200 ms. Medida del 22-12-2026 con la portada C: LCP 376 ms (el texto de la portada), 5 tareas largas (610 ms en total) y 71 ms para abrir el visor.

## Utillaje

- `scripts/imagenes.py` (`python -I -X utf8`): de `ref/fotos` y su WordPress a `img/casas/*-p.webp` y `*-g.webp` (sin ampliar nunca), `img/jardin/`, `img/casas/lista.json`, `img/og.jpg` (1200 × 630) y los iconos del sello.
- `scripts/montar-html.mjs`: pinta en `index.html`, entre sus marcas, la portada C (tal cual de su módulo: su foto es el LCP), las galerías de cada casa (de `lista.json`) y, si se le da el fichero, el sprite de iconos. Es idempotente.
- `scripts/contraste.mjs`: WCAG y APCA de todos los pares de color, en claro y en oscuro. Todos pasan; el más justo es el verde azulado como gráfico (3,70:1 en claro, 3,73:1 en oscuro).
- `scripts/quitar-portada.mjs` y `scripts/probar-quitar.mjs`: arriba.
- `verificar.mjs`: la prueba de la web en Chromium sin 3D (un navegador, puerto 9051). `PUERTO=…` y `SIN_RENDIMIENTO=1` para otras pasadas. Lo que falla de Sierra sale como ⧗ y no cuenta.

## Comprobaciones

Al cerrar cada tanda, desde esta carpeta:

```
node ../plantillas-negocios-web/scripts/comprobar-codigo.mjs .
node verificar.mjs
node ../plantillas-negocios-web/scripts/comprobar-pintado.mjs . --paginas todas --capturas "$TEMP/capturas-la-aldea"
```

Solo una prueba de Playwright a la vez en el PC. El agua de la C y la Sierra en 3D no se prueban aquí: las mira Álvaro en su Chrome.
