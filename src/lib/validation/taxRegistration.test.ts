import { describe, expect, it } from 'vitest';
import { isValidTaxRegistrationNumber, toTaxRegistrationDigits } from './taxRegistration';

describe('isValidTaxRegistrationNumber (A2C-597)', () => {
  it.each(['123456789', '0012345678', ' 123456789 '])('accepts 9 or 10 digits: %s', (value) => {
    expect(isValidTaxRegistrationNumber(value)).toBe(true);
  });

  it.each(['', '12345678', '12345678901', '12345-6789', '123 456 789', 'ABC1234567', 'REG-ET-20231042'])(
    'rejects anything else: "%s"',
    (value) => {
      expect(isValidTaxRegistrationNumber(value)).toBe(false);
    },
  );
});

describe('toTaxRegistrationDigits', () => {
  it('drops everything but digits and keeps leading zeros', () => {
    expect(toTaxRegistrationDigits('00-123 456#78')).toBe('0012345678');
    expect(toTaxRegistrationDigits('ABC')).toBe('');
  });

  it('stops at 10 digits', () => {
    expect(toTaxRegistrationDigits('123456789012')).toBe('1234567890');
  });
});
