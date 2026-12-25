// Sustituye los servicios externos durante los tests de extremo a extremo.
// Hay que cargarlo antes que la aplicación.
const http = require('http');
const https = require('https');
const nodemailer = require('nodemailer');
const { ANIMES } = require('./catalogo');

const correos = [];
const subidas = [];

const leerCuerpo = async (req) => {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  return Buffer.concat(partes);
};
const responder = (res, estado, datos) => {
  res.writeHead(estado, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(datos));
};

async function anilist(req, res) {
  const { query, variables = {} } = JSON.parse(await leerCuerpo(req));

  if (query.includes('Media(id: $id')) {
    const Media = ANIMES.find((anime) => anime.id === variables.id);
    return Media ? responder(res, 200, { data: { Media } }) : responder(res, 404, { errors: [{ message: 'Not Found.' }], data: { Media: null } });
  }
  if (query.includes('Page(')) {
    const busqueda = variables.search?.toLowerCase();
    const media = ANIMES.filter((anime) =>
      (!busqueda || anime.title.romaji.toLowerCase().includes(busqueda)) &&
      (!variables.format || anime.format === variables.format) &&
      (!variables.ids || variables.ids.includes(anime.id)));
    return responder(res, 200, { data: { Page: { pageInfo: { currentPage: variables.page ?? 1, hasNextPage: false }, media } } });
  }
  responder(res, 400, { errors: [{ message: 'Consulta sin simular' }] });
}

async function cloudinary(req, res) {
  const cuerpo = await leerCuerpo(req);
  const id = `animefav/avatars/e2e-${subidas.length + 1}`;
  subidas.push({ bytes: cuerpo.length });
  responder(res, 200, {
    secure_url: `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/v1/${id}.png`,
    public_id: id,
    bytes: cuerpo.length,
  });
}

const SERVICIOS = { 'graphql.anilist.co': anilist, 'api.cloudinary.com': cloudinary };

async function instalar() {
  const servidor = http.createServer((req, res) => {
    SERVICIOS[req.headers['x-servicio']](req, res).catch((error) => responder(res, 500, { error: error.message }));
  });
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  const { port } = servidor.address();

  // Ninguna petición HTTPS sale de verdad: o está simulada o falla.
  https.request = (opciones, alResponder) => {
    const servicio = opciones.hostname || opciones.host;
    if (!SERVICIOS[servicio]) throw new Error(`E2E: llamada externa sin simular a ${servicio}`);
    return http.request(
      {
        method: opciones.method,
        path: opciones.path,
        headers: { ...opciones.headers, 'x-servicio': servicio },
        hostname: '127.0.0.1',
        port,
      },
      alResponder
    );
  };
  global.fetch = async (url) => {
    throw new Error(`E2E: llamada externa sin simular a ${url}`);
  };
  nodemailer.createTransport = () => ({ sendMail: async (correo) => { correos.push(correo); } });
}

module.exports = { instalar, correos, subidas };
