import { test, expect } from './apoyo';
import { ANILIST, averiarAnilist, repararAnilist } from './anilist';
import { API, FARO } from './entorno';

const NO_RESPONDE = 'AniList no responde ahora mismo. Inténtalo en unos minutos.';
const contarPeticiones = (page) => {
  const peticiones = [];
  page.on('request', (peticion) => { if (peticion.url() === ANILIST) peticiones.push(peticion); });
  return peticiones;
};
const buscar = async (page, texto) => {
  await page.getByPlaceholder('Busca por título...').fill(texto);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
};

test('si AniList falla, la portada avisa y el resto de la página funciona', async ({ entrarComo }) => {
  const { page } = await entrarComo('Paciente');
  await averiarAnilist(page);
  await page.goto('/');
  await expect(page.getByText(NO_RESPONDE)).toHaveCount(2); // el top y la temporada
  await expect(page.getByRole('link', { name: 'Watching' })).toBeVisible();

  await repararAnilist(page);
  await page.getByRole('button', { name: 'Reintentar' }).first().click();
  await expect(page.getByRole('heading', { name: FARO.titulo }).first()).toBeVisible();
});

test('la ficha explica si AniList falla o si el anime no existe', async ({ entrarComo }) => {
  const { page } = await entrarComo('Paciente');
  await averiarAnilist(page);
  await page.goto(`/anime/${FARO.id}`);
  await expect(page.getByText(NO_RESPONDE)).toBeVisible();
  await repararAnilist(page);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: FARO.titulo, level: 1 })).toBeVisible();

  for (const id of ['2100009999', 'abc']) {
    await page.goto(`/anime/${id}`);
    await expect(page.getByText('Este anime no existe en AniList.')).toBeVisible();
  }
});

test('visitar una ficha no guarda el anime', async ({ entrarComo, request }) => {
  const { page } = await entrarComo('Mirona');
  const TREN = 2100000003;
  const consultado = page.waitForResponse((r) => r.url().endsWith(`/animes/anilist/${TREN}`));
  await page.goto(`/anime/${TREN}`);
  await consultado;
  expect(await (await request.get(`${API}/animes/anilist/${TREN}`)).json()).toEqual({ animeId: null });
});

test('una búsqueda fallida no dice que no haya resultados', async ({ entrarComo }) => {
  const { page } = await entrarComo('Paciente');
  await averiarAnilist(page);
  await page.goto('/search');
  await buscar(page, 'faro');
  await expect(page.getByText(NO_RESPONDE)).toBeVisible();
  await expect(page.getByText('No se encontraron resultados')).toHaveCount(0);
});

test('guarda las respuestas en el navegador y las usa si AniList falla', async ({ entrarComo }) => {
  const { page } = await entrarComo('Ahorradora');
  const portadas = page.getByRole('heading', { name: FARO.titulo });
  const peticiones = contarPeticiones(page);
  await page.goto('/');
  await expect(portadas).toHaveCount(2);
  expect(peticiones).toHaveLength(2);

  await page.reload();
  await expect(portadas).toHaveCount(2);
  expect(peticiones).toHaveLength(2);

  // Con las copias caducadas se vuelve a preguntar; si AniList falla, siguen sirviendo.
  await page.evaluate(() => {
    for (const clave of Object.keys(localStorage).filter((k) => k.startsWith('anilist:'))) {
      const copia = JSON.parse(localStorage.getItem(clave));
      localStorage.setItem(clave, JSON.stringify({ ...copia, fecha: copia.fecha - 24 * 60 * 60 * 1000 }));
    }
  });
  const fallidas = await averiarAnilist(page);
  await page.reload();
  await expect(portadas).toHaveCount(2);
  expect(fallidas).toHaveLength(2);
  await expect(page.getByText(NO_RESPONDE)).toHaveCount(0);
});

test('si AniList pide una pausa, no se le vuelve a llamar', async ({ entrarComo }) => {
  const { page } = await entrarComo('Impaciente');
  const enUnMinuto = String(Math.floor(Date.now() / 1000) + 60);
  await page.goto('/search');
  const peticiones = await averiarAnilist(page, { status: 429, headers: { 'X-RateLimit-Reset': enUnMinuto } });
  for (const texto of ['faro', 'cocina']) {
    await buscar(page, texto);
    await expect(page.getByText('Has hecho muchas consultas seguidas a AniList.')).toBeVisible();
  }
  expect(peticiones).toHaveLength(1);
});

test('elige como avatar un personaje de AniList', async ({ entrarComo }) => {
  const { page } = await entrarComo('Fan');
  // Los animes del selector son reales; se responde con uno del catálogo inventado.
  await page.route(ANILIST, (ruta) => ruta.fulfill({
    headers: { 'Access-Control-Allow-Origin': '*' },
    json: { data: { Media: { characters: { nodes: [{ id: 7, name: { full: 'Farera' }, image: { large: 'https://s4.anilist.co/e2e/farera.jpg' } }] } } } },
  }));
  await page.goto('/profile');
  await page.getByTitle('Cambiar avatar').click();
  await page.getByTitle('Farera').click();
  await expect(page.getByText('Avatar actualizado')).toBeVisible();
  await expect(page.getByAltText('Avatar', { exact: true })).toHaveAttribute('src', 'https://s4.anilist.co/e2e/farera.jpg');
});
