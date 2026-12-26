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

## Cuenta demo

`.github/workflows/demo.yml` la crea la primera vez y la reinicia cada día (04:17 UTC). Para prepararlo, con la última versión ya en marcha en Render:

**1. Crea en TiDB un usuario solo para esto** (SQL Editor). Cambia `xxxx` por el prefijo de tu usuario `xxxx.root`, y pon una contraseña larga y nueva:

```sql
CREATE USER 'xxxx.demo_reinicio'@'%' IDENTIFIED BY 'una_contraseña_larga_y_nueva';
GRANT SELECT, INSERT, UPDATE ON animefav.Usuario TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON animefav.Anime TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT, INSERT, DELETE ON animefav.Lista TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT, INSERT, DELETE ON animefav.Lista_Anime TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT, INSERT, DELETE ON animefav.Puntuacion TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT, INSERT, DELETE ON animefav.Favorito TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT ON animefav.Resenia TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT ON animefav.Foro_Hilo TO 'xxxx.demo_reinicio'@'%';
GRANT SELECT ON animefav.Recomendacion TO 'xxxx.demo_reinicio'@'%';
```

**2. Guarda los secretos en GitHub**, en Settings > Secrets and variables > Actions > New repository secret:

| Secreto | Valor |
|---|---|
| `DEMO_DB_HOST` | El mismo `DB_HOST` que en Render |
| `DEMO_DB_USER` | `xxxx.demo_reinicio` |
| `DEMO_DB_PASS` | La contraseña del paso 1 |

**3. Lánzalo a mano la primera vez**, en Actions > Reiniciar la cuenta demo > Run workflow. Sirve también para limpiarla en cualquier momento.

Aunque limitado, ese usuario puede leer la tabla `Usuario`, con los emails y los hashes de las contraseñas: trata su contraseña como la de la base de datos. GitHub desactiva los workflows programados de un repositorio público tras 60 días sin actividad; se reactivan desde la pestaña Actions.

En local: `docker compose exec backend node src/scripts/reiniciarDemo.js`.

## Límites del plan gratuito

- Render apaga el backend tras 15 minutos sin visitas; la siguiente tarda alrededor de un minuto.
- Redis no guarda nada en disco: al reiniciarse se pierden los contadores de los límites de peticiones, no los datos de los usuarios.
- TiDB no aplica por defecto la restricción `CHECK` de las puntuaciones (1-10); la valida la API.
