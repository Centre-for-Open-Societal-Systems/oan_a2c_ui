import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OrganisationSection } from './OrganisationSection';

const MESSAGE = 'Tax registration number must be 9–10 digits, with no spaces or special characters.';

const fields = (bank_code: string) => ({
  bank_name: 'Demo Bank',
  brand_name: 'Demo',
  entity_type: 'Bank',
  bank_code,
});

const taxInput = () => screen.getByPlaceholderText('Enter Tax registration number');

describe('OrganisationSection tax registration number (A2C-597)', () => {
  it('passes only digits up, keeping leading zeros', () => {
    const onChange = vi.fn();
    render(<OrganisationSection fields={fields('')} onChange={onChange} />);

    fireEvent.change(taxInput(), { target: { value: 'ET-00 1234#5678' } });

    expect(onChange).toHaveBeenCalledWith({ bank_code: '0012345678' });
  });

  it('reports a short number once the field is left, not while typing', () => {
    render(<OrganisationSection fields={fields('1234')} onChange={vi.fn()} />);
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();

    fireEvent.blur(taxInput());

    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
  });

  it('reports a missing number after a submit attempt', () => {
    render(<OrganisationSection fields={fields('')} onChange={vi.fn()} submitAttempted />);

    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
  });

  it('shows no error for a valid number', () => {
    render(<OrganisationSection fields={fields('123456789')} onChange={vi.fn()} submitAttempted />);

    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it('keeps a message the server sent for this field ahead of the rule', () => {
    render(
      <OrganisationSection
        fields={fields('1234')}
        onChange={vi.fn()}
        errors={{ bank_code: 'This TIN is already registered.' }}
        submitAttempted
      />,
    );

    expect(screen.getByText('This TIN is already registered.')).toBeInTheDocument();
  });
});
