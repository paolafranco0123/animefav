const nodemailer = require('nodemailer');
const { Resend } = require('resend');

const isProduction = process.env.NODE_ENV === 'production';

// Desarrollo: Mailtrap (sandbox — los emails no salen de ahí)
const devTransporter = !isProduction
  ? nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: process.env.MAIL_PORT,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    })
  : null;

// Producción: Brevo (permite enviar sin tener un dominio propio) o Resend
const usaBrevo = isProduction && Boolean(process.env.BREVO_API_KEY);
const resend = isProduction && !usaBrevo ? new Resend(process.env.RESEND_API_KEY) : null;

// Por HTTPS y no por SMTP: los planes gratuitos de alojamiento suelen bloquear los puertos de correo.
const enviarConBrevo = async ({ to, subject, html }) => {
  const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'AnimeFav', email: process.env.EMAIL_FROM },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!respuesta.ok) throw new Error(`Brevo: ${respuesta.status} ${await respuesta.text()}`);
};

// El nombre lo escribe el usuario: sin escapar, permitiría meter enlaces falsos en el correo.
const escapeHtml = (texto) =>
  String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildVerificationHtml = (nombre, verificationUrl) => `
  <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; background: #0a0a0f; color: #ffffff; padding: 40px; border-radius: 16px;">
    <h1 style="color: #f43f5e; margin-bottom: 8px;">AnimeFav</h1>
    <p style="color: #9ca3af; margin-bottom: 32px;">Tu plataforma de anime</p>
    <h2 style="color: #ffffff;">Hola ${escapeHtml(nombre)} 👋</h2>
    <p style="color: #d1d5db;">Gracias por registrarte. Haz clic para verificar tu cuenta:</p>
    <a href="${verificationUrl}" 
       style="display: inline-block; background: #f43f5e; color: white; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold; margin: 24px 0;">
      Verificar mi cuenta
    </a>
    <p style="color: #6b7280; font-size: 12px; margin-top: 32px;">
      El enlace expira en 24 horas.
    </p>
  </div>
`;

const sendVerificationEmail = async (email, nombre, token) => {
  const verificationUrl = `${process.env.FRONTEND_URL}/verify?token=${token}`;
  const html = buildVerificationHtml(nombre, verificationUrl);

  if (usaBrevo) {
    await enviarConBrevo({ to: email, subject: 'Verifica tu cuenta en AnimeFav', html });
  } else if (isProduction) {
    // Resend no lanza excepciones: devuelve el fallo en "error".
    const { error } = await resend.emails.send({
      from: 'AnimeFav <noreply@animefav.com>',
      to: email,
      subject: 'Verifica tu cuenta en AnimeFav',
      html,
    });
    if (error) throw new Error(`Resend: ${error.message}`);
  } else {
    await devTransporter.sendMail({
      from: '"AnimeFav" <noreply@animefav.com>',
      to: email,
      subject: 'Verifica tu cuenta en AnimeFav',
      html,
    });
  }
};

module.exports = { sendVerificationEmail };