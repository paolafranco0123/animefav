const { z } = require('zod');

// Los caracteres invisibles no cuentan: un mensaje solo con ellos se vería vacío.
const INVISIBLES = /[\s\p{C}\u115F\u1160\u2800\u3164\uFFA0]/gu;
const textoEntre = (min, max, nombre) =>
  z
    .string({ error: `${nombre} es obligatorio` })
    .trim()
    .max(max, `${nombre} no puede superar los ${max} caracteres`)
    .refine((valor) => valor.replace(INVISIBLES, '').length >= min, `${nombre} debe tener al menos ${min} caracteres`);

const titulo = textoEntre(5, 120, 'El título').transform((valor) => valor.replace(/\s+/g, ' '));
const texto = textoEntre(2, 3000, 'El mensaje');

const crearHilo = z.object({ titulo, texto });
const mensaje = z.object({ texto });
// El título solo se cambia al editar el mensaje que abre el hilo.
const editarMensaje = z.object({ texto, titulo: titulo.optional() });

const reporte = z.object({ motivo: textoEntre(5, 300, 'El motivo') });
const siONo = (campo) => z.object({ [campo]: z.boolean({ error: `El valor de «${campo}» debe ser true o false` }) });

const errorPagina = 'La página no es válida';
const pagina = z.object({ pagina: z.coerce.number({ error: errorPagina }).int(errorPagina).min(1, errorPagina).max(100000, errorPagina).default(1) });

module.exports = { crearHilo, mensaje, editarMensaje, reporte, siONo, pagina };
