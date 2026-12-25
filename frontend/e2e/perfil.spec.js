import { test, expect } from './apoyo';
import { FARO } from './entorno';

test('abre desde el perfil la ficha de un anime puntuado', async ({ entrarComo }) => {
  const { page } = await entrarComo('Critica');
  await page.goto(`/anime/${FARO.id}`);
  await page.getByRole('button', { name: 'Puntuar con 8', exact: true }).click();
  await expect(page.getByText('Puntuación guardada')).toBeVisible();

  await page.goto('/profile');
  await page.getByRole('link', { name: FARO.titulo }).click();
  await expect(page).toHaveURL(`/anime/${FARO.id}`);
  await expect(page.getByRole('heading', { name: FARO.titulo, level: 1 })).toBeVisible();
});
