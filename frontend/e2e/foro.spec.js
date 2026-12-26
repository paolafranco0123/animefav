import { test, expect } from './apoyo';
import { API, COCINA, FARO, RADIO } from './entorno';

const cabeceras = (usuario) => ({ Authorization: `Bearer ${usuario.token}` });

// Crea un hilo por la API. Devuelve su dirección en la web y su ID.
const prepararHilo = async (request, autora, anime, datos) => {
  const headers = cabeceras(autora);
  const { animeId } = await (await request.post(`${API}/animes/anilist`, { headers, data: { anilistId: anime.id, titulo: anime.titulo, imagen: null } })).json();
  const alta = await request.post(`${API}/foro/animes/${animeId}/hilos`, { headers, data: { titulo: 'Hilo preparado', texto: 'Primer mensaje', ...datos } });
  expect(alta.status()).toBe(201);
  const { id_hilo: id } = await alta.json();
  return { id, url: `/anime/${anime.id}/foro/${id}` };
};

test('crea un hilo, otra persona responde, y cada una edita o elimina solo lo suyo', async ({ entrarComo, page: visita }) => {
  const autora = await entrarComo('Autora');
  const titulo = `¿Os gustó el final? ${autora.username}`;
  await autora.page.goto(`/anime/${COCINA.id}`);
  await autora.page.getByRole('button', { name: 'Nuevo hilo' }).click();
  await autora.page.getByLabel('Título del hilo').fill(titulo);
  await autora.page.getByLabel('Mensaje', { exact: true }).fill('A mí me sorprendió.\nSegunda línea');
  await autora.page.getByRole('button', { name: 'Crear hilo' }).click();
  await expect(autora.page.getByRole('heading', { name: titulo, level: 1 })).toBeVisible();

  // Otra persona lo encuentra en la ficha y responde.
  const lectora = await entrarComo('Lectora');
  await lectora.page.goto(`/anime/${COCINA.id}`);
  await lectora.page.getByRole('link', { name: titulo }).click();
  const deAutora = lectora.page.getByRole('article').filter({ hasText: 'A mí me sorprendió' });
  await expect(deAutora.getByRole('link', { name: `@${autora.username}` })).toHaveAttribute('href', `/u/${autora.username}`);
  await expect(deAutora.getByRole('button', { name: /Editar|Eliminar/ })).toHaveCount(0);
  await lectora.page.getByLabel('Tu respuesta').fill('A mí también');
  await lectora.page.getByRole('button', { name: 'Responder' }).click();
  const respuesta = lectora.page.getByRole('article').filter({ hasText: `@${lectora.username}` });
  await expect(respuesta.getByText('A mí también')).toBeVisible();
  await expect(lectora.page.getByLabel('Tu respuesta')).toHaveValue('');

  await respuesta.getByRole('button', { name: 'Editar' }).click();
  await lectora.page.getByLabel('Editar mensaje').fill('Lo he pensado mejor');
  await lectora.page.getByRole('button', { name: 'Guardar' }).click();
  await expect(respuesta.getByText('Lo he pensado mejor')).toBeVisible();
  await expect(respuesta.getByText('editado')).toBeVisible();

  // Sin sesión se lee todo, pero no se puede escribir.
  await visita.goto(lectora.page.url());
  await expect(visita.getByText('Lo he pensado mejor')).toBeVisible();
  await expect(visita.getByLabel('Tu respuesta')).toHaveCount(0);
  await expect(visita.getByText('Inicia sesión para participar en el foro.')).toBeVisible();

  await respuesta.getByRole('button', { name: 'Eliminar' }).click();
  await respuesta.getByRole('button', { name: 'Sí, eliminar' }).click();
  await expect(lectora.page.getByRole('article').getByText('Mensaje eliminado')).toBeVisible();
  await expect(lectora.page.getByText('Lo he pensado mejor')).toHaveCount(0);
});

test('se reporta un mensaje y un administrador lo oculta, bloquea a su autor y cierra el hilo', async ({ entrarComo, request, page: visita }) => {
  const autora = await entrarComo('Molesta');
  const ofensa = `Texto ofensivo ${autora.username}`;
  const { url } = await prepararHilo(request, autora, COCINA, { titulo: `Hilo de ${autora.username}`, texto: ofensa });

  const vecina = await entrarComo('Vecina');
  await vecina.page.goto(url);
  const mensaje = vecina.page.getByRole('article').filter({ hasText: ofensa });
  await mensaje.getByRole('button', { name: 'Reportar' }).click();
  await mensaje.getByLabel('Motivo del reporte').fill('Insulta a otras personas');
  await mensaje.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(mensaje.getByText('Reportado')).toBeVisible();
  // Una segunda vez, el backend lo rechaza y se explica.
  await vecina.page.reload();
  await mensaje.getByRole('button', { name: 'Reportar' }).click();
  await mensaje.getByLabel('Motivo del reporte').fill('Otra vez lo mismo');
  await mensaje.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(mensaje.getByText('Ya has reportado este mensaje')).toBeVisible();
  await expect(vecina.page.getByRole('button', { name: /Ocultar|Cerrar hilo/ })).toHaveCount(0);

  const { page } = await entrarComo('Jefa', 'admin');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Reportes', exact: true }).click();
  const reporte = page.getByRole('article').filter({ hasText: ofensa });
  await expect(reporte.getByText('«Insulta a otras personas»')).toBeVisible();
  await reporte.getByRole('button', { name: 'Bloquear usuario' }).click();
  await expect(reporte.getByRole('button', { name: 'Desbloquear usuario' })).toBeVisible();
  await reporte.getByRole('button', { name: 'Cerrar hilo' }).click();
  await expect(reporte.getByRole('button', { name: 'Reabrir hilo' })).toBeVisible();
  await reporte.getByRole('button', { name: 'Ocultar mensaje' }).click();
  await expect(reporte).toHaveCount(0);

  await visita.goto(url);
  await expect(visita.getByText('Mensaje ocultado por la moderación')).toBeVisible();
  await expect(visita.getByRole('heading', { name: 'Hilo ocultado por la moderación' })).toBeVisible();
  await expect(visita.getByText('Este hilo está cerrado y no admite más respuestas.')).toBeVisible();
  await expect(visita.getByText(autora.username)).toHaveCount(0);

  // La autora sigue usando el resto de la web.
  await autora.page.goto(`/anime/${COCINA.id}`);
  await expect(autora.page.getByText('un administrador te ha bloqueado')).toBeVisible();
  await autora.page.getByRole('button', { name: 'Puntuar con 7', exact: true }).click();
  await expect(autora.page.getByText('Puntuación guardada')).toBeVisible();

  // Todo se puede deshacer desde el propio hilo.
  await page.goto(url);
  await page.getByRole('button', { name: 'Volver a mostrar' }).click();
  await expect(page.getByRole('article').getByText(ofensa)).toBeVisible();
  await page.getByRole('button', { name: 'Reabrir hilo' }).click();
  await expect(page.getByLabel('Tu respuesta')).toBeVisible();
});

test('el HTML de un mensaje se ve como texto y los enlaces son seguros', async ({ entrarComo, request }) => {
  const autora = await entrarComo('Traviesa');
  const malo = '<script>window.atacada = 1</script><img src=x onerror="window.atacada = 1">';
  const texto = `${malo}\njavascript:alert(1) http://sincifrar.test https://yo:clave@web.test (mira https://web.test/a?b=1&c=2).`;
  const { url } = await prepararHilo(request, autora, FARO, { titulo: malo, texto });
  const { page } = autora;
  await page.goto(url);
  await expect(page.getByRole('heading', { name: malo, level: 1 })).toBeVisible();
  const mensaje = page.getByRole('article');
  await expect(mensaje).toContainText(malo);
  expect(await page.evaluate(() => window.atacada)).toBeUndefined();
  await expect(mensaje.locator('script, img')).toHaveCount(0);

  const enlaces = mensaje.locator('a[target="_blank"]');
  await expect(enlaces).toHaveCount(1);
  await expect(enlaces).toHaveAttribute('href', 'https://web.test/a?b=1&c=2');
  await expect(enlaces).toHaveAttribute('rel', 'noopener noreferrer nofollow');
});

test('si algo falla, avisa y no se pierde lo escrito', async ({ entrarComo, request }) => {
  const autora = await entrarComo('Paciente');
  const { url } = await prepararHilo(request, autora, RADIO);
  const { page } = autora;
  await page.goto(url);
  const cuadro = page.getByLabel('Tu respuesta');
  await cuadro.fill('No quiero perder esto');

  await page.route(`${API}/foro/hilos/*/mensajes`, (ruta) => ruta.abort());
  await page.getByRole('button', { name: 'Responder' }).click();
  await expect(page.getByText('No se ha podido conectar con el servidor')).toBeVisible();
  await expect(cuadro).toHaveValue('No quiero perder esto');
  await page.unroute(`${API}/foro/hilos/*/mensajes`);
  await page.getByRole('button', { name: 'Responder' }).click();
  await expect(page.getByRole('article').getByText('No quiero perder esto')).toBeVisible();

  // En la ficha, un fallo no se confunde con «no hay hilos».
  await page.route(`${API}/animes/anilist/*`, (ruta) => ruta.abort());
  await page.goto(`/anime/${RADIO.id}`);
  const seccion = page.getByRole('region', { name: 'Foro' });
  await expect(seccion.getByText('No se ha podido conectar con el servidor')).toBeVisible();
  await page.unroute(`${API}/animes/anilist/*`);
  await seccion.getByRole('button', { name: 'Reintentar' }).click();
  await expect(seccion.getByRole('link', { name: 'Hilo preparado' }).first()).toBeVisible();

  // Un hilo que no existe, y un servidor que no responde al abrirlo.
  await page.goto(`/anime/${RADIO.id}/foro/2147483647`);
  await expect(page.getByText('Este hilo no existe')).toBeVisible();
  await page.route(`${API}/foro/hilos/*`, (ruta) => ruta.fulfill({ status: 500, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'Error al obtener el hilo' } }));
  await page.goto(url);
  await expect(page.getByText('Error al obtener el hilo')).toBeVisible();
  await page.unroute(`${API}/foro/hilos/*`);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: 'Hilo preparado' })).toBeVisible();
});

test('una cuenta recién creada recibe una explicación, y la de demostración no ve el formulario', async ({ entrarComo, request }) => {
  const autora = await entrarComo('Veterana');
  const { url } = await prepararHilo(request, autora, RADIO);
  const nueva = await entrarComo('Novata', 'user', { minutosDesdeRegistro: 1 });
  await nueva.page.goto(url);
  await nueva.page.getByLabel('Tu respuesta').fill('¡Hola!');
  await nueva.page.getByRole('button', { name: 'Responder' }).click();
  await expect(nueva.page.getByText('Tu cuenta es muy reciente')).toBeVisible();

  const demo = await entrarComo('Muestra', 'demo');
  await demo.page.goto(url);
  await expect(demo.page.getByText('Estás en modo demo: puedes leer el foro, pero no participar.')).toBeVisible();
  await expect(demo.page.getByLabel('Tu respuesta')).toHaveCount(0);
});
