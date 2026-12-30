import { business } from '../../../shared/business.ts';
import { dayFormatter, LOCALES, type Language } from '../../../shared/language.ts';
import { SERVICES, type Service } from '../../../shared/services.ts';
import type { requests } from '../db/schema.ts';
import { TIME_ZONE } from '../schedule/rules.ts';
import { emailText } from './text.ts';
import type { Message } from './transport.ts';

export type MailSettings = { ownerEmail: string; siteUrl: string };

type Details = Pick<
  typeof requests.$inferSelect,
  'name' | 'email' | 'phone' | 'address' | 'message' | 'language' | 'service' | 'bbqSize' | 'condition'
>;

export type NewRequest = {
  details: Details;
  photoCount: number;
  booking: { startsAt: string; minutes: number } | null;
};

const formatDay = dayFormatter({
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: TIME_ZONE,
});
const formatTime = (date: Date, language: Language) =>
  new Intl.DateTimeFormat(LOCALES[language], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(date);

export function formatAppointment(startsAt: Date, minutes: number, language: Language = 'en') {
  const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
  const to = language === 'fr' ? 'à' : 'to';
  const text = `${formatDay(startsAt, language)}, ${formatTime(startsAt, language)} ${to} ${formatTime(endsAt, language)}`;
  // Plain spaces only: some email programs show the special ones as boxes.
  return text.replace(/\s/g, ' ');
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ');

// Lines separated by blank lines, leaving out the parts that do not apply.
const paragraphs = (...parts: (string | false | null)[]) => parts.filter(Boolean).join('\n\n');

const choices = ({ details, photoCount }: NewRequest, language: Language) => {
  const text = emailText[language];
  return [
    text.service(SERVICES[language][details.service]),
    ...(details.service === 'bbq'
      ? [
          text.size(details.bbqSize ? text.sizes[details.bbqSize] : text.notGiven),
          text.condition(details.condition ? text.conditions[details.condition] : text.notGiven),
        ]
      : []),
    text.photos(photoCount),
  ];
};

// The owner reads English, whatever language the customer uses.
export function ownerAlert(request: NewRequest, { ownerEmail, siteUrl }: MailSettings): Message {
  const { details, booking } = request;
  const time = booking && formatAppointment(new Date(booking.startsAt), booking.minutes);
  return {
    to: ownerEmail,
    replyTo: details.email,
    subject: `${booking ? 'New booking' : 'New request'} from ${oneLine(details.name)}`,
    text: paragraphs(
      time ? `${time}\nThis time is held until you confirm or decline it.` : 'No appointment time.',
      [
        `Name: ${details.name}`,
        `Phone: ${details.phone}`,
        `Email: ${details.email}`,
        `Address: ${details.address ?? 'Not given'}`,
        `Language: ${details.language === 'fr' ? 'French' : 'English'}`,
        ...choices(request, 'en'),
      ].join('\n'),
      details.message && `Message:\n${details.message}`,
      `See it on your admin page:\n${siteUrl}/admin`,
      'Replying to this email writes to the customer.',
    ),
  };
}

// Anyone can type any email address into the form. So this never repeats free
// text such as the name or message, or it could be used to send spam to others.
export function customerReceipt(request: NewRequest, { ownerEmail }: MailSettings): Message {
  const { details, booking } = request;
  const { language } = details;
  const text = emailText[language];
  const { name } = business[language];
  const receipt = booking ? text.bookingReceipt : text.requestReceipt;
  return {
    to: details.email,
    replyTo: ownerEmail,
    subject: receipt.subject,
    text: paragraphs(
      text.hello,
      receipt.thanks(name),
      booking &&
        `${text.holding}\n${formatAppointment(new Date(booking.startsAt), booking.minutes, language)}`,
      receipt.next,
      choices(request, language).join('\n'),
      text.toChange(business.phone),
      name,
    ),
  };
}

export type DecidedBooking = {
  email: string;
  address: string | null;
  service: Service;
  language: Language;
  startsAt: Date;
  endsAt: Date;
};

type Change = keyof (typeof emailText)['en']['decisions'];

// Tells the customer what the owner decided. The note is the owner's own text.
export function decisionEmail(
  change: Change,
  { email, address, service, language, startsAt, endsAt }: DecidedBooking,
  note: string | null,
  { ownerEmail, siteUrl }: MailSettings,
): Message {
  const text = emailText[language];
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  const time = `${SERVICES[language][service]}\n${formatAppointment(startsAt, minutes, language)}`;
  const { subject, intro } = text.decisions[change];

  // Customers who lost their time can pick another. The others learn where we go.
  const rest =
    change === 'declined' || change === 'cancelled'
      ? [
          note,
          `${text.pickAnother}\n${siteUrl}/${language === 'fr' ? '?lang=fr' : ''}#request`,
          text.questions(business.phone),
        ]
      : [address && `${text.address}\n${address}`, text.toChangeOrCancel(business.phone)];

  return {
    to: email,
    replyTo: ownerEmail,
    subject,
    text: paragraphs(text.hello, `${intro}\n${time}`, ...rest, business[language].name),
  };
}
