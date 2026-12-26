import { test, expect } from './apoyo';
import { API, FARO } from './entorno';

const enlaceAdmin = (page) => page.getByRole('link', { name: 'Admin', exact: true });

test('un usuario normal no puede entrar al panel de administración', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Curiosa');
  await page.goto('/admin');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Curiosa' })).toBeVisible();
  await expect(enlaceAdmin(page)).toHaveCount(0);

  // La web solo esconde el panel; quien protege los datos es el backend.
  for (const ruta of ['dashboard', 'usuarios', 'resenias', 'estadisticas', 'foro/reportes']) {
    const res = await request.get(`${API}/admin/${ruta}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status(), ruta).toBe(403);
  }
});

test('un administrador cambia el rol de una cuenta y la bloquea y desbloquea en el foro', async ({ entrarComo }) => {
  const nombre = `Cambiante${Date.now()}`;
  const { page: suya } = await entrarComo(nombre);
  const { page } = await entrarComo('Jefa', 'admin');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
  await page.getByPlaceholder('Buscar por nombre o email...').fill(nombre);
  await page.getByRole('button', { name: `Bloquear a ${nombre} en el foro` }).click();
  await expect(page.getByText('Usuario bloqueado del foro')).toBeVisible();
  await suya.goto(`/anime/${FARO.id}`);
  await expect(suya.getByText('un administrador te ha bloqueado')).toBeVisible();
  await page.getByRole('button', { name: `Desbloquear a ${nombre} en el foro` }).click();
  await expect(page.getByText('Usuario desbloqueado')).toBeVisible();
  await suya.reload();
  await expect(suya.getByRole('button', { name: 'Nuevo hilo' })).toBeVisible();

  await page.getByLabel(`Rol de ${nombre}`).selectOption('demo');
  await expect(page.getByText('Rol actualizado')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
  await expect(page.getByLabel(`Rol de ${nombre}`)).toHaveValue('demo');
});

test('un administrador sí puede entrar', async ({ entrarComo }) => {
  const { page } = await entrarComo('Jefa', 'admin');
  await page.goto('/admin');
  await expect(enlaceAdmin(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /Usuarios/ })).toBeVisible();
  await expect(page).toHaveURL('/admin');
});

test('eliminar una cuenta pide confirmación', async ({ entrarComo }) => {
  const nombre = `Pasajera${Date.now()}`;
  await entrarComo(nombre);
  const { page } = await entrarComo('Jefa', 'admin');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
  await page.getByPlaceholder('Buscar por nombre o email...').fill(nombre);

  const eliminar = page.getByRole('button', { name: `Eliminar a ${nombre}` });
  await eliminar.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(eliminar).toBeVisible();

  await eliminar.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByText('Usuario eliminado')).toBeVisible();
  await expect(eliminar).toHaveCount(0);
});
