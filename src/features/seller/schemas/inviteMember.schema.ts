import { PHONE_NUMBER_ERROR, isValidLocalPhone } from '@/lib/validation/phone';
import { validatePersonName } from '@/lib/validation/personName';
import { z } from 'zod';

/**
 * Everything the invite dialog validates, as one contract (A2C-565). The phone is
 * entered as a dial code plus local digits and leaves as the single
 * `phone_number` the API takes.
 *
 * Each rule sits on its own field, so every gap is reported at once rather than
 * the first failure hiding the rest.
 */
export const inviteMemberFormSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        const message = validatePersonName(value);
        if (message) ctx.addIssue({ code: 'custom', message: message.replace('Full Name', 'First name') });
      }),
    email: z
      .string()
      .trim()
      .min(1, 'Email Address is required')
      .email('Enter a valid email address.'),
    phone: z
      .object({ countryCode: z.string(), localDigits: z.string() })
      .superRefine(({ countryCode, localDigits }, ctx) => {
        if (!localDigits) {
          ctx.addIssue({ code: 'custom', message: 'Phone Number is required' });
        } else if (!isValidLocalPhone(localDigits, countryCode)) {
          ctx.addIssue({ code: 'custom', message: PHONE_NUMBER_ERROR });
        }
      }),
    gender: z.string().min(1, 'Gender is required'),
    language: z.string().min(1, 'Language is required'),
    // The registry wants all three names, and a Bank Agent's woreda (an area id).
    middle_name: z.string().trim().superRefine((value, ctx) => {
      const message = validatePersonName(value);
      if (message) ctx.addIssue({ code: 'custom', message: message.replace('Full Name', "Father's name") });
    }),
    last_name: z.string().trim().superRefine((value, ctx) => {
      const message = validatePersonName(value);
      if (message) ctx.addIssue({ code: 'custom', message: message.replace('Full Name', "Grandfather's name") });
    }),
    role: z.enum(['A2C Bank Agent', 'A2C Bank Helpdesk']),
    woreda: z.string(),
  })
  .superRefine((form, ctx) => {
    if (form.role === 'A2C Bank Agent' && !form.woreda) {
      ctx.addIssue({ code: 'custom', path: ['woreda'], message: 'Woreda is required for a Bank Agent' });
    }
  })
  .transform(({ phone, ...form }) => ({
    ...form,
    phone_number: `${phone.countryCode}${phone.localDigits}`,
  }));

/** Field errors keyed the way the API keys them, so both sources share one map. */
export function inviteMemberErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] === 'phone' ? 'phone_number' : String(issue.path[0]);
    errors[field] ??= issue.message;
  }
  return errors;
}
