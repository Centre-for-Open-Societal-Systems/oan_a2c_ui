import { describe, expect, it } from 'vitest';
import { PERSON_NAME_ERROR, validatePersonName } from './personName';

describe('validatePersonName', () => {
  it.each(['Abebe Kebede', 'Meron Tesfaye-Bekele', "O'Brien", 'Dr. Abebe', 'አበበ ከበደ', 'Gëzim'])(
    'accepts %s',
    (name) => expect(validatePersonName(name)).toBeNull()
  );

  it.each(['Abebe @#$%', 'Abe<b>', '50% Abebe', 'Abebe123', '-Abebe'])('rejects %s', (name) =>
    expect(validatePersonName(name)).toBe(PERSON_NAME_ERROR)
  );

  it('requires a name', () => {
    expect(validatePersonName('   ')).toBe('Full Name is required');
  });

  it('enforces length', () => {
    expect(validatePersonName('A')).toMatch(/at least 2/);
    expect(validatePersonName('A'.repeat(101))).toMatch(/at most 100/);
  });
});
