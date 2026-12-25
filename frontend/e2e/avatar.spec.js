import { test, expect, IMAGEN_PNG } from './apoyo';
import { CONTROL } from './entorno';

// En serie: el segundo test cuenta los archivos que llegan a Cloudinary (simulado).
test.describe.configure({ mode: 'serial' });

const elegirArchivo = async (page, archivo) => {
  await page.goto('/profile');
  await page.getByTitle('Cambiar avatar').click();
  await page.getByRole('button', { name: 'Subir foto' }).click();
  await page.locator('input[type="file"]').setInputFiles(archivo);
};

test('sube un avatar válido', async ({ entrarComo }) => {
  const { page } = await entrarComo('Fotogénica');
  await elegirArchivo(page, { name: 'avatar.png', mimeType: 'image/png', buffer: IMAGEN_PNG });
  await expect(page.getByText('Avatar actualizado')).toBeVisible();

  await page.reload();
  await expect(page.getByAltText('Avatar', { exact: true })).toHaveAttribute('src', /^https:\/\/res\.cloudinary\.com\/animefav-e2e\//);
});

test('rechaza un PDF como avatar', async ({ entrarComo, request }) => {
  const subidas = async () => (await (await request.get(`${CONTROL}/subidas`)).json()).length;
  const antes = await subidas();

  const { page } = await entrarComo('Despistada');
  await elegirArchivo(page, { name: 'documento.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') });
  await expect(page.getByText('Formato no permitido. Usa JPG, PNG o WebP.')).toBeVisible();

  expect(await subidas()).toBe(antes);
  await page.reload();
  await expect(page.getByTitle('Cambiar avatar')).toBeVisible();
  await expect(page.getByAltText('Avatar', { exact: true })).toHaveCount(0);
});
