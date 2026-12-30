import { business } from '../../../shared/business.ts';
import { SERVICES, type Service } from '../../../shared/services.ts';
import type { requests } from '../db/schema.ts';
import { TIME_ZONE } from '../schedule/rules.ts';
import type { Message } from './transport.ts';

export type MailSettings = { ownerEmail: string; siteUrl: string };

type Details = Pick<
  typeof requests.$inferSelect,
  'name' | 'email' | 'phone' | 'address' | 'message' | 'service' | 'bbqSize' | 'condition'
>;

export type NewRequest = {
  details: Details;
  photoCount: number;
  booking: { startsAt: string; minutes: number } | null;
};

const SIZES = { small: 'Small', medium: 'Medium', large: 'Large' };
const CONDITIONS = { normal: 'Normal use', very_dirty: 'Very dirty' };

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-CA', { ...options, timeZone: TIME_ZONE });
  // Plain spaces only: some email programs show the special ones as boxes.
  return (date: Date) => formatter.format(date).replace(/\s/g, ' ');
};
const formatDay = format({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const formatTime = format({ hour: 'numeric', minute: '2-digit' });

export function formatAppointment(startsAt: Date, minutes: number) {
  const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
  return `${formatDay(startsAt)}, ${formatTime(startsAt)} to ${formatTime(endsAt)}`;
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ');

// Lines separated by blank lines, leaving out the parts that do not apply.
const paragraphs = (...parts: (string | false | null)[]) => parts.filter(Boolean).join('\n\n');

const choices = ({ details, photoCount }: NewRequest) => [
  `Service: ${SERVICES[details.service]}`,
  ...(details.service === 'bbq'
    ? [
        `BBQ size: ${details.bbqSize ? SIZES[details.bbqSize] : 'Not given'}`,
        `Condition: ${details.condition ? CONDITIONS[details.condition] : 'Not given'}`,
      ]
    : []),
  `Photos: ${photoCount}`,
];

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
        ...choices(request),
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
  return {
    to: details.email,
    replyTo: ownerEmail,
    subject: `We received your ${booking ? 'booking request' : 'request'}`,
    text: paragraphs(
      'Hello,',
      `Thank you for contacting ${business.name}. We received your ${booking ? 'booking request' : 'request'}.`,
      booking &&
        `We are holding this time for you:\n${formatAppointment(new Date(booking.startsAt), booking.minutes)}`,
      booking
        ? 'This appointment is not confirmed yet. We will review your request and get back to you.'
        : 'We will review it and get back to you.',
      choices(request).join('\n'),
      `Need to change something? Reply to this email or call ${business.phone}.`,
      business.name,
    ),
  };
}

export type DecidedBooking = {
  email: string;
  address: string | null;
  service: Service;
  startsAt: Date;
  endsAt: Date;
};

type Change = 'confirmed' | 'declined' | 'cancelled' | 'length';

// Tells the customer what the owner decided. The note is the owner's own text.
export function decisionEmail(
  change: Change,
  { email, address, service, startsAt, endsAt }: DecidedBooking,
  note: string | null,
  { ownerEmail, siteUrl }: MailSettings,
): Message {
  const time = `${SERVICES[service]}\n${formatAppointment(startsAt, (endsAt.getTime() - startsAt.getTime()) / 60_000)}`;
  const pickAnother = `You are welcome to pick another time:\n${siteUrl}/#request`;
  const contact = `Any questions? Reply to this email or call ${business.phone}.`;
  const changeOrCancel = `Need to change or cancel? Reply to this email or call ${business.phone}.`;
  const where = address && `Address:\n${address}`;

  const { subject, parts } = {
    confirmed: {
      subject: 'Your appointment is confirmed',
      parts: [`Your appointment is confirmed:\n${time}`, where, changeOrCancel],
    },
    declined: {
      subject: 'We cannot make the time you asked for',
      parts: [
        `Thank you for your booking request. Unfortunately, we cannot come at this time:\n${time}`,
        note,
        pickAnother,
        contact,
      ],
    },
    cancelled: {
      subject: 'Your appointment is cancelled',
      parts: [`We are sorry, but we had to cancel your appointment:\n${time}`, note, pickAnother, contact],
    },
    length: {
      subject: 'Your appointment has a new finish time',
      parts: [
        `Your appointment still starts at the same time, but its length has changed:\n${time}`,
        where,
        changeOrCancel,
      ],
    },
  }[change];

  return {
    to: email,
    replyTo: ownerEmail,
    subject,
    text: paragraphs('Hello,', ...parts, business.name),
  };
}
