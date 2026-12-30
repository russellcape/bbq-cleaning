import nodemailer from 'nodemailer';

export type Message = { to: string; subject: string; text: string; replyTo: string | null };
export type Send = (message: Message) => Promise<void>;

type Settings = { SMTP_URL?: string | undefined; MAIL_FROM?: string | undefined };

// Returns null when email is not set up, so the rest of the site still works.
export function createSend({ SMTP_URL, MAIL_FROM }: Settings): Send | null {
  if (!SMTP_URL || !MAIL_FROM) return null;
  const isLocal = ['127.0.0.1', 'localhost'].includes(new URL(SMTP_URL).hostname);
  const transport = nodemailer.createTransport({
    url: SMTP_URL,
    requireTLS: !isLocal, // never send customer details unencrypted
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });

  return async ({ to, subject, text, replyTo }) => {
    await transport.sendMail({
      from: MAIL_FROM,
      to,
      subject,
      text,
      ...(replyTo && { replyTo }),
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  };
}
