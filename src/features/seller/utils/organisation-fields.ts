import { ORG_TEXT_MAX_LENGTH, ORG_TEXT_MIN_LENGTH } from '@/features/seller/constants/field-limits';

/** The free-text organisation fields that have a length rule. */
export type OrganisationTextField = 'bank_name' | 'brand_name' | 'entity_type' | 'registered_street' | 'website';

export type OrganisationFieldErrors = Partial<Record<OrganisationTextField, string>>;

interface FieldRule {
  label: string;
  required: boolean;
  /** `null` when the field has no minimum (an optional URL). */
  min: number | null;
}

// The same rules the API enforces (oan_a2c_service #207), so a value the screen lets
// through is one the API accepts. Values are trimmed before they are checked.
const RULES: Record<OrganisationTextField, FieldRule> = {
  bank_name: { label: 'Legal entity name', required: true, min: ORG_TEXT_MIN_LENGTH },
  brand_name: { label: 'Brand / display name', required: false, min: ORG_TEXT_MIN_LENGTH },
  entity_type: { label: 'Entity type', required: true, min: ORG_TEXT_MIN_LENGTH },
  registered_street: { label: 'Street address', required: true, min: ORG_TEXT_MIN_LENGTH },
  website: { label: 'Website', required: false, min: null },
};

/** The message for one field, or `undefined` when the value is acceptable. */
export function validateOrganisationField(field: OrganisationTextField, value: string | null | undefined): string | undefined {
  const rule = RULES[field];
  const length = (value ?? '').trim().length;

  if (length === 0) return rule.required ? `${rule.label} is required.` : undefined;
  if (rule.min !== null) {
    return length < rule.min || length > ORG_TEXT_MAX_LENGTH
      ? `${rule.label} must be ${rule.min}–${ORG_TEXT_MAX_LENGTH} characters.`
      : undefined;
  }
  return length > ORG_TEXT_MAX_LENGTH ? `${rule.label} must be at most ${ORG_TEXT_MAX_LENGTH} characters.` : undefined;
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
