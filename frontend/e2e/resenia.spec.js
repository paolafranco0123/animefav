import { test, expect } from './apoyo';
import { COCINA } from './entorno';

// La ficha guarda el anime en la base de datos al abrirse; hasta entonces no se puede reseñar.
const abrirFicha = async (page) => {
  const importado = page.waitForResponse((r) => r.url().includes('/anilist/import/') && r.ok());
  await page.goto(`/anime/${COCINA.id}`);
  await importado;
};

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
