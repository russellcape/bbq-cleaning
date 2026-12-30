import { z } from 'zod';
import { bbqCondition, bbqSize } from '../db/schema.ts';

// The database cannot store the invisible null character.
const withoutNulls = (value: string) => value.replaceAll('\0', '');

const required = (label: string, max: number) =>
  z
    .string({ error: `Enter your ${label}.` })
    .overwrite(withoutNulls)
    .trim()
    .min(1, `Enter your ${label}.`)
    .max(max, `Keep your ${label} under ${max} characters.`);

// Blank form fields arrive as empty strings: store them as null.
export const blankToNull = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.trim() === '') ? null : value;

export const optionalText = (label: string, max: number) =>
  z.preprocess(
    blankToNull,
    z
      .string({ error: `Enter a valid ${label}.` })
      .overwrite(withoutNulls)
      .trim()
      .max(max, `Keep your ${label} under ${max} characters.`)
      .nullable(),
  );

// Left out when the customer is not sure, or wants another service.
export const bbqDetails = {
  bbqSize: z.preprocess(
    blankToNull,
    z.enum(bbqSize.enumValues, { error: 'Choose your BBQ size.' }).nullable(),
  ),
  condition: z.preprocess(
    blankToNull,
    z.enum(bbqCondition.enumValues, { error: 'Choose the condition of your BBQ.' }).nullable(),
  ),
};

const contact = z.object({
  name: required('name', 100),
  email: required('email address', 254).pipe(
    z.email('Enter a valid email address, like name@example.com.'),
  ),
  phone: required('phone number', 30).transform((value, ctx) => {
    const match = /^\+?1?(\d{3})(\d{3})(\d{4})$/.exec(value.replace(/[\s().-]/g, ''));
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit phone number, like 514-555-1234.' });
    return z.NEVER;
  }),
});

const writtenRequest = contact.extend({
  message: required('message', 2000),
  address: optionalText('address', 200),
  ...bbqDetails,
  startsAt: z.preprocess(blankToNull, z.null()),
});

// Booking a time needs to know where to go.
const bookingRequest = contact.extend({
  message: optionalText('message', 2000),
  address: required('address', 200),
  ...bbqDetails,
  startsAt: z.iso
    .datetime({ offset: true, error: 'Pick a time from the calendar.' })
    .transform((value) => new Date(value)),
});

// Without the size and condition, the message has to say what the job is.
const describedBooking = bookingRequest.extend({ message: required('message', 2000) });

export function parseRequest(body: unknown) {
  const fields = (body ?? {}) as { startsAt?: unknown; bbqSize?: unknown; condition?: unknown };
  const isBlank = (value: unknown) => blankToNull(value) === null;
  if (isBlank(fields.startsAt)) return writtenRequest.safeParse(fields);
  return isBlank(fields.bbqSize) || isBlank(fields.condition)
    ? describedBooking.safeParse(fields)
    : bookingRequest.safeParse(fields);
}

// One message per field, so the form can show it beside the right input.
export function fieldErrors(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  }
  return errors;
}
