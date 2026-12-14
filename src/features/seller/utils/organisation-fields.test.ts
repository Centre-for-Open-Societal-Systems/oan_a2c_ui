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

describe('website (optional, at most 140)', () => {
  it('may be empty, a single character, or 140 characters', () => {
    expect(validateOrganisationField('website', '')).toBeUndefined();
    expect(validateOrganisationField('website', of(1))).toBeUndefined();
    expect(validateOrganisationField('website', of(140))).toBeUndefined();
  });

  it('rejects 141 characters', () => {
    expect(validateOrganisationField('website', of(141))).toBe('Website must be at most 140 characters.');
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
