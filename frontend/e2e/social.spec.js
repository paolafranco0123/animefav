import { test, expect, guardarEnWatching } from './apoyo';
import { API, COCINA, FARO } from './entorno';

test('busca a una usuaria, la sigue y ve su lista pública, pero no la privada', async ({ entrarComo, request }) => {
  // La autora tiene un anime en «Watching» y hace pública esa lista desde la web.
  const autora = await entrarComo('Autora');
  await guardarEnWatching(request, autora.token, [FARO]);
  await autora.page.goto('/lists');
  await autora.page.getByRole('button', { name: /Watching/ }).click();
  const interruptor = autora.page.getByRole('switch', { name: 'Lista pública' });
  await expect(interruptor).toHaveAttribute('aria-checked', 'false');
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'true');

  // La lectora la busca, abre su perfil y la sigue.
  const lectora = await entrarComo('Lectora');
  const { page } = lectora;
  await page.goto('/usuarios');
  await page.getByLabel('Nombre de usuario').fill(`@${autora.username.toUpperCase()}`);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('link', { name: `@${autora.username}` }).click();
  await expect(page).toHaveURL(`/u/${autora.username}`);
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dejar de seguir' })).toBeVisible();

  // Solo aparece la lista pública, y desde ella se llega a la ficha.
  await expect(page.getByRole('link', { name: 'Watching 1 anime' })).toBeVisible();
  await expect(page.getByText('Completed')).toHaveCount(0);
  await expect(page.getByText(autora.email)).toHaveCount(0);
  await page.getByRole('link', { name: 'Watching 1 anime' }).click();
  await expect(page.getByRole('heading', { name: 'Watching', level: 1 })).toBeVisible();
  const urlLista = page.url();
  await page.getByRole('link', { name: FARO.titulo }).click();
  await expect(page).toHaveURL(`/anime/${FARO.id}`);

  // Con el ID de una lista privada en la dirección no se ve nada.
  const listas = await (await request.get(`${API}/listas`, { headers: { Authorization: `Bearer ${autora.token}` } })).json();
  const privada = listas.find((lista) => lista.nombre === 'Completed');
  await page.goto(`/u/${autora.username}/listas/${privada.id_lista}`);
  await expect(page.getByText('Esta lista no existe o es privada')).toBeVisible();

  // Cada una lo ve en su perfil.
  await page.goto('/profile');
  await expect(page.getByRole('region', { name: 'Siguiendo (1)' }).getByRole('link', { name: `@${autora.username}` })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Seguidores (0)' })).toBeVisible();
  await autora.page.goto('/profile');
  await expect(autora.page.getByRole('region', { name: 'Seguidores (1)' }).getByRole('link', { name: `@${lectora.username}` })).toBeVisible();

  // La autora vuelve a cerrar la lista: el enlace guardado deja de funcionar.
  await autora.page.goto('/lists');
  await autora.page.getByRole('button', { name: /Watching/ }).click();
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'false');
  await page.goto(urlLista);
  await expect(page.getByText('Esta lista no existe o es privada')).toBeVisible();

  // Dejar de seguir.
  await page.goto(`/u/${autora.username}`);
  await expect(page.getByText('No tiene listas públicas')).toBeVisible();
  await page.getByRole('button', { name: 'Dejar de seguir' }).click();
  await expect(page.getByRole('button', { name: 'Seguir', exact: true })).toBeVisible();
  await page.goto('/profile');
  await expect(page.getByRole('region', { name: 'Siguiendo (0)' })).toBeVisible();
});

test('un perfil público se ve sin iniciar sesión; seguir lleva al login', async ({ entrarComo, request, page }) => {
  const autora = await entrarComo('Abierta');
  await guardarEnWatching(request, autora.token, [COCINA]);
  await page.goto(`/u/${autora.username}`);
  await expect(page.getByRole('heading', { name: 'Abierta', level: 1 })).toBeVisible();
  await expect(page.getByText('No tiene listas públicas')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  await expect(page).toHaveURL('/login');

  await page.goto('/u/no_existe_nadie');
  await expect(page.getByText('Este usuario no existe')).toBeVisible();
});

test('en su propio perfil público no puede seguirse', async ({ entrarComo }) => {
  const { page, username } = await entrarComo('Ella');
  await page.goto('/profile');
  await page.getByRole('link', { name: 'Ver mi perfil público' }).click();
  await expect(page).toHaveURL(`/u/${username}`);
  await expect(page.getByRole('link', { name: 'Editar mi perfil' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Seguir', exact: true })).toHaveCount(0);
});
