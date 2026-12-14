import { describe, expect, it } from 'vitest';
import { validateOrganisationField, validateOrganisationFields } from './organisation-fields';

const of = (length: number) => 'a'.repeat(length);

describe.each([
  ['bank_name', 'Legal entity name'],
  ['entity_type', 'Entity type'],
  ['registered_street', 'Street address'],
] as const)('%s (required, 2–140)', (field, label) => {
  it('accepts the minimum and the maximum', () => {
    expect(validateOrganisationField(field, of(2))).toBeUndefined();
    expect(validateOrganisationField(field, of(140))).toBeUndefined();
  });

  it('rejects one character and 141 characters', () => {
    expect(validateOrganisationField(field, of(1))).toBe(`${label} must be 2–140 characters.`);
    expect(validateOrganisationField(field, of(141))).toBe(`${label} must be 2–140 characters.`);
  });

  it('treats empty and spaces only as missing', () => {
    expect(validateOrganisationField(field, '')).toBe(`${label} is required.`);
    expect(validateOrganisationField(field, '     ')).toBe(`${label} is required.`);
    expect(validateOrganisationField(field, undefined)).toBe(`${label} is required.`);
  });

  it('checks the length after trimming', () => {
    expect(validateOrganisationField(field, `  ${of(1)}  `)).toBe(`${label} must be 2–140 characters.`);
    expect(validateOrganisationField(field, ` ${of(140)} `)).toBeUndefined();
  });
});

describe('brand_name (optional, 2–140 when entered)', () => {
  it('may be left empty or spaces only', () => {
    expect(validateOrganisationField('brand_name', '')).toBeUndefined();
    expect(validateOrganisationField('brand_name', '   ')).toBeUndefined();
  });

  it('needs at least 2 characters once entered, and at most 140', () => {
    expect(validateOrganisationField('brand_name', of(1))).toBe('Brand / display name must be 2–140 characters.');
    expect(validateOrganisationField('brand_name', of(2))).toBeUndefined();
    expect(validateOrganisationField('brand_name', of(141))).toBe('Brand / display name must be 2–140 characters.');
  });
});

// A web address of exactly `length` characters: https://, a run of letters, then .com
const url = (length: number) => `https://${'a'.repeat(length - 'https://'.length - '.com'.length)}.com`;
const WEBSITE_MESSAGE = 'Enter a valid website, e.g. https://www.example.com.';

describe('website (optional, a valid web address, at most 140)', () => {
  it('may be left empty', () => {
    expect(validateOrganisationField('website', '')).toBeUndefined();
    expect(validateOrganisationField('website', '   ')).toBeUndefined();
  });

  it.each(['https://www.example.com', 'http://example.com', 'www.example.com', 'example.com', 'https://demo.bank/about?x=1'])(
    'accepts %s',
    (value) => {
      expect(validateOrganisationField('website', value)).toBeUndefined();
    },
  );

  it.each(['abc', 'a', 'https://', 'example', 'not a site', 'https://example'])('rejects %s', (value) => {
    expect(validateOrganisationField('website', value)).toBe(WEBSITE_MESSAGE);
  });

  it.each(['javascript:alert.com', 'JavaScript:alert(1)//x.com', 'data:text/html;base64,PHNjcmlwdD4.com', 'vbscript:x.com', 'file://host.com/x'])(
    'rejects an address that uses a scheme other than http or https: %s',
    (value) => {
      expect(validateOrganisationField('website', value)).toBe(WEBSITE_MESSAGE);
    },
  );

  it('accepts a port on a normal address', () => {
    expect(validateOrganisationField('website', 'www.example.com:8080/path')).toBeUndefined();
  });

  it('accepts 140 characters and rejects 141', () => {
    expect(validateOrganisationField('website', url(140))).toBeUndefined();
    expect(validateOrganisationField('website', url(141))).toBe('Website must be at most 140 characters.');
  });
});

describe('registered_postal_code (required, 4–6 digits)', () => {
  it.each(['1000', '12345', '123456'])('accepts %s', (value) => {
    expect(validateOrganisationField('registered_postal_code', value)).toBeUndefined();
  });

  it.each(['123', '1234567', '12AB', '12 34', '١٢٣٤'])('rejects %s', (value) => {
    expect(validateOrganisationField('registered_postal_code', value)).toBe('Postal code must be 4–6 digits.');
  });

  it('treats empty and spaces only as missing, and trims before checking', () => {
    expect(validateOrganisationField('registered_postal_code', '')).toBe('Postal code is required.');
    expect(validateOrganisationField('registered_postal_code', '    ')).toBe('Postal code is required.');
    expect(validateOrganisationField('registered_postal_code', ' 1000 ')).toBeUndefined();
  });
});

describe.each([
  ['registered_region', 'Region'],
  ['registered_zone', 'Zone'],
] as const)('%s (required)', (field, label) => {
  it('is required, spaces only counting as empty', () => {
    expect(validateOrganisationField(field, '')).toBe(`${label} is required.`);
    expect(validateOrganisationField(field, '  ')).toBe(`${label} is required.`);
    expect(validateOrganisationField(field, undefined)).toBe(`${label} is required.`);
  });

  it('accepts any value once it is chosen', () => {
    expect(validateOrganisationField(field, 'Addis Ababa')).toBeUndefined();
  });
});

describe('validateOrganisationFields', () => {
  it('returns only the fields that fail', () => {
    expect(
      validateOrganisationFields({ bank_name: 'Demo Bank', entity_type: 'B', registered_street: '', website: '' }),
    ).toEqual({
      entity_type: 'Entity type must be 2–140 characters.',
      registered_street: 'Street address is required.',
    });
  });

  it('returns nothing when every value is fine', () => {
    expect(validateOrganisationFields({ bank_name: 'Demo Bank', entity_type: 'Bank', registered_street: 'Bole Road' })).toEqual({});
  });
});
