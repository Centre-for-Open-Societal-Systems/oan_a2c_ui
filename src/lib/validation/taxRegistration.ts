export const TAX_REGISTRATION_NUMBER_MIN_LENGTH = 9;
export const TAX_REGISTRATION_NUMBER_MAX_LENGTH = 10;

export function isValidTaxRegistrationLength(value: string): boolean {
  const length = value.trim().length;
  return length >= TAX_REGISTRATION_NUMBER_MIN_LENGTH && length <= TAX_REGISTRATION_NUMBER_MAX_LENGTH;
}

export const TAX_REGISTRATION_CHARACTERS_ERROR =
  'Tax registration number can contain only letters and digits.';

/**
 * Letters and digits only. The backend strips everything else before it stores
 * the number, so a value with punctuation would be saved changed; it is refused
 * here instead. An empty value passes — whether it is required is a separate rule.
 */
export function hasValidTaxRegistrationCharacters(value: string): boolean {
  return /^[A-Za-z0-9]*$/.test(value.trim());
}
