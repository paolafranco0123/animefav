const { z } = require('zod');

const mensajePuntuacion = 'La puntuación debe ser un número entero entre 1 y 10';
const puntuacion = z.object({
  valor: z.int({ error: mensajePuntuacion }).min(1, mensajePuntuacion).max(10, mensajePuntuacion),
});

const mensajeProgreso = 'El número de episodios vistos no es válido';
const progreso = z.object({
  episodios_vistos: z.int({ error: mensajeProgreso }).min(0, mensajeProgreso).max(100000, mensajeProgreso),
});

module.exports = { puntuacion, progreso };
