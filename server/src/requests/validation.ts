import { z } from 'zod';
import { bbqCondition, bbqSize } from '../db/schema.ts';

const required = (label: string, max: number) =>
  z
    .string({ error: `Enter your ${label}.` })
    .trim()
    .min(1, `Enter your ${label}.`)
    .max(max, `Keep your ${label} under ${max} characters.`);

// Blank form fields arrive as empty strings: store them as null.
const blankToNull = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.trim() === '') ? null : value;

export const requestInput = z.object({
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
  message: required('message', 2000),
  address: z.preprocess(
    blankToNull,
    z
      .string({ error: 'Enter a valid address.' })
      .trim()
      .max(200, 'Keep your address under 200 characters.')
      .nullable(),
  ),
  bbqSize: z.preprocess(
    blankToNull,
    z.enum(bbqSize.enumValues, { error: 'Choose a BBQ size from the list.' }).nullable(),
  ),
  condition: z.preprocess(
    blankToNull,
    z.enum(bbqCondition.enumValues, { error: 'Choose a condition from the list.' }).nullable(),
  ),
});

// One message per field, so the form can show it beside the right input.
export function fieldErrors(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  }
  return errors;
}
