// Sends one email to the owner, to check the settings in .env.
import { createSend } from './transport.ts';

const send = createSend(process.env);
const to = process.env.OWNER_EMAIL;
if (!send || !to) {
  console.error('Set SMTP_URL, MAIL_FROM and OWNER_EMAIL in .env first. See .env.example.');
  process.exit(1);
}
try {
  await send({
    to,
    subject: 'Test email from your website',
    text: 'Email is working. Notifications about requests and bookings will arrive here.',
    replyTo: null,
  });
  console.log(`Test email sent to ${to}.`);
} catch (err) {
  console.error('The test email could not be sent:', err instanceof Error ? err.message : err);
  process.exit(1);
}
