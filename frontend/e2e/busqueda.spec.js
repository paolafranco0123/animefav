import { test, expect } from './apoyo';
import { COCINA, FARO } from './entorno';

const buscar = async (page, texto) => {
  await page.getByPlaceholder('Busca por título...').fill(texto);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
};

test('busca un anime y abre su detalle', async ({ entrarComo }) => {
  const { page } = await entrarComo('Buscadora');
  await page.goto('/search');
  await buscar(page, 'faro');

  await expect(page.getByText('1 resultado', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: COCINA.titulo })).toHaveCount(0);
  await page.getByRole('heading', { name: FARO.titulo }).click();

  await expect(page).toHaveURL(`/anime/${FARO.id}`);
  await expect(page.getByRole('heading', { name: FARO.titulo, level: 1 })).toBeVisible();
  await expect(page.getByText(`Sinopsis de ${FARO.titulo}.`)).toBeVisible();
  await expect(page.getByText('Estudio E2E')).toBeVisible();
  await expect(page.getByText('12 episodios')).toBeVisible();
  await expect(page.getByText('8.4', { exact: true })).toBeVisible();
});

test('avisa cuando la búsqueda no encuentra nada', async ({ entrarComo }) => {
  const { page } = await entrarComo('Buscadora');
  await page.goto('/search');
  await buscar(page, 'titulo que no existe');
  await expect(page.getByText('No se encontraron resultados')).toBeVisible();
});

test('filtra por tipo y se puede quitar el filtro', async ({ entrarComo }) => {
  const { page } = await entrarComo('Buscadora');
  await page.goto('/search');
  await page.getByRole('button', { name: 'Filtros' }).click();
  await page.getByLabel('Tipo').selectOption({ label: 'Película' });
  await expect(page.getByText('1 resultado', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Tren de Medianoche' })).toBeVisible();

  await page.getByRole('button', { name: 'Quitar el filtro Tipo' }).click();
  await expect(page.getByText('Busca por título o usa los filtros.')).toBeVisible();
});
