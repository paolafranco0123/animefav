const { z } = require('zod');

const nombre = z
  .string({ error: 'El nombre es obligatorio' })
  .trim()
  .min(2, 'El nombre debe tener al menos 2 caracteres')
  .max(50, 'El nombre no puede superar los 50 caracteres');

// Va en la dirección del perfil (/u/<username>): se guarda siempre en minúsculas.
const username = z
  .string({ error: 'El nombre de usuario es obligatorio' })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'El nombre de usuario debe tener entre 3 y 20 caracteres: letras sin tilde, números o guiones bajos');

// bcrypt ignora todo lo que pase de 72 bytes.
const passwordNueva = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .refine((valor) => Buffer.byteLength(valor) <= 72, 'La contraseña es demasiado larga');

const fechaNacimiento = z
  .union([z.literal('').transform(() => null), z.null(), z.iso.date()], {
    error: 'La fecha de nacimiento no es válida',
  })
  .refine((valor) => valor === null || valor <= new Date().toISOString().slice(0, 10), 'La fecha de nacimiento no es válida')
  .optional();

const registro = z.object({
  nombre,
  username,
  email: z
    .string({ error: 'El email es obligatorio' })
    .trim()
    .max(255, 'El email es demasiado largo')
    .pipe(z.email('El email no es válido')),
  password: passwordNueva,
  fecha_nacimiento: fechaNacimiento,
});

// En el login no se aplican las reglas de contraseña nueva: hay cuentas anteriores a ellas.
const credencial = z.string({ error: 'Email y contraseña son obligatorios' }).min(1, 'Email y contraseña son obligatorios');
const login = z.object({ email: credencial.trim(), password: credencial });

const perfil = z
  .object({ nombre, username })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, 'No hay ningún campo que actualizar');

// Personajes de AniList (o de MyAnimeList, en avatares antiguos) o fotos subidas a nuestra cuenta de Cloudinary.
// Admitir cualquier URL permitiría usar imágenes de rastreo como avatar.
const ORIGENES_PERSONAJES = ['https://s4.anilist.co', 'https://cdn.myanimelist.net'];
const esAvatarPermitido = (valor) => {
  if (!URL.canParse(valor)) return false;
  const { origin, username, pathname } = new URL(valor);
  if (username) return false;
  if (ORIGENES_PERSONAJES.includes(origin)) return true;
  return origin === 'https://res.cloudinary.com' && pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/`);
};

const avatar = z.object({
  avatar: z
    .string({ error: 'URL de avatar requerida' })
    .max(500, 'La URL del avatar es demasiado larga')
    .refine(esAvatarPermitido, 'La URL del avatar no está permitida'),
});

const busquedaUsuarios = z.object({
  query: z
    .string({ error: 'Escribe el nombre de usuario que buscas' })
    .trim()
    .toLowerCase()
    .min(2, 'Escribe al menos 2 caracteres')
    .max(20, 'La búsqueda es demasiado larga'),
});

module.exports = { registro, login, perfil, avatar, busquedaUsuarios };
