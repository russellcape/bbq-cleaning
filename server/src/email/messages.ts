import { business } from '../../../shared/business.ts';
import { dayFormatter, formatArrival, type Language } from '../../../shared/language.ts';
import { formatHours, SERVICES, type Service } from '../../../shared/services.ts';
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
  booking: { startsAt: string; windowMinutes: number; minutes: number } | null;
};

const formatDay = dayFormatter({
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: TIME_ZONE,
});
export function formatAppointment(startsAt: Date, endsAt: Date, language: Language = 'en') {
  const text = `${formatDay(startsAt, language)}, ${formatArrival(startsAt, endsAt, TIME_ZONE, language)}`;
  // Plain spaces only: some email programs show the special ones as boxes.
  return text.replace(/\s/g, ' ');
}

const windowOf = (booking: NonNullable<NewRequest['booking']>, language: Language) => {
  const startsAt = new Date(booking.startsAt);
  const endsAt = new Date(startsAt.getTime() + booking.windowMinutes * 60_000);
  return formatAppointment(startsAt, endsAt, language);
};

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
  const time = booking && windowOf(booking, 'en');
  return {
    to: ownerEmail,
    replyTo: details.email,
    subject: `${booking ? 'New booking' : 'New request'} from ${oneLine(details.name)}`,
    text: paragraphs(
      time ? `${time}\nEstimated length: ${formatHours(booking.minutes)}\nThis time is held until you confirm or decline it.` : 'No appointment time.',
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
        `${text.holding}\n${windowOf(booking, language)}`,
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
  minutes: number;
};

type Change = keyof (typeof emailText)['en']['decisions'];

// Tells the customer what the owner decided. The note is the owner's own text.
export function decisionEmail(
  change: Change,
  { email, address, service, language, startsAt, endsAt, minutes }: DecidedBooking,
  note: string | null,
  { ownerEmail, siteUrl }: MailSettings,
): Message {
  const text = emailText[language];
  const time = `${SERVICES[language][service]}\n${formatAppointment(startsAt, endsAt, language)}`;
  const length = change === 'length' && `\n${text.length(formatHours(minutes, language))}`;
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
    text: paragraphs(text.hello, `${intro}\n${time}${length || ''}`, ...rest, business[language].name),
  };
}
