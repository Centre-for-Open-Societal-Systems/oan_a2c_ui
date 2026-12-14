import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RegisteredAddressSection, type RegisteredAddressFields } from './RegisteredAddressSection';

vi.mock('@/components/ui/LocationSelects', () => ({ LocationSelects: () => null }));

const fields = (patch: Partial<RegisteredAddressFields> = {}): RegisteredAddressFields => ({
  registered_street: 'Bole Road',
  registered_kebele_village: '',
  registered_woreda_district: '',
  registered_zone: 'Zone 1',
  registered_region: 'Addis Ababa',
  registered_country: 'Ethiopia',
  registered_postal_code: '1000',
  website: '',
  ...patch,
});

const street = () => screen.getByPlaceholderText('Enter Street address');
const website = () => screen.getByPlaceholderText('Enter Website');

describe('RegisteredAddressSection field lengths (A2C-595)', () => {
  it('stops typing at 140 characters in the Street address and the Website', () => {
    render(<RegisteredAddressSection fields={fields()} onChange={vi.fn()} />);

    expect(street()).toHaveAttribute('maxlength', '140');
    expect(website()).toHaveAttribute('maxlength', '140');
  });

  it('reports a one-character Street address once the field is left', () => {
    render(<RegisteredAddressSection fields={fields({ registered_street: 'B' })} onChange={vi.fn()} />);
    expect(screen.queryByText('Street address must be 2–140 characters.')).not.toBeInTheDocument();

    fireEvent.blur(street());

    expect(screen.getByText('Street address must be 2–140 characters.')).toBeInTheDocument();
  });

  it('reports a missing Street address after a submit attempt, but never a missing Website', () => {
    render(<RegisteredAddressSection fields={fields({ registered_street: '   ' })} onChange={vi.fn()} submitAttempted />);

    expect(screen.getByText('Street address is required.')).toBeInTheDocument();
    expect(screen.queryByText(/Website is required/)).not.toBeInTheDocument();
  });

  it('keeps a message the server sent for the field ahead of the rule', () => {
    render(
      <RegisteredAddressSection
        fields={fields({ registered_street: 'B' })}
        onChange={vi.fn()}
        errors={{ registered_street: 'Street address must be 2-140 characters.' }}
        submitAttempted
      />,
    );

    expect(screen.getByText('Street address must be 2-140 characters.')).toBeInTheDocument();
  });
});
