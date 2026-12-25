import { test, expect } from './apoyo';
import { API } from './entorno';

const enlaceAdmin = (page) => page.getByRole('link', { name: 'Admin', exact: true });

test('un usuario normal no puede entrar al panel de administración', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Curiosa');
  await page.goto('/admin');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Curiosa' })).toBeVisible();
  await expect(enlaceAdmin(page)).toHaveCount(0);

  // La web solo esconde el panel; quien protege los datos es el backend.
  for (const ruta of ['dashboard', 'usuarios', 'resenias', 'estadisticas']) {
    const res = await request.get(`${API}/admin/${ruta}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status(), ruta).toBe(403);
  }
});

test('un administrador sí puede entrar', async ({ entrarComo }) => {
  const { page } = await entrarComo('Jefa', 'admin');
  await page.goto('/admin');
  await expect(enlaceAdmin(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /Usuarios/ })).toBeVisible();
  await expect(page).toHaveURL('/admin');
});
