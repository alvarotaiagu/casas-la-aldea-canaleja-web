/* ------------------------------------------------------------------
   Casas La Aldea · config.js (agente Web)
   Los datos reales, sacados de ref/DATOS.md (su web casaslaaldea.es, sus fichas
   de abril de 2026 y sus preguntas frecuentes). Lo que vale null está «por
   confirmar»: la página deja el texto del HTML (marcado .por-confirmar) y la
   lista va a PENDIENTES.md. Nada inventado.
   Lo leen main.js, reserva.js y las portadas (window.ALDEA_CONFIG).
   ------------------------------------------------------------------ */
window.ALDEA_CONFIG = {
  nombre: 'Casas La Aldea',
  nombreLargo: 'Casas Rurales La Aldea',
  direccion: 'Calle El Rollo, 10 · Canaleja (Alcaraz, Albacete)',
  telefono: '670 48 25 27',
  telefonoEnlace: '+34670482527',
  email: 'info@casaslaaldea.es',
  // la piscina de Calle El Rollo, 10, sobre el Catastro y la ortofoto PNOA (SIERRA.md, «Dónde están»).
  // El pin del enlace a Google Maps de su web (38.6994643, -2.5343054) cae 188 m al oeste, en una parcela rústica.
  lat: 38.699718,
  lon: -2.532168,
  mapa: 'Calle El Rollo 10, Canaleja, Alcaraz, Albacete',
  kmAlcaraz: 5,          // dosier municipal de Alcaraz y la meta de su web
  plazas: 24,

  // por confirmar (PENDIENTES.md)
  titular: null,
  apertura: null,        // su web dice 2007 y el sello «EST. 2009»: no se pone ningún año
  entrada: null,
  salida: null,
  cancelacion: null,
  registro: null,        // número de registro de turismo de Castilla-La Mancha
  fianza: null,
  jacuzzi: null,         // lo citan terceros, no sale en ninguna foto ni ficha

  /* Las cinco casas, con sus tarifas publicadas (fichas de abril de 2026).
     noche: precio por noche según el día de la semana (0 = la noche del domingo … 6 = la del sábado)
     festivo: precio de la noche de festivo o puente (null: su ficha no lo da; se cobra como fin de semana)
     min / minFinde / minFestivo / minAgosto: mínimos de noches publicados (null: no lo dice) */
  casas: [
    { id: 'tejas', nombre: 'Las Tejas', personas: 7, m2: 85, dormitorios: 3, banos: 1,
      entreSemana: 175, finde: 210, festivo: 280, min: null, minFinde: null, minFestivo: null, minAgosto: 6,
      supletoria: 20, cuna: true },
    { id: 'bodega', nombre: 'La Bodega', personas: 7, m2: 80, dormitorios: 3, banos: 1,
      entreSemana: 175, finde: 210, festivo: 280, min: null, minFinde: null, minFestivo: null, minAgosto: 5,
      supletoria: 20, cuna: true },
    { id: 'palomar', nombre: 'El Palomar', personas: 4, m2: 75, dormitorios: null, banos: null,
      entreSemana: 100, finde: 160, festivo: null, min: 2, minFinde: 3, minFestivo: null, minAgosto: null,
      agostoNota: 'Su web dice «estancia máxima de 6 noches» en agosto: por confirmar (seguramente quiere decir mínima).' },
    { id: 'higuera', nombre: 'La Higuera', personas: 4, m2: 70, dormitorios: 2, banos: 1,
      entreSemana: 100, finde: 160, festivo: null, min: 2, minFinde: 3, minFestivo: null, minAgosto: 5 },
    { id: 'callejon', nombre: 'El Callejón', personas: 2, m2: 55, dormitorios: null, banos: 1,
      entreSemana: 60, finde: 75, festivo: 90, min: 2, minFinde: 2, minFestivo: 3, minAgosto: 5 },
  ],
  extras: {
    lenaCesto: 10,       // el cesto de leña extra (el primero es de cortesía)
  },
};
