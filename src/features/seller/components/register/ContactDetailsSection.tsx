'use client';

import { useTranslations } from 'next-intl';
import { PHONE_NUMBER_ERROR, formatPhoneForDisplay, isValidLocalPhone, splitPhoneNumber, toLocalPhoneDigits } from '@/lib/validation/phone';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { useState } from 'react';
import { FormCard } from './FormCard';

export interface ContactFields {
  registered_email: string;
  registered_phone: string;
}

interface ContactDetailsSectionProps {
  fields: ContactFields;
  onChange: (fields: Partial<ContactFields>) => void;
  isAgreed: boolean;
  setIsAgreed: (agreed: boolean) => void;
  errors?: Record<string, string>;
  onPhoneValidityChange?: (isValid: boolean) => void;
  /** The email is the one the account was created with, so it is shown and not editable. */
  isEmailLocked?: boolean;
  /** Same for the phone number, shown with its country code. */
  isPhoneLocked?: boolean;
  /** The account's email and phone are still being fetched. */
  isLoading?: boolean;
}

export function ContactDetailsSection({
  fields,
  onChange,
  isAgreed,
  setIsAgreed,
  errors = {},
  onPhoneValidityChange,
  isEmailLocked = false,
  isPhoneLocked = false,
  isLoading = false,
}: ContactDetailsSectionProps) {
  const tx = useTranslations('app');
  const phoneCountries = usePhoneCountries();
  const initialPhone = splitPhoneNumber(fields.registered_phone);
  const [selectedPhoneCode, setSelectedPhoneCode] = useState(initialPhone.countryCode || '+251');
  // Keep local digits separate so switching the country code dropdown never
  // alters/appends to what the user already typed (Bug #27).
  const [localPhoneDigits, setLocalPhoneDigits] = useState(initialPhone.localDigits);
  const [isPhoneTouched, setIsPhoneTouched] = useState(false);
  const phoneLengthError =
    isPhoneTouched && localPhoneDigits.length > 0 && !isValidLocalPhone(localPhoneDigits, selectedPhoneCode)
      ? PHONE_NUMBER_ERROR
      : null;

  // Propagate the full number (code + digits) upstream whenever either changes.
  const propagatePhone = (code: string, digits: string) => {
    onChange({ registered_phone: digits ? `${code}${digits}` : '' });
    onPhoneValidityChange?.(isValidLocalPhone(digits, code));
  };

  const lockedFieldClass =
    'w-full px-3 py-2.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg text-[14px] text-[#6B7280] cursor-not-allowed';

  return (
    <FormCard title={tx('contactDetails')} bodyClassName="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <label htmlFor="register-work-email" className="text-[14px] font-semibold text-[#374151]">
            {tx('workEmail')} <span className="text-red-500">*</span>
          </label>
          <input
            id="register-work-email"
            type="email"
            autoComplete="off"
            value={fields.registered_email}
            onChange={(e) => onChange({ registered_email: e.target.value })}
            placeholder={isLoading ? tx('loadingAlt') : tx('enterEmailAddress')}
            disabled={isEmailLocked || isLoading}
            aria-invalid={errors.registered_email ? true : undefined}
            aria-describedby={errors.registered_email ? 'register-work-email-error' : undefined}
            className={
              isEmailLocked || isLoading
                ? lockedFieldClass
                : `w-full px-3 py-2.5 bg-white border ${errors.registered_email ? 'border-red-500' : 'border-[#D1D5DB]'} rounded-lg text-[14px] text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all placeholder:text-[#9CA3AF]`
            }
          />
          {errors.registered_email ? (
            <span id="register-work-email-error" className="text-[12px] text-red-500">{errors.registered_email}</span>
          ) : isEmailLocked ? (
            <span className="text-[12px] text-[#6B7280]">{tx('theEmailYouCreatedYourAccountWith')}</span>
          ) : (
            <span className="text-[12px] text-[#6B7280]">{tx('useYourWorkEmailThisWillBe')}</span>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-phone" className="text-[14px] font-semibold text-[#374151]">
            {tx('phone')} <span className="text-red-500">*</span>
          </label>
          {isPhoneLocked || isLoading ? (
            // The number as the account holds it, dial code first, so the whole of it is read out.
            <input
              id="register-phone"
              type="tel"
              value={isPhoneLocked ? formatPhoneForDisplay(fields.registered_phone) : ''}
              placeholder={isLoading ? tx('loadingAlt') : tx('enterPhoneNumber')}
              disabled
              aria-invalid={errors.registered_phone ? true : undefined}
              aria-describedby={errors.registered_phone ? 'register-phone-error' : undefined}
              className={lockedFieldClass}
            />
          ) : (
          <div className="flex space-x-3">
            <CountryCodeSelect
              value={selectedPhoneCode}
              onChange={(code) => {
                setSelectedPhoneCode(code);
                // Re-propagate with new code but keep digits untouched
                propagatePhone(code, localPhoneDigits);
              }}
              options={phoneCountries}
              showChevron
              triggerClassName="flex items-center justify-between gap-2 w-[100px] px-3 py-2.5 bg-white border border-[#D1D5DB] rounded-lg text-[14px] text-[#1F2937] focus:outline-none focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/20 transition-all cursor-pointer"
            />
            <input
              id="register-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              placeholder={tx('enterPhoneNumber')}
              aria-invalid={errors.registered_phone || phoneLengthError ? true : undefined}
              aria-describedby={errors.registered_phone || phoneLengthError ? 'register-phone-error' : undefined}
              value={localPhoneDigits}
              onChange={(e) => {
                const digits = toLocalPhoneDigits(e.target.value, selectedPhoneCode);
                setLocalPhoneDigits(digits);
                propagatePhone(selectedPhoneCode, digits);
              }}
              onBlur={() => setIsPhoneTouched(true)}
              className={`flex-1 px-3 py-2.5 bg-white border ${errors.registered_phone || phoneLengthError ? 'border-red-500' : 'border-[#D1D5DB]'} rounded-lg text-[14px] text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] transition-all placeholder:text-[#9CA3AF]`}
            />
          </div>
          )}
          {errors.registered_phone || phoneLengthError ? (
            <span id="register-phone-error" className="text-[12px] text-red-500 block mt-1">{errors.registered_phone || phoneLengthError}</span>
          ) : null}
        </div>
      </div>

      <div className="flex items-start space-x-3 pt-2">
        <div className="flex items-center h-5 mt-0.5">
          <input
            id="terms"
            type="checkbox"
            checked={isAgreed}
            onChange={(e) => setIsAgreed(e.target.checked)}
            className="w-4 h-4 border border-[#D1D5DB] rounded bg-white checked:bg-[#16A34A] checked:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/20 cursor-pointer accent-[#16A34A] transition-transform duration-200 ease-in-out hover:scale-110 active:scale-95"
          />
        </div>
        <label htmlFor="terms" className="text-[14px] text-[#4B5563] leading-relaxed cursor-pointer">
          {tx('iConfirmIAmAuthorisedToRegister')}{' '}
          <a href="#" className="text-[#16A34A] hover:underline font-medium">{tx('oanPrivacyPolicy')}</a>
          {tx('iUnderstandThatNetworkParticipationIsSubject')}{' '}
          <a href="#" className="text-[#16A34A] hover:underline font-medium">{tx('oanNetworkParticipationAgreement')}</a>
          {tx('whichIWillReviewAndAcceptBefore')}
        </label>
      </div>
    </FormCard>
  );
}
