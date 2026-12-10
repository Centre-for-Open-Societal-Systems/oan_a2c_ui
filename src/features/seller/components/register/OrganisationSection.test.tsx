import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OrganisationSection } from './OrganisationSection';

const fields = (bank_code: string) => ({
  bank_name: 'Demo Bank',
  brand_name: 'Demo',
  entity_type: 'Bank',
  bank_code,
});

describe('OrganisationSection tax registration number (A2C-597)', () => {
  it('shows an inline error when the number contains special characters', () => {
    render(<OrganisationSection fields={fields('12-345678*')} onChange={vi.fn()} />);

    expect(
      screen.getByText('Tax registration number can contain only letters and digits.'),
    ).toBeInTheDocument();
  });

  it('shows no error for letters and digits, or while the field is still empty', () => {
    const { rerender } = render(<OrganisationSection fields={fields('AB1234567')} onChange={vi.fn()} />);
    expect(screen.queryByText(/only letters and digits/)).not.toBeInTheDocument();

    rerender(<OrganisationSection fields={fields('')} onChange={vi.fn()} />);
    expect(screen.queryByText(/only letters and digits/)).not.toBeInTheDocument();
  });

  it('keeps a message the server sent for this field ahead of the character rule', () => {
    render(
      <OrganisationSection
        fields={fields('12-345678*')}
        onChange={vi.fn()}
        errors={{ bank_code: 'This TIN is already registered.' }}
      />,
    );

    expect(screen.getByText('This TIN is already registered.')).toBeInTheDocument();
  });
});
