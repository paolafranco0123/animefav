# Despliegue de AnimeFav

| Pieza | Servicio | Plan |
|---|---|---|
| Web (Next.js) | Vercel | Hobby (gratis) |
| API (Express) y Redis | Render | Free |
| Base de datos (compatible con MySQL) | TiDB Cloud Starter | Gratis hasta 5 GiB |
| Correo de verificación | Brevo | Gratis, 300 correos al día |
| Avatares | Cloudinary | El que ya se usa en local |

`render.yaml` describe el backend y Redis. Ningún secreto va en el repositorio: se escriben en la web de cada servicio.

## Variables

**Render** pide estas al crear el Blueprint; el resto ya está en `render.yaml`:

| Variable | Valor |
|---|---|
| `DB_HOST`, `DB_USER`, `DB_PASS` | Los que muestra TiDB Cloud en «Connect» (el usuario incluye el prefijo: `xxxx.root`) |
| `FRONTEND_URL` | Dirección de la web en Vercel, p. ej. `https://animefav.vercel.app` |
| `BREVO_API_KEY`, `EMAIL_FROM` | Clave de la API de Brevo y remitente verificado |
| `CLOUDINARY_*` | Los mismos que en `backend/.env.development` |

**Vercel** necesita una: `NEXT_PUBLIC_API_URL`, la dirección de Render terminada en `/api`. Queda fijada al compilar: si cambia, hay que volver a desplegar.

## Cómo funciona

- **Migraciones:** `backend/produccion.js` aplica las pendientes antes de abrir el servidor. Si fallan, no arranca. La base de datos se crea sola la primera vez.
- **AniList:** lo consulta el navegador de cada visitante, porque AniList bloquea los servidores de Render. El backend no lo llama nunca.
- **CORS:** solo se admite `FRONTEND_URL`. Las direcciones de vista previa de Vercel no pueden usar la API.
- **Despliegues:** Render publica cada push a `main` que cambie el backend, si pasan los tests de GitHub Actions.
- **Proxies:** `TRUST_PROXY` debe coincidir con los proxies que hay delante. El registro de Render lo indica tras la primera visita: `✅ Proxies detectados: 3` o `⚠️` con el número correcto.

## Límites del plan gratuito

- Render apaga el backend tras 15 minutos sin visitas; la siguiente tarda alrededor de un minuto.
- Redis no guarda nada en disco: al reiniciarse se pierden los contadores de los límites de peticiones, no los datos de los usuarios.
- TiDB no aplica por defecto la restricción `CHECK` de las puntuaciones (1-10); la valida la API.
