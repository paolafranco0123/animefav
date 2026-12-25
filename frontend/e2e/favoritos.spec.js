import { test, expect } from './apoyo';
import { FARO, COCINA } from './entorno';
import { averiarAnilist, repararAnilist } from './anilist';

const tarjeta = (page, titulo) => page.getByRole('group', { name: titulo });
const buscarEn = async (page, titulo, boton, texto) => {
  await tarjeta(page, titulo).getByRole('button', { name: boton }).click();
  await page.getByRole('dialog').getByRole('textbox').fill(texto);
  await page.keyboard.press('Enter');
};

test('elige sus favoritos, se ven en su perfil público y los puede cambiar y quitar', async ({ entrarComo, browser }) => {
  const { page, username } = await entrarComo('Fan');
  await page.goto('/profile');
  await expect(page.getByText('Sin elegir')).toHaveCount(2);

  await buscarEn(page, 'Anime favorito', 'Elegir', 'faro');
  await page.getByRole('dialog').getByRole('button', { name: FARO.titulo }).click();
  await expect(tarjeta(page, 'Anime favorito').getByRole('link', { name: FARO.titulo })).toHaveAttribute('href', `/anime/${FARO.id}`);

  await buscarEn(page, 'Personaje favorito', 'Elegir', 'cocina');
  await page.getByRole('dialog').getByRole('button', { name: `Protagonista de ${COCINA.titulo}` }).click();
  await expect(tarjeta(page, 'Personaje favorito').getByText(`Protagonista de ${COCINA.titulo}`)).toBeVisible();

  // Cualquiera los ve, sin sesión y sin consultar AniList, pero no puede cambiarlos.
  const visita = await (await browser.newContext()).newPage();
  const peticiones = await averiarAnilist(visita);
  await visita.goto(`/u/${username}`);
  await expect(tarjeta(visita, 'Anime favorito').getByText(FARO.titulo)).toBeVisible();
  await expect(tarjeta(visita, 'Personaje favorito').getByText(`Protagonista de ${COCINA.titulo}`)).toBeVisible();
  await expect(tarjeta(visita, 'Anime favorito').getByRole('button')).toHaveCount(0);
  expect(peticiones).toHaveLength(0);

  // Cambiar uno y quitar el otro.
  await buscarEn(page, 'Anime favorito', 'Cambiar', 'cocina');
  await page.getByRole('dialog').getByRole('button', { name: COCINA.titulo }).click();
  await expect(tarjeta(page, 'Anime favorito').getByText(COCINA.titulo)).toBeVisible();
  await tarjeta(page, 'Personaje favorito').getByRole('button', { name: 'Quitar' }).click();
  await expect(tarjeta(page, 'Personaje favorito').getByText('Sin elegir')).toBeVisible();

  await visita.reload();
  await expect(tarjeta(visita, 'Anime favorito').getByText(COCINA.titulo)).toBeVisible();
  await expect(tarjeta(visita, 'Personaje favorito')).toHaveCount(0);
  await visita.context().close();
});

test('si AniList falla al buscar un favorito, avisa y deja reintentar', async ({ entrarComo }) => {
  const { page } = await entrarComo('Paciente');
  await page.goto('/profile');
  await averiarAnilist(page);
  await buscarEn(page, 'Personaje favorito', 'Elegir', 'faro');
  await expect(page.getByText('AniList no responde ahora mismo')).toBeVisible();
  await repararAnilist(page);
  await page.getByRole('button', { name: /reintentar/i }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: `Protagonista de ${FARO.titulo}` })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
