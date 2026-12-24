const ID_MAXIMO = 2147483647; // límite de INT en MySQL

// Para router.param: rechaza identificadores que no sean enteros positivos.
const idValido = (req, res, next, valor) => {
  if (!/^[1-9]\d{0,9}$/.test(valor) || Number(valor) > ID_MAXIMO) {
    return res.status(400).json({ error: 'El identificador no es válido' });
  }
  next();
};

module.exports = idValido;
