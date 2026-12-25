const db = require('../config/database');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

// Se compara con este hash cuando la cuenta no existe, para tardar lo mismo.
const HASH_FICTICIO = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

// Validez del enlace de verificación; el correo también lo indica.
const HORAS_VERIFICACION = 24;

class User {

  static async create(userData) {
  const { nombre, username, email, password, fecha_nacimiento } = userData;
  const hashedPassword = await bcrypt.hash(password, 10);
  const token = crypto.randomBytes(32).toString('hex');
  
  const query = `INSERT INTO Usuario (nombre, username, email, password, fecha_nacimiento, token_verificacion) VALUES (?, ?, ?, ?, ?, ?)`;
  const [result] = await db.execute(query, [nombre, username, email, hashedPassword, fecha_nacimiento || null, token]);
  const userId = result.insertId;
  const Lista = require('./Lista');
  await Lista.createDefaultLists(userId);
  return { userId, token };
}

static async verifyEmail(token) {
  const [result] = await db.execute(
    `UPDATE Usuario SET email_verificado = TRUE, token_verificacion = NULL WHERE token_verificacion = ?
     AND fecha_registro > NOW() - INTERVAL ${HORAS_VERIFICACION} HOUR`,
    [token]
  );
  return result.affectedRows;
}

// Libera el email y el nombre de usuario de los registros sin verificar cuyo enlace ya ha caducado.
static async deleteExpiredUnverified(email, username) {
  await db.execute(
    `DELETE FROM Usuario WHERE (email = ? OR username = ?) AND email_verificado = FALSE AND token_verificacion IS NOT NULL
     AND fecha_registro <= NOW() - INTERVAL ${HORAS_VERIFICACION} HOUR`,
    [email, username]
  );
}

  static async findByEmail(email) {
    const query = 'SELECT * FROM Usuario WHERE email = ?';
    const [rows] = await db.execute(query, [email]);
    return rows[0];
  }

static async existeUsername(username) {
  const [rows] = await db.execute('SELECT id_usuario FROM Usuario WHERE username = ?', [username]);
  return rows.length > 0;
}

static async findById(id) {
  const query = `
    SELECT id_usuario, nombre, username, email, fecha_registro, fecha_nacimiento, avatar, rol, bloqueado_foro
    FROM Usuario WHERE id_usuario = ?
  `;
  const [rows] = await db.execute(query, [id]);
  return rows[0];
}

  // Cambia solo los campos recibidos.
  static async updatePerfil(id, { nombre = null, username = null }) {
    const query = `
      UPDATE Usuario SET nombre = COALESCE(?, nombre), username = COALESCE(?, username)
      WHERE id_usuario = ?
    `;
    const [result] = await db.execute(query, [nombre, username, id]);
    return result.affectedRows;
  }

  static async delete(id) {
    const query = 'DELETE FROM Usuario WHERE id_usuario = ?';
    const [result] = await db.execute(query, [id]);
    return result.affectedRows;
  }

  static async comparePassword(plainPassword, hashedPassword) {
    return await bcrypt.compare(plainPassword, hashedPassword || HASH_FICTICIO);
  }

  static async updateAvatar(id, avatarUrl) {
  const query = 'UPDATE Usuario SET avatar = ? WHERE id_usuario = ?';
  const [result] = await db.execute(query, [avatarUrl, id]);
  return result.affectedRows;
}
}

module.exports = User;