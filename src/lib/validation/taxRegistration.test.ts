import { describe, expect, it } from 'vitest';
import { hasValidTaxRegistrationCharacters, isValidTaxRegistrationLength } from './taxRegistration';

describe('hasValidTaxRegistrationCharacters (A2C-597)', () => {
  it.each(['0012345678', 'AB1234567', 'ab1234567'])('accepts letters and digits: %s', (value) => {
    expect(hasValidTaxRegistrationCharacters(value)).toBe(true);
  });

  it.each(['123-456-789', '12345678!', '1234 5678', '#123456789', '12345678@', '1234567.9'])(
    'rejects special characters or spaces inside: %s',
    (value) => {
      expect(hasValidTaxRegistrationCharacters(value)).toBe(false);
    },
  );

  it('ignores surrounding whitespace and passes an empty value to the required rule', () => {
    expect(hasValidTaxRegistrationCharacters('  0012345678  ')).toBe(true);
    expect(hasValidTaxRegistrationCharacters('')).toBe(true);
  });
});

describe('isValidTaxRegistrationLength', () => {
  it('keeps the 9 to 10 character rule', () => {
    expect(isValidTaxRegistrationLength('12345678')).toBe(false);
    expect(isValidTaxRegistrationLength('123456789')).toBe(true);
    expect(isValidTaxRegistrationLength('1234567890')).toBe(true);
    expect(isValidTaxRegistrationLength('12345678901')).toBe(false);
  });
});
