import type { Language } from '../../../shared/language.ts';

const en = {
  hello: 'Hello,',
  notGiven: 'Not given',
  sizes: { small: 'Small', medium: 'Medium', large: 'Large' },
  conditions: { normal: 'Normal use', very_dirty: 'Very dirty' },
  service: (name: string) => `Service: ${name}`,
  size: (size: string) => `BBQ size: ${size}`,
  condition: (condition: string) => `Condition: ${condition}`,
  photos: (count: number) => `Photos: ${count}`,
  bookingReceipt: {
    subject: 'We received your booking request',
    thanks: (business: string) =>
      `Thank you for contacting ${business}. We received your booking request.`,
    next: 'This appointment is not confirmed yet. We will review your request and get back to you.',
  },
  requestReceipt: {
    subject: 'We received your request',
    thanks: (business: string) => `Thank you for contacting ${business}. We received your request.`,
    next: 'We will review it and get back to you.',
  },
  holding: 'We are holding this time for you:',
  address: 'Address:',
  pickAnother: 'You are welcome to pick another time:',
  toChange: (phone: string) => `Need to change something? Reply to this email or call ${phone}.`,
  toChangeOrCancel: (phone: string) =>
    `Need to change or cancel? Reply to this email or call ${phone}.`,
  questions: (phone: string) => `Any questions? Reply to this email or call ${phone}.`,
  // The service and time follow each intro.
  decisions: {
    confirmed: {
      subject: 'Your appointment is confirmed',
      intro: 'Your appointment is confirmed:',
    },
    declined: {
      subject: 'We cannot make the time you asked for',
      intro:
        'Thank you for your booking request. Unfortunately, we cannot come at this time:',
    },
    cancelled: {
      subject: 'Your appointment is cancelled',
      intro: 'We are sorry, but we had to cancel your appointment:',
    },
    length: {
      subject: 'Your appointment has a new finish time',
      intro: 'Your appointment still starts at the same time, but its length has changed:',
    },
  },
};

const fr: typeof en = {
  hello: 'Bonjour,',
  notGiven: 'Non précisé',
  sizes: { small: 'Petit', medium: 'Moyen', large: 'Grand' },
  conditions: { normal: 'Usage normal', very_dirty: 'Très sale' },
  service: (name) => `Service : ${name}`,
  size: (size) => `Taille du BBQ : ${size}`,
  condition: (condition) => `État : ${condition}`,
  photos: (count) => `Photos : ${count}`,
  bookingReceipt: {
    subject: 'Nous avons reçu votre demande de rendez-vous',
    thanks: () =>
      'Merci d’avoir communiqué avec nous. Nous avons reçu votre demande de rendez-vous.',
    next: 'Ce rendez-vous n’est pas encore confirmé. Nous allons examiner votre demande et vous répondre.',
  },
  requestReceipt: {
    subject: 'Nous avons reçu votre demande',
    thanks: () => 'Merci d’avoir communiqué avec nous. Nous avons reçu votre demande.',
    next: 'Nous allons l’examiner et vous répondre.',
  },
  holding: 'Nous vous réservons cette plage horaire :',
  address: 'Adresse :',
  pickAnother: 'Vous pouvez choisir une autre heure :',
  toChange: (phone) =>
    `Besoin de changer quelque chose? Répondez à ce courriel ou appelez au ${phone}.`,
  toChangeOrCancel: (phone) =>
    `Besoin de modifier ou d’annuler? Répondez à ce courriel ou appelez au ${phone}.`,
  questions: (phone) => `Des questions? Répondez à ce courriel ou appelez au ${phone}.`,
  decisions: {
    confirmed: {
      subject: 'Votre rendez-vous est confirmé',
      intro: 'Votre rendez-vous est confirmé :',
    },
    declined: {
      subject: 'Nous ne pouvons pas venir à l’heure demandée',
      intro:
        'Merci pour votre demande de rendez-vous. Malheureusement, nous ne pouvons pas venir à ce moment :',
    },
    cancelled: {
      subject: 'Votre rendez-vous est annulé',
      intro: 'Nous sommes désolés, mais nous avons dû annuler votre rendez-vous :',
    },
    length: {
      subject: 'Votre rendez-vous a une nouvelle heure de fin',
      intro: 'Votre rendez-vous commence toujours à la même heure, mais sa durée a changé :',
    },
  },
};

export const emailText: Record<Language, typeof en> = { en, fr };
