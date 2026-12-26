import { describe, expect, it } from 'vitest';

import { flattenMe } from './meMapper';

describe('flattenMe', () => {
  it('lifts the bank binding out of profiles.a2c and takes user_type from the top level', () => {
    expect(
      flattenMe({
        user: 'agent@bank.com',
        full_name: 'Haile G',
        login_email: null,
        user_type: 'bank',
        profiles: {
          a2c: {
            bank: 'Example Bank',
            bank_id: 'BANK-1',
            bank_code: 'BNK001',
            bank_name: 'Example Bank',
            bank_status: 'Active',
          },
        },
      })
    ).toEqual({
      email: 'agent@bank.com',
      full_name: 'Haile G',
      user_type: 'bank',
      bank: 'Example Bank',
      bank_id: 'BANK-1',
      bank_code: 'BNK001',
      bank_name: 'Example Bank',
      bank_status: 'Active',
      fayda_id: null,
      permissions: [],
    });
  });

  it("lifts a farmer's own Fayda ID out of profiles.a2c", () => {
    const user = flattenMe({
      user: 'abc123@id.openagrinet.internal',
      full_name: 'Abebe',
      profiles: { a2c: { fayda_id: '1234567890' } },
    });

    expect(user?.fayda_id).toBe('1234567890');
  });

  it('prefers the login email over a synthetic user id', () => {
    const user = flattenMe({
      user: 'abc123@id.openagrinet.internal',
      full_name: 'Abebe',
      login_email: 'abebe@example.com',
    });

    expect(user?.email).toBe('abebe@example.com');
    expect(user?.bank_id).toBeNull();
  });

  it('assembles full_name from first_name and last_name when full_name is omitted', () => {
    const user = flattenMe({
      user: 'abc123@id.openagrinet.internal',
      first_name: 'Abebe',
      last_name: 'Bikila',
      login_email: 'abebe@example.com',
    });

    expect(user?.full_name).toBe('Abebe Bikila');
  });

  it('returns null when there is no user', () => {
    expect(flattenMe(undefined)).toBeNull();
    expect(flattenMe({})).toBeNull();
  });
});
