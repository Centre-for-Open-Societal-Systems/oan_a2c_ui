import { ORG_TEXT_MAX_LENGTH, ORG_TEXT_MIN_LENGTH } from '@/features/seller/constants/field-limits';

/** The organisation fields that have a rule the screen checks before sending. */
export type OrganisationTextField =
  | 'bank_name'
  | 'brand_name'
  | 'entity_type'
  | 'registered_street'
  | 'registered_postal_code'
  | 'registered_region'
  | 'registered_zone'
  | 'website';

export type OrganisationFieldErrors = Partial<Record<OrganisationTextField, string>>;

/** Every field a message can land under, for mapping an API response onto the screen. */
export const ORGANISATION_FIELDS: readonly OrganisationTextField[] = [
  'bank_name',
  'brand_name',
  'entity_type',
  'registered_street',
  'registered_postal_code',
  'registered_region',
  'registered_zone',
  'website',
];

interface FieldRule {
  label: string;
  required: boolean;
  /** `null` when the field has no minimum length. */
  min: number | null;
  /** Whether the 2–140 length rule applies (it does not to a postal code or a region). */
  checkLength: boolean;
  pattern?: RegExp;
  patternMessage?: string;
}

// Postal code: 4 to 6 ASCII digits, as the API checks it (oan_a2c_service #209).
const POSTAL_CODE_PATTERN = /^[0-9]{4,6}$/;

// Same expression the API uses for a website, so a value the screen lets through is
// one the API accepts: an optional http(s) scheme and "www.", then a host with a
// 2-6 character ending.
const WEBSITE_PATTERN =
  /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{2,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/;

// The same rules the API enforces (oan_a2c_service #207, #209), so a value the screen lets
// through is one the API accepts. Values are trimmed before they are checked.
const RULES: Record<OrganisationTextField, FieldRule> = {
  bank_name: { label: 'Legal entity name', required: true, min: ORG_TEXT_MIN_LENGTH, checkLength: true },
  brand_name: { label: 'Brand / display name', required: false, min: ORG_TEXT_MIN_LENGTH, checkLength: true },
  entity_type: { label: 'Entity type', required: true, min: ORG_TEXT_MIN_LENGTH, checkLength: true },
  registered_street: { label: 'Street address', required: true, min: ORG_TEXT_MIN_LENGTH, checkLength: true },
  registered_postal_code: {
    label: 'Postal code',
    required: true,
    min: null,
    checkLength: false,
    pattern: POSTAL_CODE_PATTERN,
    patternMessage: 'Postal code must be 4–6 digits.',
  },
  registered_region: { label: 'Region', required: true, min: null, checkLength: false },
  registered_zone: { label: 'Zone', required: true, min: null, checkLength: false },
  website: {
    label: 'Website',
    required: false,
    min: null,
    checkLength: true,
    pattern: WEBSITE_PATTERN,
    patternMessage: 'Enter a valid website, e.g. https://www.example.com.',
  },
};

/** The message for one field, or `undefined` when the value is acceptable. */
export function validateOrganisationField(field: OrganisationTextField, value: string | null | undefined): string | undefined {
  const rule = RULES[field];
  const text = (value ?? '').trim();
  const length = text.length;

  if (length === 0) return rule.required ? `${rule.label} is required.` : undefined;
  if (rule.checkLength) {
    if (rule.min !== null && (length < rule.min || length > ORG_TEXT_MAX_LENGTH)) {
      return `${rule.label} must be ${rule.min}–${ORG_TEXT_MAX_LENGTH} characters.`;
    }
    if (length > ORG_TEXT_MAX_LENGTH) return `${rule.label} must be at most ${ORG_TEXT_MAX_LENGTH} characters.`;
  }
  if (rule.pattern && !rule.pattern.test(text)) return rule.patternMessage;
  return undefined;
}

/** Every field that fails its rule; an empty object means the values can be sent. */
export function validateOrganisationFields(
  values: Partial<Record<OrganisationTextField, string | null | undefined>>,
): OrganisationFieldErrors {
  const errors: OrganisationFieldErrors = {};
  for (const field of Object.keys(values) as OrganisationTextField[]) {
    const message = validateOrganisationField(field, values[field]);
    if (message) errors[field] = message;
  }
  return errors;
}
