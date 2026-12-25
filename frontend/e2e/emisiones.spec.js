import { test, expect, guardarEnWatching } from './apoyo';
import { averiarAnilist, repararAnilist } from './anilist';
import { COCINA, FARO, RADIO } from './entorno';

test('el calendario muestra solo los animes en emisión', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Puntual');
  await guardarEnWatching(request, token, [FARO, RADIO], 2);
  await page.goto('/calendar');
  await expect(page.getByRole('heading', { name: 'domingo' })).toBeVisible();
  await expect(page.getByRole('heading', { name: RADIO.titulo })).toBeVisible();
  await expect(page.getByText(/Ep\. 3 · .*15:16 \(España\)/)).toBeVisible();
  await expect(page.getByText('2/? eps')).toBeVisible();
  await expect(page.getByRole('heading', { name: FARO.titulo })).toHaveCount(0);
});

test('si AniList falla, el calendario no dice que no haya animes en emisión', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Puntual');
  await guardarEnWatching(request, token, [RADIO]);
  await averiarAnilist(page);
  await page.goto('/calendar');
  await expect(page.getByText('AniList no responde ahora mismo.')).toBeVisible();
  await expect(page.getByText('No tienes animes en emisión')).toHaveCount(0);
  await repararAnilist(page);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: RADIO.titulo })).toBeVisible();
});

test('las estadísticas calculan los géneros favoritos', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Analista');
  // Faro: Action y Drama. Radio: Drama. Cocina (Comedy) no cuenta: no ha visto ningún episodio.
  await guardarEnWatching(request, token, [FARO, RADIO], 1);
  await guardarEnWatching(request, token, [COCINA]);
  await page.goto('/stats');
  const generos = page.locator('div', { has: page.getByRole('heading', { name: 'Géneros favoritos' }) }).last();
  await expect(generos.getByText('Drama')).toBeVisible();
  await expect(generos.getByText('67%')).toBeVisible();
  await expect(generos.getByText('Action')).toBeVisible();
  await expect(generos.getByText('33%')).toBeVisible();
  await expect(generos.getByText('Comedy')).toHaveCount(0);
});
