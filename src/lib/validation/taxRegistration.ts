export const TAX_REGISTRATION_NUMBER_MIN_LENGTH = 9;
export const TAX_REGISTRATION_NUMBER_MAX_LENGTH = 10;

/** The same text the API returns for an invalid number. */
export const TAX_REGISTRATION_NUMBER_ERROR =
  'Tax registration number must be 9–10 digits, with no spaces or special characters.';

const VALID_NUMBER = new RegExp(
  `^[0-9]{${TAX_REGISTRATION_NUMBER_MIN_LENGTH},${TAX_REGISTRATION_NUMBER_MAX_LENGTH}}$`,
);

/** Surrounding spaces are ignored: they are trimmed before sending. */
export function isValidTaxRegistrationNumber(value: string): boolean {
  return VALID_NUMBER.test(value.trim());
}

/**
 * What the input keeps of whatever was typed or pasted: digits, up to the
 * maximum. It stays a string so leading zeros survive.
 */
export function toTaxRegistrationDigits(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, TAX_REGISTRATION_NUMBER_MAX_LENGTH);
}
