import type { RequestHandler, Response } from 'express';
import { LANGUAGES, type Language } from '../../../shared/language.ts';

// Messages shown to customers when something is wrong with their request.
const en = {
  enter: {
    name: 'Enter your name.',
    email: 'Enter your email address.',
    phone: 'Enter your phone number.',
    address: 'Enter your address.',
    message: 'Enter your message.',
    note: 'Enter your note.',
  },
  labels: {
    name: 'name',
    email: 'email address',
    phone: 'phone number',
    address: 'address',
    message: 'message',
    note: 'note',
  },
  tooLong(field: Field, max: number): string {
    return `Keep your ${this.labels[field]} under ${max} characters.`;
  },
  invalid: 'Enter valid text.',
  invalidEmail: 'Enter a valid email address, like name@example.com.',
  invalidPhone: 'Enter a 10-digit phone number, like 514-555-1234.',
  chooseService: 'Choose a service.',
  chooseSize: 'Choose your BBQ size.',
  chooseCondition: 'Choose the condition of your BBQ.',
  pickTime: 'Pick a time from the calendar.',
  timeTaken: 'Sorry, that time is no longer open. Please pick another.',
  photoTooLarge: (mb: number) => `Each photo must be ${mb} MB or smaller.`,
  tooManyPhotos: (count: number) => `You can add up to ${count} photos.`,
  unreadablePhoto: (name: string) =>
    `We could not open “${name}”. Use a JPEG, PNG or WebP photo.`,
  tooManyRequests: (phone: string) =>
    `You have sent several requests already. Please call us at ${phone}.`,
  refused: (phone: string) => `We could not accept this request. Please call us at ${phone}.`,
  tooLarge: 'Your request is too large.',
  unreadable: 'We could not read your request.',
  failed: 'Something went wrong on our side. Please try again.',
};

export type Field = 'name' | 'email' | 'phone' | 'address' | 'message' | 'note';
export type RequestText = typeof en;

// '\u00a0' is a space that never breaks the line.
const fr: RequestText = {
  enter: {
    name: 'Entrez votre nom.',
    email: 'Entrez votre adresse courriel.',
    phone: 'Entrez votre numéro de téléphone.',
    address: 'Entrez votre adresse.',
    message: 'Entrez votre message.',
    note: 'Entrez votre note.',
  },
  labels: {
    name: 'nom',
    email: 'adresse courriel',
    phone: 'numéro de téléphone',
    address: 'adresse',
    message: 'message',
    note: 'note',
  },
  tooLong(field, max) {
    return `Votre ${this.labels[field]} ne doit pas dépasser ${max} caractères.`;
  },
  invalid: 'Entrez un texte valide.',
  invalidEmail: 'Entrez une adresse courriel valide, comme nom@example.com.',
  invalidPhone: 'Entrez un numéro de téléphone à 10 chiffres, comme 514-555-1234.',
  chooseService: 'Choisissez un service.',
  chooseSize: 'Choisissez la taille de votre BBQ.',
  chooseCondition: 'Choisissez l’état de votre BBQ.',
  pickTime: 'Choisissez une heure dans le calendrier.',
  timeTaken: 'Désolé, cette heure n’est plus libre. Veuillez en choisir une autre.',
  photoTooLarge: (mb) => `Chaque photo doit faire ${mb}\u00a0Mo ou moins.`,
  tooManyPhotos: (count) => `Vous pouvez ajouter jusqu’à ${count} photos.`,
  unreadablePhoto: (name) =>
    `Nous n’avons pas pu ouvrir «\u00a0${name}\u00a0». Utilisez une photo JPEG, PNG ou WebP.`,
  tooManyRequests: (phone) =>
    `Vous avez déjà envoyé plusieurs demandes. Veuillez nous appeler au ${phone}.`,
  refused: (phone) =>
    `Nous n’avons pas pu accepter cette demande. Veuillez nous appeler au ${phone}.`,
  tooLarge: 'Votre demande est trop volumineuse.',
  unreadable: 'Nous n’avons pas pu lire votre demande.',
  failed: 'Un problème est survenu de notre côté. Veuillez réessayer.',
};

export const requestText: Record<Language, RequestText> = { en, fr };

// The site sends the language the customer chose in the Accept-Language header,
// so it is known even when the rest of the request cannot be read.
export const readLanguage: RequestHandler = (req, res, next) => {
  res.locals.language = req.acceptsLanguages(...LANGUAGES) || 'en';
  next();
};

// English on routes that do not read it, such as the admin ones.
export const languageOf = (res: Response) =>
  (res.locals.language as Language | undefined) ?? 'en';
