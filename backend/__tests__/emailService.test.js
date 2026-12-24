// Contenido del correo de verificación. No se envía ningún correo real.
const mockSendMail = jest.fn().mockResolvedValue({});
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: mockSendMail }) }));

const { sendVerificationEmail } = require('../src/services/emailService');

describe('sendVerificationEmail', () => {
  beforeEach(() => mockSendMail.mockClear());

  it('escapa el HTML del nombre del usuario', async () => {
    await sendVerificationEmail('a@animefav.test', `<a href="https://malo.test">Premio</a> & 'x'`, 'abc');

    const { html } = mockSendMail.mock.calls[0][0];
    expect(html).not.toContain('<a href="https://malo.test">');
    expect(html).toContain('&lt;a href=&quot;https://malo.test&quot;&gt;Premio&lt;/a&gt; &amp; &#39;x&#39;');
  });

  it('mantiene los nombres normales y el enlace de verificación', async () => {
    await sendVerificationEmail('a@animefav.test', 'Begoña Muñoz', 'abc');

    const { html } = mockSendMail.mock.calls[0][0];
    expect(html).toContain('Hola Begoña Muñoz');
    expect(html).toContain('/verify?token=abc');
  });
});
