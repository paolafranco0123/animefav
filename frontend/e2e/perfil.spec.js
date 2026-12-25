import { test, expect } from './apoyo';
import { API, FARO } from './entorno';

test('abre desde el perfil la ficha de un anime puntuado', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Critica');
  const headers = { Authorization: `Bearer ${token}` };
  const importado = await request.post(`${API}/anilist/import/${FARO.id}`, { headers });
  expect(importado.ok()).toBe(true);

  await page.goto(`/anime/${FARO.id}`);
  await page.getByRole('button', { name: 'Puntuar con 8', exact: true }).click();
  await expect(page.getByText('Puntuación guardada')).toBeVisible();

  await page.goto('/profile');
  await page.getByRole('link', { name: FARO.titulo }).click();
  await expect(page).toHaveURL(`/anime/${FARO.id}`);
  await expect(page.getByRole('heading', { name: FARO.titulo, level: 1 })).toBeVisible();
});
