// Comprueba la petición con esquemas de zod antes de llegar al controlador.
// Los datos validados (y ya limpios) sustituyen a los originales.
const validar = (esquemas) => (req, res, next) => {
  for (const [parte, esquema] of Object.entries(esquemas)) {
    const resultado = esquema.safeParse(req[parte] ?? {});
    if (!resultado.success) {
      return res.status(400).json({ error: resultado.error.issues[0].message });
    }
    req[parte] = resultado.data;
  }
  next();
};

module.exports = validar;
