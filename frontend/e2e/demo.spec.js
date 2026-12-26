import { test, expect } from './apoyo';
import { API, COCINA } from './entorno';

test('la cuenta demo ve un aviso, crea listas y puntúa, pero no se le ofrece publicar ni cambiar la cuenta', async ({ entrarComo, request }) => {
  const vecina = await entrarComo('Vecina');
  const headers = { Authorization: `Bearer ${vecina.token}` };
  const { animeId } = await (await request.post(`${API}/animes/anilist`, { headers, data: { anilistId: COCINA.id, titulo: COCINA.titulo, imagen: null } })).json();
  await request.post(`${API}/resenias/anime/${animeId}`, { headers, data: { texto: `Reseña de ${vecina.username}` } });

  const { page, username } = await entrarComo('Muestra', 'demo');
  const aviso = page.getByRole('complementary', { name: 'Modo demo' });

  // Lo que sí puede
  await page.goto('/lists');
  await expect(aviso).toContainText('Estás en modo demo');
  await page.getByRole('button', { name: 'Nueva lista' }).click();
  await page.getByPlaceholder('Nombre de la lista...').fill('Lista de prueba');
  await page.getByRole('button', { name: 'Crear lista' }).click();
  await expect(page.getByText('Lista creada')).toBeVisible();
  const listas = await page.evaluate(async (api) =>
    (await fetch(`${api}/listas`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })).json(), API);
  await page.goto(`/lists?open=${listas[0].id_lista}`);
  await expect(page.getByRole('switch', { name: 'Lista pública' })).toBeDisabled();

  await page.goto(`/anime/${COCINA.id}`);
  await page.getByRole('button', { name: 'Puntuar con 8', exact: true }).click();
  await expect(page.getByText('Puntuación guardada')).toBeVisible();

  // Lo que no
  await expect(page.getByText('No puedes publicar reseñas en modo demo.')).toBeVisible();
  await expect(page.getByText(`Reseña de ${vecina.username}`)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Me gusta/ }).first()).toBeDisabled();
  await expect(page.getByText('puedes leer el foro, pero no participar')).toBeVisible();

  await page.goto(`/u/${vecina.username}`);
  await expect(page.getByText('No puedes seguir a nadie en modo demo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Seguir' })).toHaveCount(0);

  await page.goto('/profile');
  await expect(page.getByText('Sin perfil público en modo demo')).toBeVisible();
  await expect(page.getByTitle(/Cambiar avatar|Editar perfil/)).toHaveCount(0);

  // Para los demás, la cuenta demo no tiene perfil, y a ellos no les sale el aviso
  await vecina.page.goto(`/u/${username}`);
  await expect(vecina.page.getByText('Este usuario no existe')).toBeVisible();
  await expect(vecina.page.getByRole('complementary', { name: 'Modo demo' })).toHaveCount(0);
});
