/**
 * A person's name: letters from any script (Amharic, Oromo, ... must work, so not
 * A-Z), combining marks, spaces, hyphens, apostrophes and full stops. It has to
 * start with a letter. Keep in step with the backend rule in oan_a2c.
 */
export const PERSON_NAME_MIN_LENGTH = 2;
export const PERSON_NAME_MAX_LENGTH = 100;

export const PERSON_NAME_ERROR =
  'Full Name can contain only letters, spaces, hyphens, apostrophes and full stops';

const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '’.-]*$/u;

/** The message to show under the field, or `null` when the name is acceptable. */
export function validatePersonName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Full Name is required';
  if (name.length < PERSON_NAME_MIN_LENGTH) {
    return `Full Name must be at least ${PERSON_NAME_MIN_LENGTH} characters`;
  }
  if (name.length > PERSON_NAME_MAX_LENGTH) {
    return `Full Name must be at most ${PERSON_NAME_MAX_LENGTH} characters`;
  }
  if (!PERSON_NAME_PATTERN.test(name)) return PERSON_NAME_ERROR;
  return null;
}
