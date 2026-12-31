'use client';
import { useTranslations } from 'next-intl';
import {
  clearOnboardingErrors,
  saveOrgContacts,
  selectBankProfile,
  selectOnboardingMutationError,
  selectOnboardingMutationSource,
  selectOnboardingMutationStatus,
} from '@/features/seller/store/onboardingSlice';
import type { BankProfile } from '@/features/seller/api/onboarding.service';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { PHONE_NUMBER_ERROR, isValidLocalPhone, splitPhoneNumber, toLocalPhoneDigits } from '@/lib/validation/phone';
import { Check, Loader2, UserCheck } from 'lucide-react';
import { useState } from 'react';

interface ContactFormState {
  groName: string;
  groCode: string;
  groMobile: string;
  opsName: string;
  opsCode: string;
  opsMobile: string;
}

// The profile holds E.164 numbers; the form edits the dial code and local digits separately.
function toFormState(profile?: BankProfile | null): ContactFormState {
  const gro = splitPhoneNumber(profile?.gro_mobile ?? '');
  const ops = splitPhoneNumber(profile?.ops_mobile ?? '');
  return {
    groName: profile?.gro_name ?? '',
    groCode: gro.countryCode,
    groMobile: gro.localDigits,
    opsName: profile?.ops_name ?? '',
    opsCode: ops.countryCode,
    opsMobile: ops.localDigits,
  };
}

interface OrganizationContactsCardProps {
  profile?: BankProfile | null;
}

export function OrganizationContactsCard({ profile }: OrganizationContactsCardProps = {}) {
  const tx = useTranslations('app');
  const phoneCountries = usePhoneCountries();
  const dispatch = useAppDispatch();
  const mutationStatus = useAppSelector(selectOnboardingMutationStatus);
  const mutationErrorRaw = useAppSelector(selectOnboardingMutationError);
  const mutationSource = useAppSelector(selectOnboardingMutationSource);
  const storeProfile = useAppSelector(selectBankProfile);
  const currentProfile = profile ?? storeProfile;

  const [prevProfile, setPrevProfile] = useState(currentProfile);
  const [form, setForm] = useState<ContactFormState>(() => toFormState(currentProfile));
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(() =>
    Boolean(currentProfile?.org_grievance_updated || (currentProfile?.gro_name && currentProfile?.gro_mobile))
  );

  const [isDirty, setIsDirty] = useState(false);

  const prevContactSignature = prevProfile
    ? `${prevProfile.gro_name}:${prevProfile.gro_mobile}:${prevProfile.ops_name}:${prevProfile.ops_mobile}:${prevProfile.org_grievance_updated}`
    : null;
  const currentContactSignature = currentProfile
    ? `${currentProfile.gro_name}:${currentProfile.gro_mobile}:${currentProfile.ops_name}:${currentProfile.ops_mobile}:${currentProfile.org_grievance_updated}`
    : null;

  if (currentContactSignature !== prevContactSignature) {
    setPrevProfile(currentProfile);
    if (!isDirty) {
      setForm(toFormState(currentProfile));
      setIsSaved(Boolean(currentProfile?.org_grievance_updated || (currentProfile?.gro_name && currentProfile?.gro_mobile)));
    }
  }

  const handleInputChange = (field: keyof ContactFormState, value: string) => {
    setIsDirty(true);
    setForm((current) => ({ ...current, [field]: value }));
    setIsSaved(false);
    setLocalError(null);
  };

  // handleSave drives saveOrgContacts, so this card owns errors from contacts —
  // but not the document card's upload.
  const isOwnMutation = mutationSource === 'contacts';
  const mutationError = isOwnMutation ? mutationErrorRaw : null;

  const handleSave = async () => {
    if (!form.groName.trim() || !form.groMobile.trim() || !form.opsName.trim() || !form.opsMobile.trim()) {
      setLocalError('Please fill in all contact fields.');
      setIsSaved(false);
      return;
    }

    if (!isValidLocalPhone(form.groMobile, form.groCode) || !isValidLocalPhone(form.opsMobile, form.opsCode)) {
      setLocalError(PHONE_NUMBER_ERROR);
      setIsSaved(false);
      return;
    }

    setLocalError(null);
    setIsSaved(false);
    dispatch(clearOnboardingErrors());

    const result = await dispatch(
      saveOrgContacts({
        gro_name: form.groName.trim(),
        gro_mobile: `${form.groCode}${form.groMobile}`,
        ops_name: form.opsName.trim(),
        ops_mobile: `${form.opsCode}${form.opsMobile}`,
      })
    );

    if (saveOrgContacts.fulfilled.match(result)) {
      setIsDirty(false);
      setIsSaved(true);
    }
  };

  const isSaving = mutationStatus === 'loading' && isOwnMutation;

  return (
    <div className="flex h-full w-full flex-col rounded-xl border border-line-soft bg-white shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="flex items-center gap-4 border-b border-gray-200 p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <UserCheck size={20} />
        </div>
        <div>
          <h2 className="text-[16px] font-bold text-gray-900">{tx('organizationContacts')}</h2>
          <p className="text-[14px] text-gray-500">{tx('saveYourGroAndOperationsContactDetails')}</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex-1 space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[14px] font-bold text-gray-900">{tx('grievanceRedressalOfficerGro')}</label>
              <input
                type="text"
                placeholder={tx('enterFullName')}
                value={form.groName}
                onChange={(event) => handleInputChange('groName', event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[14px] font-bold text-gray-900">{tx('mobileNo')}</label>
              <div className="flex gap-3">
                <CountryCodeSelect
                  value={form.groCode}
                  onChange={(code) => handleInputChange('groCode', code)}
                  options={phoneCountries}
                  showChevron
                  triggerClassName="flex w-[100px] items-center justify-between gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder={tx('enterPhoneNumber')}
                  value={form.groMobile}
                  onChange={(event) => handleInputChange('groMobile', toLocalPhoneDigits(event.target.value, form.groCode))}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[14px] font-bold text-gray-900">{tx('operationsContact')}</label>
              <input
                type="text"
                placeholder={tx('enterFullName')}
                value={form.opsName}
                onChange={(event) => handleInputChange('opsName', event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[14px] font-bold text-gray-900">{tx('mobileNo')}</label>
              <div className="flex gap-3">
                <CountryCodeSelect
                  value={form.opsCode}
                  onChange={(code) => handleInputChange('opsCode', code)}
                  options={phoneCountries}
                  showChevron
                  triggerClassName="flex w-[100px] items-center justify-between gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder={tx('enterPhoneNumber')}
                  value={form.opsMobile}
                  onChange={(event) => handleInputChange('opsMobile', toLocalPhoneDigits(event.target.value, form.opsCode))}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-[14px] transition-all focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-gray-200 pt-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-2 rounded-lg bg-brand-green px-5 py-2.5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-brand-green-dark disabled:cursor-not-allowed disabled:opacity-80"
            >
              {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.5} />}
              <span>{isSaving ? tx('saving') : tx('saveContactAndKyc')}</span>
            </button>
            {isSaved ? (
              <div className="flex items-center gap-2 text-[14px] font-bold text-brand-green">
                <div className="h-2 w-2 rounded-full bg-brand-green" />
                {tx('contactsSaved')}
              </div>
            ) : null}
            {localError || mutationError ? (
              <div className="text-[14px] font-medium text-red-500">
                {localError ?? mutationError}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
