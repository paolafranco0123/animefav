import { test, expect } from './apoyo';
import { COCINA } from './entorno';

const abrirFicha = (page) => page.goto(`/anime/${COCINA.id}`);

test('sin sesión se ve la ficha con las reseñas, y para participar hay que entrar', async ({ entrarComo, page }) => {
  const autora = await entrarComo('Pública');
  const texto = `Reseña abierta ${autora.email}`;
  await abrirFicha(autora.page);
  await autora.page.getByRole('button', { name: /Escribe tu reseña/ }).click();
  await autora.page.getByPlaceholder('Escribe tu opinión sobre este anime...').fill(texto);
  await autora.page.getByRole('button', { name: 'Guardar' }).click();
  await expect(autora.page.getByText('Reseña guardada')).toBeVisible();

  await abrirFicha(page);
  await expect(page.getByRole('heading', { name: COCINA.titulo, level: 1 })).toBeVisible();
  await expect(page.getByText(texto)).toBeVisible();
  await expect(page.getByText('Mi puntuación')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Escribe tu reseña/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Añadir a lista' }).click();
  await expect(page).toHaveURL('/login');
});

test('escribe una reseña, puntúa el anime y otro usuario le da «me gusta»', async ({ entrarComo }) => {
  const autora = await entrarComo('Autora');
  const texto = `Reseña de prueba ${autora.email}`;
  await abrirFicha(autora.page);

  await autora.page.getByRole('button', { name: /Escribe tu reseña/ }).click();
  const cuadro = autora.page.getByPlaceholder('Escribe tu opinión sobre este anime...');
  await cuadro.fill('Corta');
  await autora.page.getByRole('button', { name: 'Guardar' }).click();
  await expect(autora.page.getByText('La reseña debe tener al menos 10 caracteres')).toBeVisible();
  await cuadro.fill(texto);
  await autora.page.getByRole('button', { name: 'Guardar' }).click();
  await expect(autora.page.getByText('Reseña guardada')).toBeVisible();

  await autora.page.getByRole('button', { name: 'Puntuar con 9', exact: true }).click();
  await expect(autora.page.getByText('Puntuación guardada')).toBeVisible();

  // Ambas siguen ahí al recargar: están en la base de datos, no solo en pantalla.
  await autora.page.reload();
  await expect(autora.page.getByText(texto)).toBeVisible();
  await expect(autora.page.getByText('9/10')).toBeVisible();

  const lectora = await entrarComo('Lectora');
  await abrirFicha(lectora.page);
  const tarjeta = lectora.page.locator('div', { has: lectora.page.getByText(texto) }).filter({ has: lectora.page.getByRole('button', { name: /Me gusta/ }) }).last();
  await tarjeta.getByRole('button', { name: 'Me gusta (0)' }).click();
  await expect(tarjeta.getByRole('button', { name: 'Me gusta (1)' })).toBeVisible();
});
