import { test, expect } from './apoyo';
import { API, COCINA, FARO } from './entorno';
import { averiarAnilist } from './anilist';

// Guarda los animes en «Watching» y abre esa lista desde la página de listas.
const abrirLista = async ({ page, token }, request, animes) => {
  const headers = { Authorization: `Bearer ${token}` };
  const listas = await (await request.get(`${API}/listas`, { headers })).json();
  const { id_lista } = listas.find((lista) => lista.nombre === 'Watching');
  for (const { id, titulo } of animes) {
    const guardado = await request.post(`${API}/animes/anilist`, { headers, data: { anilistId: id, titulo, imagen: `https://s4.anilist.co/e2e/${id}-xl.jpg` } });
    const { animeId } = await guardado.json();
    const alta = await request.post(`${API}/listas/${id_lista}/animes`, { headers, data: { animeId } });
    expect(alta.status()).toBe(201);
  }
  await page.goto('/lists');
  await page.getByRole('button', { name: /Watching/ }).click();
  await expect(page.getByRole('heading', { name: 'Watching', level: 1 })).toBeVisible();
};

test('abre la ficha de un anime desde una lista', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Coleccionista');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO]);

  // Un enlace de verdad: así funcionan el teclado y «abrir en otra pestaña».
  await expect(page.getByRole('link', { name: FARO.titulo })).toHaveAttribute('href', `/anime/${FARO.id}`);

  // Se pulsa la portada, no solo el título.
  const portada = await page.getByAltText(FARO.titulo).boundingBox();
  await page.mouse.click(portada.x + portada.width / 2, portada.y + portada.height / 2);

  await expect(page).toHaveURL(`/anime/${FARO.id}`);
  await expect(page.getByRole('heading', { name: FARO.titulo, level: 1 })).toBeVisible();
  await expect(page.getByText(`Sinopsis de ${FARO.titulo}.`)).toBeVisible();
});

test('añade un anime desde su ficha; en «Completed» quedan vistos todos los episodios', async ({ entrarComo }) => {
  const { page } = await entrarComo('Completista');
  await page.goto(`/anime/${FARO.id}`);
  for (const lista of ['Watching', 'Completed']) {
    await page.getByRole('button', { name: 'Añadir a lista' }).click();
    await page.getByRole('button', { name: lista, exact: true }).click();
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(page.getByText('Anime añadido a la lista').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Añadir a lista' })).toHaveCount(0);
  }
  await page.goto('/lists');
  await page.getByRole('button', { name: /Completed/ }).click();
  await expect(page.getByText('✓ 12 eps')).toBeVisible();
  await page.goto('/lists');
  await page.getByRole('button', { name: /Watching/ }).click();
  await expect(page.getByLabel(`Episodios vistos de ${FARO.titulo}`)).toHaveValue('0');
});

test('abre la ficha con el teclado', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Teclista');
  await abrirLista(usuaria, request, [FARO]);
  await usuaria.page.getByRole('link', { name: FARO.titulo }).press('Enter');
  await expect(usuaria.page).toHaveURL(`/anime/${FARO.id}`);
});

test('los controles de la lista siguen funcionando sin abrir la ficha', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Ordenada');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO]);

  const episodios = page.getByLabel(`Episodios vistos de ${FARO.titulo}`);
  await episodios.click();
  const guardado = page.waitForResponse((r) => r.url().endsWith('/progress') && r.ok());
  await episodios.fill('6');
  await guardado;
  await expect(page.getByText('50%')).toBeVisible();
  await expect(page).toHaveURL(/\/lists\?open=\d+$/);

  await page.getByRole('button', { name: `Quitar ${FARO.titulo} de la lista` }).click();
  await expect(page.getByText('Esta lista está vacía')).toBeVisible();
  await expect(page).toHaveURL(/\/lists\?open=\d+$/);
});

test('no deja marcar más episodios de los que tiene el anime', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Exagerada');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO]);
  await expect(page.getByText('/12')).toBeVisible();
  const guardado = page.waitForResponse((r) => r.url().endsWith('/progress') && r.ok());
  await page.getByLabel(`Episodios vistos de ${FARO.titulo}`).fill('40');
  await guardado;
  await expect(page.getByLabel(`Episodios vistos de ${FARO.titulo}`)).toHaveValue('12');
  await expect(page.getByText('100%')).toBeVisible();
});

test('si AniList falla, la lista se sigue viendo y avisa', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Paciente');
  await averiarAnilist(usuaria.page);
  await abrirLista(usuaria, request, [FARO]);
  await expect(usuaria.page.getByRole('link', { name: FARO.titulo })).toBeVisible();
  await expect(usuaria.page.getByRole('alert').filter({ hasText: 'AniList no responde ahora mismo.' })).toBeVisible();
  await expect(usuaria.page.getByText('/?')).toBeVisible();
});

test('muestra sin enlace un anime que no tiene ID de AniList', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Veterana');
  const { page } = usuaria;
  await page.route('**/api/listas/*/animes', async (ruta) => {
    const respuesta = await ruta.fetch();
    const animes = await respuesta.json();
    await ruta.fulfill({
      response: respuesta,
      json: animes.map((a) => (a.anilist_id === COCINA.id ? { ...a, anilist_id: null } : a)),
    });
  });
  await abrirLista(usuaria, request, [FARO, COCINA]);

  await expect(page.getByRole('heading', { name: COCINA.titulo })).toBeVisible();
  await expect(page.getByRole('link', { name: COCINA.titulo })).toHaveCount(0);
  await expect(page.getByRole('link', { name: FARO.titulo })).toBeVisible();
});

test('en el móvil se ven los botones de quitar, editar y eliminar', async ({ entrarComo, request }) => {
  const movil = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const usuaria = await entrarComo('Viajera', 'user', movil);
  const { page, token } = usuaria;
  const alta = await request.post(`${API}/listas`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { nombre: 'Favoritos', color: 'rose' },
  });
  expect(alta.status()).toBe(201);

  // Playwright da por visible un elemento con opacidad 0: hay que mirar el estilo.
  await page.goto('/lists');
  for (const accion of ['Editar', 'Eliminar']) {
    await expect(page.getByRole('button', { name: `${accion} la lista Favoritos` }).locator('..')).toHaveCSS('opacity', '1');
  }
  await abrirLista(usuaria, request, [FARO]);
  await expect(page.getByRole('button', { name: `Quitar ${FARO.titulo} de la lista` })).toHaveCSS('opacity', '1');
});

test('al volver de la ficha sigue abierta la misma lista', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Viajera');
  const { page } = usuaria;
  const titulo = page.getByRole('heading', { name: 'Watching', level: 1 });
  await abrirLista(usuaria, request, [FARO]);

  await page.getByRole('link', { name: FARO.titulo }).click();
  await expect(page).toHaveURL(`/anime/${FARO.id}`);
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(titulo).toBeVisible();
  await expect(page.getByRole('link', { name: FARO.titulo })).toBeVisible();

  await page.reload();
  await expect(titulo).toBeVisible();

  await page.getByRole('button', { name: 'Volver a mis listas' }).click();
  await expect(page.getByRole('heading', { name: 'Mis listas', level: 1 })).toBeVisible();
  await expect(page).toHaveURL('/lists');
});
