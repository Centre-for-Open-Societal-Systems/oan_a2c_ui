import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@/lib/toast';
import OrganizationManagementTab from './OrganizationManagementTab';

const { getBankProfile, updateBankProfile } = vi.hoisted(() => ({
  getBankProfile: vi.fn(),
  updateBankProfile: vi.fn(),
}));

vi.mock('@/features/seller/api/onboarding.service', () => ({
  onboardingService: { getBankProfile, updateBankProfile, uploadImage: vi.fn() },
}));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const profile = {
  bank_name: 'Demo Bank',
  bank_code: '1234567890',
  registered_street: 'Bole Road',
  registered_zone: 'Zone 1',
  registered_region: 'Addis Ababa',
  registered_postal_code: '1000',
  entity_type: 'Bank',
  registered_email: 'info@demo.bank',
  registered_phone: '+251911234567',
};

const renderTab = async () => {
  render(<OrganizationManagementTab />);
  return screen.findByPlaceholderText('0012345678');
};

describe('OrganizationManagementTab registration number', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBankProfile.mockResolvedValue({ data: { ...profile } });
    updateBankProfile.mockResolvedValue({ data: { message: 'ok' } });
  });

  it('sends an edited registration number in the save payload', async () => {
    const input = await renderTab();
    fireEvent.change(input, { target: { value: '9876543210' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    expect(updateBankProfile.mock.calls[0]?.[0]).toMatchObject({ bank_code: '9876543210' });
  });

  it('leaves the registration number out of the payload when it was not edited', async () => {
    await renderTab();
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    expect(updateBankProfile.mock.calls[0]?.[0]).not.toHaveProperty('bank_code');
  });

  it('rejects an edited registration number shorter than 9 digits without saving', async () => {
    const input = await renderTab();
    fireEvent.change(input, { target: { value: '123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    await waitFor(() => expect(screen.getAllByRole('button', { name: /Save Change/ })[0]).toBeEnabled());
    expect(updateBankProfile).not.toHaveBeenCalled();
  });
});

describe('OrganizationManagementTab email and phone (A2C-600)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBankProfile.mockResolvedValue({ data: { ...profile } });
    updateBankProfile.mockResolvedValue({ data: { message: 'ok' } });
  });

  it('shows the email and the phone with its country code, both read-only', async () => {
    await renderTab();

    const email = screen.getByLabelText('Email ID');
    const phone = screen.getByLabelText('Phone Number');
    expect(email).toHaveValue('info@demo.bank');
    expect(phone).toHaveValue('+251 911234567');
    expect(email).toBeDisabled();
    expect(phone).toBeDisabled();
  });

  it('shows a phone number with an unrecognised dial code exactly as stored', async () => {
    getBankProfile.mockResolvedValue({ data: { ...profile, registered_phone: '+447911123456' } });
    await renderTab();

    expect(screen.getByLabelText('Phone Number')).toHaveValue('+447911123456');
  });

  it('shows Not provided when a value is missing', async () => {
    getBankProfile.mockResolvedValue({ data: { ...profile, registered_email: '', registered_phone: '' } });
    await renderTab();

    expect(screen.getByLabelText('Email ID')).toHaveValue('Not provided');
    expect(screen.getByLabelText('Phone Number')).toHaveValue('Not provided');
  });

  it('shows both fields to a Bank Agent too, who sees the tab read-only', async () => {
    render(<OrganizationManagementTab readOnly />);

    expect(await screen.findByLabelText('Email ID')).toHaveValue('info@demo.bank');
    expect(screen.getByLabelText('Phone Number')).toHaveValue('+251 911234567');
  });

  it('does not send the email or the phone when saving', async () => {
    await renderTab();
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    const payload = updateBankProfile.mock.calls[0]?.[0];
    expect(payload).not.toHaveProperty('registered_email');
    expect(payload).not.toHaveProperty('registered_phone');
  });
});

describe('OrganizationManagementTab field lengths (A2C-595)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBankProfile.mockResolvedValue({ data: { ...profile, brand_name: 'Demo', website: 'https://demo.bank' } });
    updateBankProfile.mockResolvedValue({ data: { message: 'ok' } });
  });

  const save = () => fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

  it('stops typing at 140 characters in all five fields', async () => {
    await renderTab();

    for (const label of [/Legal Name/, /Street address/, /Organization Type/, /Website URL/, /Display Name/]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('maxlength', '140');
    }
  });

  it.each([
    [/Legal Name/, 'Legal entity name must be 2–140 characters.'],
    [/Street address/, 'Street address must be 2–140 characters.'],
    [/Organization Type/, 'Entity type must be 2–140 characters.'],
    [/Display Name/, 'Brand / display name must be 2–140 characters.'],
  ])('blocks a one-character %s with a message under the field', async (label, message) => {
    await renderTab();
    const input = screen.getByLabelText(label);
    fireEvent.change(input, { target: { value: 'A' } });
    save();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('blocks a required field made only of spaces', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Legal Name/), { target: { value: '     ' } });
    save();

    expect(await screen.findByText('Legal entity name is required.')).toBeInTheDocument();
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('clears the message once the field is edited', async () => {
    await renderTab();
    const input = screen.getByLabelText(/Legal Name/);
    fireEvent.change(input, { target: { value: 'A' } });
    save();
    expect(await screen.findByText('Legal entity name must be 2–140 characters.')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Ab' } });

    expect(screen.queryByText('Legal entity name must be 2–140 characters.')).not.toBeInTheDocument();
  });

  it('sends the trimmed values and the Entity type', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Legal Name/), { target: { value: '  New Bank  ' } });
    fireEvent.change(screen.getByLabelText(/Organization Type/), { target: { value: ' Microfinance ' } });
    fireEvent.change(screen.getByLabelText(/Street address/), { target: { value: ' Bole Road ' } });
    save();

    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    expect(updateBankProfile.mock.calls[0]?.[0]).toMatchObject({
      bank_name: 'New Bank',
      entity_type: 'Microfinance',
      registered_street: 'Bole Road',
    });
  });

  it('shows an empty Display Name when none is set, not the Legal Name', async () => {
    getBankProfile.mockResolvedValue({ data: { ...profile, bank_name: 'Demo Bank' } });
    await renderTab();

    expect(screen.getByLabelText(/Display Name/)).toHaveValue('');
  });

  it('lets the Display Name be cleared to empty and sends it empty', async () => {
    await renderTab();
    const input = screen.getByLabelText(/Display Name/);
    fireEvent.change(input, { target: { value: '' } });

    expect(input).toHaveValue('');
    save();
    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    expect(updateBankProfile.mock.calls[0]?.[0]).toMatchObject({ brand_name: '' });
  });

  it('blocks a website that uses a scheme other than http or https', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Website URL/), { target: { value: 'javascript:alert.com' } });
    save();

    expect(await screen.findByText('Enter a valid website, e.g. https://www.example.com.')).toBeInTheDocument();
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('saves with the Display Name and Website left empty', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Display Name/), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Website URL/), { target: { value: '' } });
    save();

    await waitFor(() => expect(updateBankProfile).toHaveBeenCalledTimes(1));
    expect(updateBankProfile.mock.calls[0]?.[0]).toMatchObject({ brand_name: '', website: '' });
  });

  it('shows a length message the API sends under its field', async () => {
    updateBankProfile.mockRejectedValue(
      Object.assign(new Error('failed'), { responseData: { details: { registered_street: 'Street address must be 2-140 characters.' } } }),
    );
    await renderTab();
    save();

    expect(await screen.findByText('Street address must be 2-140 characters.')).toBeInTheDocument();
  });
});

describe('OrganizationManagementTab messages under the fields (A2C-601)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBankProfile.mockResolvedValue({ data: { ...profile, registered_postal_code: '1000', website: 'https://demo.bank' } });
    updateBankProfile.mockResolvedValue({ data: { message: 'ok' } });
  });

  const save = () => fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

  it('blocks a postal code with letters, with the message under the field and no request', async () => {
    await renderTab();
    const input = screen.getByLabelText(/Postal code/);
    fireEvent.change(input, { target: { value: '12AB' } });
    save();

    expect(await screen.findByText('Postal code must be 4–6 digits.')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('blocks a postal code that is empty', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Postal code/), { target: { value: '' } });
    save();

    expect(await screen.findByText('Postal code is required.')).toBeInTheDocument();
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('blocks a website that is not an address', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Website URL/), { target: { value: 'abc' } });
    save();

    expect(await screen.findByText('Enter a valid website, e.g. https://www.example.com.')).toBeInTheDocument();
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('asks for a Region and a Zone when they are empty', async () => {
    getBankProfile.mockResolvedValue({ data: { ...profile, registered_region: '', registered_zone: '' } });
    await renderTab();
    save();

    expect(await screen.findByText('Region is required.')).toBeInTheDocument();
    expect(screen.getByText('Zone is required.')).toBeInTheDocument();
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('shows every wrong field its own message, with one summary toast', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Legal Name/), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText(/Postal code/), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText(/Website URL/), { target: { value: 'abc' } });
    save();

    expect(await screen.findByText('Legal entity name must be 2–140 characters.')).toBeInTheDocument();
    expect(screen.getByText('Postal code must be 4–6 digits.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid website, e.g. https://www.example.com.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
  });

  it('shows the registration number message with the others, under one summary toast', async () => {
    await renderTab();
    fireEvent.change(screen.getByPlaceholderText('0012345678'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText(/Postal code/), { target: { value: '12' } });
    save();

    expect(await screen.findByText('Postal code must be 4–6 digits.')).toBeInTheDocument();
    expect(screen.getByText('Tax registration number must be 9–10 digits, with no spaces or special characters.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('clears a field\'s message as soon as it is edited', async () => {
    await renderTab();
    const input = screen.getByLabelText(/Postal code/);
    fireEvent.change(input, { target: { value: '12' } });
    save();
    expect(await screen.findByText('Postal code must be 4–6 digits.')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '1234' } });

    expect(screen.queryByText('Postal code must be 4–6 digits.')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('puts an error the API sends under the right field, in plain words, with one summary toast', async () => {
    updateBankProfile.mockRejectedValue(
      Object.assign(new Error('Validation failed'), {
        responseData: { details: { registered_postal_code: 'Postal code must be 4–6 digits.', website: 'Enter a valid website, e.g. https://www.example.com.' } },
      }),
    );
    await renderTab();
    save();

    expect(await screen.findByText('Postal code must be 4–6 digits.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Postal code/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a valid website, e.g. https://www.example.com.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(screen.queryByText(/String should match/)).not.toBeInTheDocument();
  });

  it('shows a registration number that is already in use as a toast, not under a field', async () => {
    updateBankProfile.mockRejectedValue(new Error('This registration number is already in use.'));
    const input = await renderTab();
    fireEvent.change(input, { target: { value: '9876543210' } });
    save();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This registration number is already in use.'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('saves valid changes and clears every message', async () => {
    await renderTab();
    fireEvent.change(screen.getByLabelText(/Postal code/), { target: { value: '12' } });
    save();
    expect(await screen.findByText('Postal code must be 4–6 digits.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Postal code/), { target: { value: '1234' } });
    save();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Organization profile updated successfully'));
    expect(updateBankProfile).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Postal code must be 4–6 digits.')).not.toBeInTheDocument();
  });
});

describe('OrganizationManagementTab registration number digits (A2C-597)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBankProfile.mockResolvedValue({ data: { ...profile } });
    updateBankProfile.mockResolvedValue({ data: { message: 'ok' } });
  });

  it('keeps only the digits of what is typed', async () => {
    const input = await renderTab();
    fireEvent.change(input, { target: { value: 'AB-12345 6789' } });

    expect(input).toHaveValue('123456789');
  });

  it('shows the message under the field and does not save a short number', async () => {
    const input = await renderTab();
    fireEvent.change(input, { target: { value: '12345678' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tax registration number must be 9–10 digits, with no spaces or special characters.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(updateBankProfile).not.toHaveBeenCalled();
  });

  it('shows the API field error under the field, and clears it on edit', async () => {
    updateBankProfile.mockRejectedValue(
      Object.assign(new Error('failed'), { responseData: { details: { bank_code: 'Tax registration number must be 9–10 digits, with no spaces or special characters.' } } }),
    );
    const input = await renderTab();
    fireEvent.change(input, { target: { value: '9876543210' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Save Change/ })[0]!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tax registration number must be 9–10 digits, with no spaces or special characters.');

    fireEvent.change(input, { target: { value: '987654321' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
