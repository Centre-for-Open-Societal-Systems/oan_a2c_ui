'use client';

import {
    clearOnboardingErrors, registerSeller,
    selectOnboardingRegistrationError,
    selectOnboardingRegistrationFieldErrors,
    selectOnboardingRegistrationStatus
} from '@/features/seller/store/onboardingSlice';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { PHONE_NUMBER_ERROR, isValidLocalPhone, toLocalPhoneDigits } from '@/lib/validation/phone';
import {
  PASSWORDS_DO_NOT_MATCH_ERROR,
  registerSellerFormSchema,
  registerSellerSchema,
} from '@/lib/api/api.schemas';
import { blockPasteProps } from '@/lib/blockPaste';
import { EMAIL_MAX_LENGTH } from '@/lib/validation/email';
import { PERSON_NAME_MAX_LENGTH } from '@/lib/validation/personName';
import { toast } from '@/lib/toast';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { ArrowRight, Eye, EyeOff, Info, Lock, Mail, User } from 'lucide-react';
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function CreateAccountForm() {
  const phoneCountries = usePhoneCountries();
  const router = useRouter();
  const t = useTranslations('bankSignup');
  const tShell = useTranslations('shell');
  const tLogin = useTranslations('login');
  const tFarmer = useTranslations('farmerSignup');
  const tSet = useTranslations('setPassword');
  const known = useKnownText();
  const dispatch = useAppDispatch();
  const registrationStatus = useAppSelector(selectOnboardingRegistrationStatus);
  const registrationError = useAppSelector(selectOnboardingRegistrationError);
  const registrationFieldErrors = useAppSelector(selectOnboardingRegistrationFieldErrors);

  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('+251');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  // Which field a local validation failure belongs to, so it shows beside that input.
  const [localFieldErrors, setLocalFieldErrors] = useState<Record<string, string>>({});

  // Server messages the user has since edited past; a new submit starts over.
  const [editedFields, setEditedFields] = useState<Record<string, boolean>>({});
  const markEdited = (field: 'full_name' | 'email') => {
    setEditedFields((edited) => ({ ...edited, [field]: true }));
    setLocalFieldErrors(({ [field]: _cleared, ...rest }) => rest);
  };

  const handleRegisterSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    setLocalFieldErrors({});
    setEditedFields({});
    dispatch(clearOnboardingErrors());

    if (!isValidLocalPhone(phoneNumber, countryCode)) {
      setLocalError(PHONE_NUMBER_ERROR);
      return;
    }

    const fullMobileNumber = `${countryCode}${phoneNumber}`;

    const validationResult = registerSellerFormSchema.safeParse({
      email,
      full_name: fullName,
      password,
      confirm_password: confirmPassword,
      phone_number: fullMobileNumber,
    });

    if (!validationResult.success) {
      const firstIssue = validationResult.error.issues[0];
      const field = firstIssue?.path[0];
      if (field === 'full_name' || field === 'email') {
        setLocalFieldErrors({ [field]: firstIssue?.message ?? 'Invalid value.' });
      } else {
        setLocalError(firstIssue?.message ?? 'Invalid registration details.');
      }
      return;
    }

    // Parsing with the payload schema drops the form-only confirm_password.
    const result = await dispatch(registerSeller(registerSellerSchema.parse(validationResult.data)));

    if (registerSeller.fulfilled.match(result)) {
      const successMsg =
        (result.payload as { message?: string } | undefined)?.message ??
        'Account registered successfully. You may now login.';
      toast.success(known(successMsg));
      router.push('/login/bank-admin');
    }
  };

  const isLoading = registrationStatus === 'loading';
  const fullNameError = localFieldErrors.full_name ?? (editedFields.full_name ? undefined : registrationFieldErrors.full_name);
  const emailError = localFieldErrors.email ?? (editedFields.email ? undefined : registrationFieldErrors.email);
  // A server message that names one of these fields is shown beside it; what it
  // says about any other field still goes in the banner.
  const { full_name: serverNameError, email: serverEmailError, ...otherServerErrors } = registrationFieldErrors;
  const serverBanner =
    serverNameError || serverEmailError ? Object.values(otherServerErrors).join(' ') || null : registrationError;
  const displayError = localError || (localFieldErrors.full_name || localFieldErrors.email ? null : serverBanner);
  const isPasswordMismatch = localError === PASSWORDS_DO_NOT_MATCH_ERROR;

  return (
    <div className="max-w-[420px] mx-auto w-full flex-grow flex flex-col justify-center">
      <div className="text-center mb-8">
        <h2 className="text-[32px] font-extrabold text-gray-900 mb-3 tracking-tight">{tShell('createAccount')}</h2>
        <p className="text-gray-500 text-[15px] font-medium leading-relaxed px-4">
          {t('intro')}
        </p>
      </div>

      {displayError && (
        <ErrorAlert id="create-account-error" className="mb-4">
          {known(displayError)}
        </ErrorAlert>
      )}

      {/* Form Fields */}
      <form className="space-y-4 mb-6" onSubmit={handleRegisterSubmit} autoComplete="off">
        {/* Full name */}
        <div>
          <label className="block text-[14px] font-bold text-gray-700 mb-1.5">
            {t('fullName')} <span className="text-red-500">*</span>
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3 text-gray-400">
              <User className="w-4 h-4" />
            </div>
            <input
              type="text"
              autoComplete="off"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                markEdited('full_name');
              }}
              maxLength={PERSON_NAME_MAX_LENGTH}
              aria-invalid={!!fullNameError}
              aria-describedby={fullNameError ? 'create-account-full-name-error' : undefined}
              placeholder={t('namePlaceholder')}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-green focus:border-brand-green text-sm text-gray-900 transition-colors"
              required
            />
          </div>
          {fullNameError && (
            <p id="create-account-full-name-error" role="alert" className="mt-1.5 text-xs font-medium text-red-600">{known(fullNameError)}</p>
          )}
        </div>

        {/* Mobile number */}
        <div>
          <label className="block text-[14px] font-bold text-gray-700 mb-1.5">
            {t('mobile')} <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2">
            <CountryCodeSelect
              value={countryCode}
              onChange={setCountryCode}
              options={phoneCountries}
              showChevron
              triggerClassName="flex items-center justify-between gap-2 w-[100px] shrink-0 bg-white border border-gray-200 rounded-xl pl-4 pr-3 py-2.5 text-sm text-gray-600 focus:outline-none focus:ring-1 focus:ring-brand-green focus:border-brand-green transition-colors cursor-pointer"
            />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(toLocalPhoneDigits(e.target.value, countryCode))}
              placeholder={tFarmer('phonePlaceholder')}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-green focus:border-brand-green text-sm text-gray-900 transition-colors"
              required
            />
          </div>
        </div>

        {/* Email ID */}
        <div>
          <label className="block text-[14px] font-bold text-gray-700 mb-1.5">
            {t('emailId')} <span className="text-red-500">*</span>
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3 text-gray-400">
              <Mail className="w-4 h-4" />
            </div>
            <input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                markEdited('email');
              }}
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? 'create-account-email-error' : undefined}
              placeholder={t('emailPlaceholder')}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-green focus:border-brand-green text-sm text-gray-900 transition-colors"
              required
            />
          </div>
          {emailError && (
            <p id="create-account-email-error" role="alert" className="mt-1.5 text-xs font-medium text-red-600">{known(emailError)}</p>
          )}
        </div>

        {/* Password */}
        <div>
          <label htmlFor="create-account-password" className="block text-[14px] font-bold text-gray-700 mb-1.5">
            {tLogin('password')} <span className="text-red-500">*</span>
          </label>
          <div className="relative flex items-center mb-1.5">
            <div className="absolute left-3 text-gray-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="create-account-password"
              type={isPasswordVisible ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-green focus:border-brand-green text-sm text-gray-900 transition-colors"
              required
            />
            <button
              type="button"
              onClick={() => setIsPasswordVisible(!isPasswordVisible)}
              aria-label={isPasswordVisible ? tSet('hide') : tSet('show')}
              className="absolute right-3 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              {isPasswordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[12px] text-gray-500 font-medium">
            <Info className="w-3.5 h-3.5 text-teal-600" />
            {t('passwordHint')}
          </div>
        </div>

        {/* Confirm Password */}
        <div>
          <label htmlFor="create-account-confirm-password" className="block text-[14px] font-bold text-gray-700 mb-1.5">
            {tFarmer('confirmPassword')} <span className="text-red-500">*</span>
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3 text-gray-400">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="create-account-confirm-password"
              type={isConfirmVisible ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              {...blockPasteProps}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (isPasswordMismatch) setLocalError(null);
              }}
              aria-invalid={isPasswordMismatch ? true : undefined}
              aria-describedby={isPasswordMismatch ? 'create-account-error' : undefined}
              placeholder="••••••••"
              className={`w-full pl-9 pr-10 py-2.5 border rounded-xl focus:outline-none focus:ring-1 text-sm text-gray-900 transition-colors ${
                isPasswordMismatch
                  ? 'border-red-500 dark:border-red-400 focus:ring-red-500 focus:border-red-500'
                  : 'border-gray-200 focus:ring-brand-green focus:border-brand-green'
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setIsConfirmVisible(!isConfirmVisible)}
              aria-label={isConfirmVisible ? t('hideConfirm') : t('showConfirm')}
              className="absolute right-3 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              {isConfirmVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-brand-green hover:bg-brand-green text-white text-base font-bold py-3.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 group shadow-sm disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer mt-6"
        >
          {isLoading ? t('registering') : t('submit')}
          {!isLoading && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
        </button>
      </form>
    </div>
  );
}
