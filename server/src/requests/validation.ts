import { z } from 'zod';
import type { Language } from '../../../shared/language.ts';
import { bbqCondition, bbqSize, service } from '../db/schema.ts';
import { requestText, type Field, type RequestText } from './text.ts';

// The database cannot store the invisible null character.
const withoutNulls = (value: string) => value.replaceAll('\0', '');

const required = (field: Field, max: number, text: RequestText) =>
  z
    .string({ error: text.enter[field] })
    .overwrite(withoutNulls)
    .trim()
    .min(1, text.enter[field])
    .max(max, text.tooLong(field, max));

// Blank form fields arrive as empty strings: store them as null.
export const blankToNull = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.trim() === '') ? null : value;

export const optionalText = (field: Field, max: number, text = requestText.en) =>
  z.preprocess(
    blankToNull,
    z
      .string({ error: text.invalid })
      .overwrite(withoutNulls)
      .trim()
      .max(max, text.tooLong(field, max))
      .nullable(),
  );

const jobFields = (text: RequestText) => ({
  service: z.enum(service.enumValues, { error: text.chooseService }),
  // Left out when the customer is not sure.
  bbqSize: z.preprocess(
    blankToNull,
    z.enum(bbqSize.enumValues, { error: text.chooseSize }).nullable(),
  ),
  condition: z.preprocess(
    blankToNull,
    z.enum(bbqCondition.enumValues, { error: text.chooseCondition }).nullable(),
  ),
});

function requestSchemas(text: RequestText) {
  const contact = z.object({
    name: required('name', 100, text),
    email: required('email', 254, text).pipe(z.email(text.invalidEmail)),
    phone: required('phone', 30, text).transform((value, ctx) => {
      const match = /^\+?1?(\d{3})(\d{3})(\d{4})$/.exec(value.replace(/[\s().-]/g, ''));
      if (match) return `${match[1]}-${match[2]}-${match[3]}`;
      ctx.addIssue({ code: 'custom', message: text.invalidPhone });
      return z.NEVER;
    }),
    ...jobFields(text),
  });

  const written = contact.extend({
    message: required('message', 2000, text),
    address: optionalText('address', 200, text),
    startsAt: z.preprocess(blankToNull, z.null()),
  });

  // Booking a time needs to know where to go.
  const booking = contact.extend({
    message: optionalText('message', 2000, text),
    address: required('address', 200, text),
    startsAt: z.iso
      .datetime({ offset: true, error: text.pickTime })
      .transform((value) => new Date(value)),
  });

  // For jobs that vary, the message has to say what there is to do.
  const describedBooking = booking.extend({ message: required('message', 2000, text) });

  return { written, booking, describedBooking };
}

const schemas = { en: requestSchemas(requestText.en), fr: requestSchemas(requestText.fr) };
const jobSchema = z.object(jobFields(requestText.en));

const isBlank = (value: unknown) => blankToNull(value) === null;

// The size and condition only matter for a regular barbecue, the default service.
function withJob(input: unknown) {
  const fields = (input ?? {}) as Record<string, unknown>;
  if (isBlank(fields.service) || fields.service === 'bbq') return { ...fields, service: 'bbq' };
  return { ...fields, bbqSize: null, condition: null };
}

export const parseJob = (query: unknown) => jobSchema.safeParse(withJob(query));

export function parseRequest(body: unknown, language: Language) {
  const { written, booking, describedBooking } = schemas[language];
  const fields: Record<string, unknown> = withJob(body);
  if (isBlank(fields.startsAt)) return written.safeParse(fields);
  const varies =
    fields.service === 'outdoor_kitchen' ||
    (fields.service === 'bbq' && (isBlank(fields.bbqSize) || isBlank(fields.condition)));
  return (varies ? describedBooking : booking).safeParse(fields);
}

// One message per field, so the form can show it beside the right input.
export function fieldErrors(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  }
  return errors;
}
