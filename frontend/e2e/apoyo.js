import { test as base, expect } from '@playwright/test';
import { API, CLAVE, CONTROL } from './entorno';
import { simularAnilist } from './anilist';

export { expect };

let contador = 0;
export const emailNuevo = (prefijo) => `${prefijo}-${Date.now()}-${process.pid}-${contador++}@e2e.animefav.test`;

export const usernameNuevo = () => `e2e_${Date.now().toString(36)}${process.pid.toString(36)}${contador++}`;

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
export const IMAGEN_PNG = PIXEL;

// El navegador solo habla con la web, el backend de los tests y un AniList simulado. Las
// imágenes externas se sustituyen por un píxel y cualquier otra petición se corta.
const aislar = async (contexto) => {
  await contexto.route((url) => !['localhost:3100', 'localhost:3002'].includes(url.host), (ruta) =>
    ruta.request().resourceType() === 'image'
      ? ruta.fulfill({ contentType: 'image/png', body: PIXEL })
      : ruta.abort());
  await simularAnilist(contexto);
};

// Cada anime se guarda una sola vez: el backend admite 30 altas por minuto y entre todos los tests se superarían.
const guardados = new Map();
const guardarAnime = async (request, headers, { id, titulo }) => {
  if (!guardados.has(id)) {
    const res = await request.post(`${API}/animes/anilist`, { headers, data: { anilistId: id, titulo, imagen: `https://s4.anilist.co/e2e/${id}-xl.jpg` } });
    expect(res.ok()).toBe(true);
    guardados.set(id, (await res.json()).animeId);
  }
  return guardados.get(id);
};

// Guarda los animes en la lista «Watching», con los episodios vistos que se indiquen.
export const guardarEnWatching = async (request, token, animes, vistos = 0) => {
  const headers = { Authorization: `Bearer ${token}` };
  const listas = await (await request.get(`${API}/listas`, { headers })).json();
  const { id_lista } = listas.find((lista) => lista.nombre === 'Watching');
  for (const anime of animes) {
    const animeId = await guardarAnime(request, headers, anime);
    const alta = await request.post(`${API}/listas/${id_lista}/animes`, { headers, data: { animeId } });
    expect(alta.status()).toBe(201);
    if (vistos) {
      const progreso = await request.patch(`${API}/listas/${id_lista}/animes/${animeId}/progress`, { headers, data: { episodios_vistos: vistos } });
      expect(progreso.status()).toBe(200);
    }
  }
};

export const test = base.extend({
  context: async ({ context }, usar) => {
    await aislar(context);
    await usar(context);
  },

  // Crea un usuario ya verificado y devuelve una página con su sesión iniciada.
  entrarComo: async ({ browser, request }, usar) => {
    const contextos = [];
    await usar(async (nombre, rol = 'user', { minutosDesdeRegistro, ...opciones } = {}) => {
      const email = emailNuevo(nombre.toLowerCase());
      const username = usernameNuevo();
      const alta = await request.post(`${CONTROL}/usuarios`, { data: { nombre, username, email, password: CLAVE, rol, minutosDesdeRegistro } });
      expect(alta.status()).toBe(201);
      const acceso = await request.post(`${API}/users/login`, { data: { email, password: CLAVE } });
      expect(acceso.status()).toBe(200);
      const { token } = await acceso.json();

      const contexto = await browser.newContext(opciones);
      contextos.push(contexto);
      await aislar(contexto);
      await contexto.addInitScript((valor) => {
        if (!sessionStorage.getItem('e2e')) localStorage.setItem('token', valor);
        sessionStorage.setItem('e2e', '1');
      }, token);
      return { page: await contexto.newPage(), nombre, username, email, token };
    });
    await Promise.all(contextos.map((contexto) => contexto.close()));
  },
});
