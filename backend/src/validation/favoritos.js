const { z } = require('zod');
const { anilistId, esImagenAnilist } = require('./animes');

const tipoFavorito = z.object({ tipo: z.enum(['anime', 'personaje'], { error: 'El favorito debe ser un anime o un personaje' }) });

const favorito = z.object({
  anilistId,
  nombre: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(1, 'El nombre es obligatorio')
    .max(255, 'El nombre no puede superar los 255 caracteres'),
  imagen: z
    .string({ error: 'La URL de la imagen no es válida' })
    .max(500, 'La URL de la imagen no es válida')
    .refine(esImagenAnilist, 'La imagen debe ser de AniList')
    .nullable(),
});

module.exports = { tipoFavorito, favorito };
