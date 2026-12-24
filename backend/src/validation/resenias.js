const { z } = require('zod');

const resenia = z.object({
  texto: z
    .string({ error: 'El texto de la reseña es obligatorio' })
    .trim()
    .min(10, 'La reseña debe tener al menos 10 caracteres')
    .max(5000, 'La reseña no puede superar los 5000 caracteres'),
});

module.exports = { resenia };
