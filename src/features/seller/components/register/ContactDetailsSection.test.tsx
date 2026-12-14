import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContactDetailsSection } from './ContactDetailsSection';

vi.mock('@/hooks/usePhoneCountries', () => ({ usePhoneCountries: () => [] }));

const renderSection = (props: Partial<React.ComponentProps<typeof ContactDetailsSection>> = {}) =>
  render(
    <ContactDetailsSection
      fields={{ registered_email: 'admin@bank.com', registered_phone: '+251911223344' }}
      onChange={vi.fn()}
      isAgreed={false}
      setIsAgreed={vi.fn()}
      {...props}
    />,
  );

describe('ContactDetailsSection from the account (A2C-596)', () => {
  it('shows the account email and phone, with its country code, and cannot edit them', () => {
    renderSection({ lockedEmail: true, lockedPhone: true });

    expect(screen.getByLabelText(/Work email/)).toHaveValue('admin@bank.com');
    expect(screen.getByLabelText(/Work email/)).toBeDisabled();
    expect(screen.getByLabelText(/Phone/)).toHaveValue('911223344');
    expect(screen.getByLabelText(/Phone/)).toBeDisabled();
    expect(screen.getByText('+251')).toBeInTheDocument();
  });

  it('says where the locked email comes from', () => {
    renderSection({ lockedEmail: true });

    expect(screen.getByText(/The email you created your account with/)).toBeInTheDocument();
  });

  it('disables both while the account is being read', () => {
    renderSection({ isLoading: true, fields: { registered_email: '', registered_phone: '' } });

    expect(screen.getByLabelText(/Work email/)).toBeDisabled();
    expect(screen.getByLabelText(/Phone/)).toBeDisabled();
    expect(screen.getByLabelText(/Work email/)).toHaveAttribute('placeholder', 'Loading...');
  });

  it('keeps an email the account does not have editable', () => {
    const onChange = vi.fn();
    renderSection({ fields: { registered_email: '', registered_phone: '+251911223344' }, lockedPhone: true, onChange });

    const email = screen.getByLabelText(/Work email/);
    expect(email).toBeEnabled();
    fireEvent.change(email, { target: { value: 'work@bank.com' } });

    expect(onChange).toHaveBeenCalledWith({ registered_email: 'work@bank.com' });
  });

  it('shows a message the API sent for the email, under it', () => {
    renderSection({ lockedEmail: true, errors: { registered_email: 'Work email must match your account email.' } });

    expect(screen.getByText('Work email must match your account email.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Work email/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows a message the API sent for the phone, under it', () => {
    renderSection({ errors: { registered_phone: 'Phone number must match your account phone number.' } });

    expect(screen.getByText('Phone number must match your account phone number.')).toBeInTheDocument();
  });
});
