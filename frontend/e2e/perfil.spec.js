import { test, expect, usernameNuevo } from './apoyo';
import { FARO } from './entorno';

test('cambia su nombre de usuario', async ({ entrarComo }) => {
  const { page, username } = await entrarComo('Mudable');
  const nuevo = usernameNuevo();
  await page.goto('/profile');
  await expect(page.getByText(`@${username}`)).toBeVisible();
  await page.getByTitle('Editar perfil').click();
  await page.getByLabel('Nombre de usuario').fill(nuevo);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Perfil actualizado')).toBeVisible();
  await page.reload();
  await expect(page.getByText(`@${nuevo}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mudable' })).toBeVisible();
});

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
