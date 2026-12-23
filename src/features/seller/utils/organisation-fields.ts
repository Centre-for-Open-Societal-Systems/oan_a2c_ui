import { ORG_TEXT_MAX_LENGTH, ORG_TEXT_MIN_LENGTH } from '@/features/seller/constants/field-limits';
import { z } from 'zod';

/** The organisation fields that have a rule the screen checks before sending. */
export const ORGANISATION_FIELDS = [
  'bank_name',
  'brand_name',
  'entity_type',
  'registered_street',
  'registered_postal_code',
  'registered_region',
  'registered_zone',
  'website',
] as const;

export type OrganisationTextField = (typeof ORGANISATION_FIELDS)[number];

export type OrganisationFieldErrors = Partial<Record<OrganisationTextField, string>>;

/** Narrows an input's `name` (or an API field key) to one of the checked fields. */
export function isOrganisationField(name: string): name is OrganisationTextField {
  return ORGANISATION_FIELDS.some((field) => field === name);
}

const LABELS: Record<OrganisationTextField, string> = {
  bank_name: 'Legal entity name',
  brand_name: 'Brand / display name',
  entity_type: 'Entity type',
  registered_street: 'Street address',
  registered_postal_code: 'Postal code',
  registered_region: 'Region',
  registered_zone: 'Zone',
  website: 'Website',
};

const REQUIRED: Record<OrganisationTextField, boolean> = {
  bank_name: true,
  brand_name: false,
  entity_type: true,
  registered_street: true,
  registered_postal_code: true,
  registered_region: true,
  registered_zone: true,
  website: false,
};

// Postal code: 4 to 6 ASCII digits, as the API checks it (oan_a2c_service #209).
const POSTAL_CODE_PATTERN = /^[0-9]{4,6}$/;

// Same expression the API uses for a website, so a value the screen lets through is
// one the API accepts: an optional http(s) scheme and "www.", then a host with a
// 2-6 character ending.
const WEBSITE_PATTERN =
  /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{2,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/;
// Any scheme other than http(s), such as "javascript:" or "data:". The pattern above
// would let "javascript:alert.com" through, because ":" is allowed in a host.
const OTHER_SCHEME = /^(?!https?:)[a-z][a-z0-9+-]*:/i;
const WEBSITE_MESSAGE = 'Enter a valid website, e.g. https://www.example.com.';

/** A 2–140 character text field. */
const orgText = (label: string) => {
  const message = `${label} must be ${ORG_TEXT_MIN_LENGTH}–${ORG_TEXT_MAX_LENGTH} characters.`;
  return z.string().min(ORG_TEXT_MIN_LENGTH, message).max(ORG_TEXT_MAX_LENGTH, message);
};

// The same rules the API enforces (oan_a2c_service #207, #209), so a value the screen lets
// through is one the API accepts. They run on the trimmed, non-empty value; an empty
// one is "required" or fine, depending on the field.
const SCHEMAS: Record<OrganisationTextField, z.ZodType<string>> = {
  bank_name: orgText(LABELS.bank_name),
  brand_name: orgText(LABELS.brand_name),
  entity_type: orgText(LABELS.entity_type),
  registered_street: orgText(LABELS.registered_street),
  registered_postal_code: z.string().regex(POSTAL_CODE_PATTERN, 'Postal code must be 4–6 digits.'),
  // A region and a zone are chosen from a list; once chosen they have no further rule.
  registered_region: z.string(),
  registered_zone: z.string(),
  website: z
    .string()
    .max(ORG_TEXT_MAX_LENGTH, `${LABELS.website} must be at most ${ORG_TEXT_MAX_LENGTH} characters.`)
    .regex(WEBSITE_PATTERN, WEBSITE_MESSAGE)
    .refine((value) => !OTHER_SCHEME.test(value), WEBSITE_MESSAGE),
};

/** The message for one field, or `undefined` when the value is acceptable. */
export function validateOrganisationField(field: OrganisationTextField, value: string | null | undefined): string | undefined {
  const text = (value ?? '').trim();
  if (text === '') return REQUIRED[field] ? `${LABELS[field]} is required.` : undefined;

  const result = SCHEMAS[field].safeParse(text);
  return result.success ? undefined : result.error.issues[0]?.message;
}

/** Every field that fails its rule; an empty object means the values can be sent. */
export function validateOrganisationFields(
  values: Partial<Record<OrganisationTextField, string | null | undefined>>,
): OrganisationFieldErrors {
  const errors: OrganisationFieldErrors = {};
  for (const field of ORGANISATION_FIELDS) {
    if (!(field in values)) continue;
    const message = validateOrganisationField(field, values[field]);
    if (message) errors[field] = message;
  }
  return errors;
}
