import { test, expect, guardarEnWatching } from './apoyo';
import { API, COCINA, FARO, RADIO } from './entorno';
import { averiarAnilist } from './anilist';

// Guarda los animes en «Viendo» (Watching en la base de datos) y abre esa lista desde la página de listas.
const abrirLista = async ({ page, token }, request, animes) => {
  await guardarEnWatching(request, token, animes);
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Abrir Viendo' }).click();
  await expect(page.getByRole('heading', { name: 'Viendo', level: 1 })).toBeVisible();
};

// El menú «···» de un anime: devuelve la ventana que se abre
const abrirOpciones = async (page, anime) => {
  await page.getByRole('button', { name: `Opciones de ${anime.titulo}` }).click();
  return page.getByRole('dialog', { name: 'Opciones del anime' });
};
const quitar = async (page, anime) => (await abrirOpciones(page, anime)).getByRole('button', { name: 'Quitar de la lista' }).click();
const escribirEpisodios = async (page, anime, n) => {
  const campo = (await abrirOpciones(page, anime)).getByLabel('Episodios vistos');
  await campo.fill(n);
  const guardado = page.waitForResponse((r) => r.url().endsWith('/progress') && r.ok());
  await campo.press('Enter');
  await guardado;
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

test('añade un anime desde su ficha; en «Completado» quedan vistos todos los episodios', async ({ entrarComo }) => {
  const { page } = await entrarComo('Completista');
  await page.goto(`/anime/${FARO.id}`);
  for (const lista of ['Viendo', 'Completado']) {
    await page.getByRole('button', { name: 'Añadir a lista' }).click();
    await page.getByRole('button', { name: lista, exact: true }).click();
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(page.getByText('Anime añadido a la lista').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Añadir a lista' })).toHaveCount(0);
  }
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Completado' }).click();
  await expect(page.getByText('12 episodios vistos')).toBeVisible();
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Abrir Viendo' }).click();
  await expect(page.getByText('Sin empezar, 12 episodios')).toBeVisible();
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

  await escribirEpisodios(page, FARO, '6');
  await expect(page.getByText('Episodio 6 de 12')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: `Progreso de ${FARO.titulo}` })).toHaveAttribute('aria-valuenow', '6');
  await expect(page).toHaveURL(/\/lists\?open=\d+$/);

  await quitar(page, FARO);
  await expect(page.getByText('Esta lista está vacía')).toBeVisible();
  await expect(page).toHaveURL(/\/lists\?open=\d+$/);
});

test('no deja marcar más episodios de los que tiene el anime', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Exagerada');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO]);
  await escribirEpisodios(page, FARO, '40');
  await expect(page.getByText('Episodio 12 de 12')).toBeVisible();
  // Ya no se puede sumar más: en su lugar se ofrece pasarlo a «Completado»
  await expect(page.getByRole('button', { name: `Sumar un episodio a ${FARO.titulo}` })).toHaveCount(0);
  await page.getByRole('button', { name: `Pasar ${FARO.titulo} a Completado` }).click();
  await expect(page.getByText(`${FARO.titulo} está ahora en Completado`)).toBeVisible();
  await expect(page.getByText('Esta lista está vacía')).toBeVisible();
});

test('si AniList falla, la lista se sigue viendo y avisa', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Paciente');
  await averiarAnilist(usuaria.page);
  await abrirLista(usuaria, request, [FARO]);
  await expect(usuaria.page.getByRole('link', { name: FARO.titulo })).toBeVisible();
  await expect(usuaria.page.getByRole('alert').filter({ hasText: 'AniList no responde ahora mismo.' })).toBeVisible();
  await expect(usuaria.page.getByText('Sin empezar', { exact: true })).toBeVisible();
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

test('en el móvil se ven los botones de opciones, editar y eliminar', async ({ entrarComo, request }) => {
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
  await expect(page.getByRole('button', { name: `Opciones de ${FARO.titulo}` })).toHaveCSS('opacity', '1');
});

test('al volver de la ficha sigue abierta la misma lista', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Viajera');
  const { page } = usuaria;
  const titulo = page.getByRole('heading', { name: 'Viendo', level: 1 });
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

const sumar = (page, anime) => page.getByRole('button', { name: `Sumar un episodio a ${anime.titulo}` });
const progreso = (page, anime) => page.getByRole('progressbar', { name: `Progreso de ${anime.titulo}` });

test('desde «Mis listas» suma episodios y, al terminar, pasa el anime a «Completado»', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Maratoniana');
  await guardarEnWatching(request, token, [FARO], 9);
  await page.goto('/lists');
  await expect(progreso(page, FARO)).toHaveAttribute('aria-valuenow', '9');

  // Tres pulsaciones seguidas: no se pierde ninguna
  await sumar(page, FARO).click();
  await sumar(page, FARO).click();
  await sumar(page, FARO).click();
  await expect(progreso(page, FARO)).toHaveAttribute('aria-valuenow', '12');
  await expect(sumar(page, FARO)).toBeDisabled();

  await page.getByRole('button', { name: 'Pasar a Completado' }).click();
  await expect(page.getByText('No estás viendo nada')).toBeVisible();
  await page.getByRole('link', { name: 'Completado' }).click();
  await expect(page.getByRole('link', { name: FARO.titulo })).toBeVisible();
  await expect(page.getByText('12 episodios vistos')).toBeVisible();
});

test('mueve un anime a otra lista y lo deshace sin perder el progreso', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Indecisa');
  await guardarEnWatching(request, token, [FARO], 5);
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Abrir Viendo' }).click();
  for (const lista of ['En pausa', 'Completado']) {
    await (await abrirOpciones(page, FARO)).getByRole('button', { name: lista }).click();
    await expect(page.getByText('Esta lista está vacía')).toBeVisible();
    await page.getByText(`${FARO.titulo} está ahora en ${lista}`).getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByText('Episodio 5 de 12')).toBeVisible();
  }
  await page.reload();
  await expect(page.getByText('Episodio 5 de 12')).toBeVisible();
});

test('deshace quitar un anime y conserva los episodios vistos', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Arrepentida');
  await guardarEnWatching(request, token, [FARO], 7);
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Abrir Viendo' }).click();
  await quitar(page, FARO);
  await expect(page.getByText('Esta lista está vacía')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('Episodio 7 de 12')).toBeVisible();
});

test('busca y ordena dentro de una lista', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Metódica');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO, COCINA]);
  const titulos = page.getByRole('main').getByRole('heading', { level: 2 });
  await page.getByLabel('Ordenar').selectOption('titulo');
  await expect(titulos).toHaveText([COCINA.titulo, FARO.titulo]);
  await page.getByLabel('Buscar en esta lista').fill('galactica'); // sin la tilde
  await expect(titulos).toHaveText([COCINA.titulo]);
  await page.getByLabel('Buscar en esta lista').fill('nada de esto');
  await expect(page.getByText('Ningún anime de esta lista coincide con «nada de esto».')).toBeVisible();
});

test('crea una lista con color, le cambia el nombre y el color, y pide confirmación antes de eliminarla', async ({ entrarComo }) => {
  const { page } = await entrarComo('Creadora');
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Nueva lista' }).click();
  await page.getByPlaceholder('Nombre de la lista...').fill('Para el tren');
  await page.getByRole('radio', { name: 'Verde' }).check({ force: true });
  await page.getByRole('button', { name: 'Crear lista' }).click();
  await expect(page.getByRole('link', { name: 'Para el tren' })).toBeVisible();

  await page.getByRole('button', { name: 'Editar la lista Para el tren' }).click();
  await expect(page.getByRole('radio', { name: 'Verde' })).toBeChecked();
  await page.getByLabel('Nuevo nombre de la lista').fill('Para el avión');
  await page.getByRole('radio', { name: 'Naranja' }).check({ force: true });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('link', { name: 'Para el avión' })).toBeVisible();

  await page.getByRole('button', { name: 'Editar la lista Para el avión' }).click();
  await expect(page.getByRole('radio', { name: 'Naranja' })).toBeChecked();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  await page.getByRole('button', { name: 'Eliminar la lista Para el avión' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('link', { name: 'Para el avión' })).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar la lista Para el avión' }).click();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Para el avión' })).toHaveCount(0);
});

test('pone en grande el último que se ha visto, sin moverlo mientras se pulsa', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Constante');
  await guardarEnWatching(request, token, [FARO, COCINA]);
  await page.goto('/lists');
  const titulos = page.getByRole('region', { name: 'Viendo ahora' }).getByRole('heading', { level: 3 });
  await expect(titulos).toHaveCount(2);
  const [, segundo] = await titulos.allTextContents();
  const anime = [FARO, COCINA].find(({ titulo }) => titulo === segundo);

  await page.waitForTimeout(1100); // la base de datos guarda la hora con segundos
  const guardado = page.waitForResponse((r) => r.url().endsWith('/progress') && r.ok());
  await sumar(page, anime).click();
  await guardado;
  await expect(titulos.nth(1)).toHaveText(segundo);
  await page.reload();
  await expect(titulos.first()).toHaveText(segundo);
});

test('avisa de los episodios sin ver y, al día, de cuándo sale el siguiente', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Puntual');
  await page.clock.setFixedTime(new Date('2026-12-29T12:00:00Z')); // el tercero sale el domingo 3 de enero
  await guardarEnWatching(request, token, [RADIO], 1);
  await page.goto('/lists');
  await expect(page.getByText('1 sin ver')).toBeVisible();
  await expect(page.getByText('de 2 emitidos')).toBeVisible();
  await expect(progreso(page, RADIO)).toHaveAttribute('aria-valuemax', '2');
  await sumar(page, RADIO).click();
  await expect(page.getByText('Nuevo el domingo')).toBeVisible();
  // Sigue en emisión: estar al día no es haberlo terminado
  await expect(page.getByRole('button', { name: 'Pasar a Completado' })).toHaveCount(0);
});

test('enseña la nota en la portada y ordena por ella', async ({ entrarComo, request }) => {
  const usuaria = await entrarComo('Crítica');
  const { page } = usuaria;
  await abrirLista(usuaria, request, [FARO, COCINA]);
  await expect(page.getByRole('img', { name: /^Tu nota/ })).toHaveCount(0);
  await page.goto(`/anime/${COCINA.id}`);
  await page.getByRole('button', { name: 'Puntuar con 9', exact: true }).click();
  await expect(page.getByText('Puntuación guardada')).toBeVisible();
  await page.goto('/lists');
  await page.getByRole('link', { name: 'Abrir Viendo' }).click();
  await expect(page.getByRole('img', { name: 'Tu nota: 9' })).toBeVisible();
  await page.getByLabel('Ordenar').selectOption('nota');
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([COCINA.titulo, FARO.titulo]);
});

test('«¿Qué veo hoy?» elige un pendiente y lo pasa a «Viendo»', async ({ entrarComo, request }) => {
  const { page, token } = await entrarComo('Dudosa');
  await guardarEnWatching(request, token, [FARO, COCINA]);
  const headers = { Authorization: `Bearer ${token}` };
  const listas = await (await request.get(`${API}/listas`, { headers })).json();
  const id = (nombre) => listas.find((l) => l.nombre === nombre).id_lista;
  for (const { id_anime } of await (await request.get(`${API}/listas/${id('Watching')}/animes`, { headers })).json()) {
    await request.patch(`${API}/listas/${id('Watching')}/animes/${id_anime}/mover`, { headers, data: { destino: id('Plan to Watch') } });
  }

  await page.goto(`/lists?open=${id('Plan to Watch')}`);
  await page.getByRole('button', { name: '¿Qué veo hoy?' }).click();
  const elegido = page.getByRole('dialog').getByRole('heading');
  const primero = await elegido.textContent();
  await page.getByRole('button', { name: 'Otro' }).click();
  await expect(elegido).not.toHaveText(primero);
  const segundo = await elegido.textContent();
  await page.getByRole('button', { name: 'Empezar a verlo' }).click();
  await expect(page.getByText(`${segundo} está ahora en Viendo`)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: segundo })).toHaveCount(0);
  await page.getByRole('button', { name: 'Volver a mis listas' }).click();
  await expect(page.getByRole('region', { name: 'Viendo ahora' }).getByRole('link', { name: segundo })).toBeVisible();
});

test('desde el inicio se añade un anime a una lista y se sigue viendo', async ({ entrarComo }) => {
  const { page } = await entrarComo('Casera');
  await page.goto('/');
  await page.getByRole('button', { name: `Añadir ${FARO.titulo} a una lista` }).first().click();
  await page.getByRole('dialog', { name: 'Añadir a una lista' }).getByRole('button', { name: 'Viendo' }).click();
  await expect(page.getByText(`${FARO.titulo} está ahora en Viendo`)).toBeVisible();

  const sigue = page.getByRole('region', { name: 'Sigue viendo' });
  await sigue.getByRole('button', { name: `Sumar un episodio a ${FARO.titulo}` }).click();
  await expect(sigue.getByText('Episodio 1 de 12')).toBeVisible();
});
