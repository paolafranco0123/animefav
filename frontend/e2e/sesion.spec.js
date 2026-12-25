import { test, expect, emailNuevo, usernameNuevo } from './apoyo';
import { CLAVE, CONTROL } from './entorno';

const enviar = (page) => page.locator('button[type="submit"]').click();

test('registro, verificación por correo, login y logout', async ({ page, request }) => {
  const email = emailNuevo('registro');

  await page.goto('/login');
  await page.getByRole('button', { name: 'Registrarse' }).click();
  await page.locator('input[name="nombre"]').fill('Nueva');
  await page.locator('input[name="username"]').fill(usernameNuevo());
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(CLAVE);
  await enviar(page);
  await expect(page.getByText('Revisa tu email')).toBeVisible();

  // Sin verificar el correo no se puede entrar.
  await enviar(page);
  await expect(page.getByText('Debes verificar tu email antes de entrar')).toBeVisible();

  const correos = await (await request.get(`${CONTROL}/correos`, { params: { para: email } })).json();
  expect(correos).toHaveLength(1);
  await page.goto(correos[0].html.match(/href="([^"]+\/verify\?token=[^"]+)"/)[1]);
  await expect(page.getByText('¡Cuenta verificada!')).toBeVisible();

  await page.getByRole('link', { name: 'Ir al login' }).click();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(CLAVE);
  await enviar(page);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Nueva' })).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL('/login');
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

  // Con la sesión cerrada, las páginas privadas devuelven al login.
  await page.goto('/profile');
  await expect(page).toHaveURL('/login');
});

test('rechaza el login con una contraseña incorrecta', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[name="email"]').fill(emailNuevo('nadie'));
  await page.locator('input[name="password"]').fill('Incorrecta123');
  await enviar(page);
  await expect(page.getByText('Credenciales invalidas')).toBeVisible();
  await expect(page).toHaveURL('/login');
});
