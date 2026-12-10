import { describe, expect, it } from 'vitest';
import { readSubmitError } from './CreditInformationModal';

describe('readSubmitError', () => {
  it('shows the backend message from the flat error envelope', () => {
    const err = { message: 'This bank is not active, so its loan products cannot be selected.' };
    expect(readSubmitError(err).message).toBe('This bank is not active, so its loan products cannot be selected.');
  });

  it('keeps per-field details', () => {
    const err = { message: 'Invalid', details: { loan_amount: 'Too high', bad: 3 } };
    expect(readSubmitError(err)).toEqual({ message: 'Invalid', details: { loan_amount: 'Too high' } });
  });

  it('still reads the older nested shape and plain strings', () => {
    expect(readSubmitError({ message: { message: 'Nested' } }).message).toBe('Nested');
    expect(readSubmitError('Network down').message).toBe('Network down');
  });

  it('falls back to the generic text only when nothing usable arrives', () => {
    expect(readSubmitError(undefined).message).toBe('Failed to add credit information');
    expect(readSubmitError({}).message).toBe('Failed to add credit information');
  });
});
