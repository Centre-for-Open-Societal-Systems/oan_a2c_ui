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

describe('OrganisationSection field lengths (A2C-595)', () => {
  const legalName = () => screen.getByPlaceholderText('Enter Legal entity name');

  it('stops typing at 140 characters in each of the three text fields', () => {
    render(<OrganisationSection fields={fields('')} onChange={vi.fn()} />);

    expect(legalName()).toHaveAttribute('maxlength', '140');
    expect(screen.getByPlaceholderText('Enter if different from legal name')).toHaveAttribute('maxlength', '140');
    expect(screen.getByPlaceholderText('Enter Entity type')).toHaveAttribute('maxlength', '140');
  });

  it('reports a one-character name once the field is left, not while typing', () => {
    render(<OrganisationSection fields={{ ...fields(''), bank_name: 'A' }} onChange={vi.fn()} />);
    expect(screen.queryByText('Legal entity name must be 2–140 characters.')).not.toBeInTheDocument();

    fireEvent.blur(legalName());

    expect(screen.getByText('Legal entity name must be 2–140 characters.')).toBeInTheDocument();
  });

  it('reports every field after a submit attempt', () => {
    render(
      <OrganisationSection
        fields={{ bank_name: '  ', brand_name: 'B', entity_type: 'E', bank_code: '' }}
        onChange={vi.fn()}
        submitAttempted
      />,
    );

    expect(screen.getByText('Legal entity name is required.')).toBeInTheDocument();
    expect(screen.getByText('Brand / display name must be 2–140 characters.')).toBeInTheDocument();
    expect(screen.getByText('Entity type must be 2–140 characters.')).toBeInTheDocument();
  });

  it('does not require the Brand / display name', () => {
    render(<OrganisationSection fields={{ ...fields(''), brand_name: '' }} onChange={vi.fn()} submitAttempted />);

    expect(screen.queryByText(/Brand \/ display name/, { selector: 'span' })).not.toBeInTheDocument();
  });
});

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
