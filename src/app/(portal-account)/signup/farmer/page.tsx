'use client';

import { PortalShell } from '@/app/(portal-account)/components/PortalShell';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import { usePhoneCountries } from '@/hooks/usePhoneCountries';
import { fetchApi, ApiError, extractFieldErrors } from '@/lib/api/fetchApi';
import { Lock, Mail, User } from 'lucide-react';
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Spinner } from '@/components/ui/Loader';
import { PasswordRequirements } from '@/components/ui/PasswordRequirements';
import { registerSellerFormSchema } from '@/lib/api/api.schemas';
import { blockPasteProps } from '@/lib/blockPaste';
import { EMAIL_MAX_LENGTH } from '@/lib/validation/email';
import { PERSON_NAME_MAX_LENGTH } from '@/lib/validation/personName';
import { PHONE_NUMBER_ERROR, isValidLocalPhone, toLocalPhoneDigits } from '@/lib/validation/phone';

export default function FarmerSignupPage() {
  const phoneCountries = usePhoneCountries();
  const t = useTranslations('farmerSignup');
  const tShell = useTranslations('shell');
  const tLogin = useTranslations('login');
  const known = useKnownText();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+251');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSignUpSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFieldErrors({});

    if (!isValidLocalPhone(phoneNumber, countryCode)) {
      setError(PHONE_NUMBER_ERROR);
      return;
    }

    // The same schema as the bank sign-up, which posts to the same endpoint.
    const parsed = registerSellerFormSchema.safeParse({
      full_name: fullName,
      email: email.trim(),
      phone_number: `${countryCode}${phoneNumber}`,
      password,
      confirm_password: confirmPassword,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      if (field === 'full_name' || field === 'email') {
        setError(null);
        setFieldErrors({ [field]: issue?.message ?? 'Invalid value.' });
      } else {
        setError(issue?.message ?? 'Invalid registration details.');
      }
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      // The phone number is kept — the consent webhook matches a farmer profile to
      // this account by mobile_no — but the email is the credential. Registering
      // without one is rejected by the backend: there is nothing to sign in with.
      const fullPhone = `${countryCode}${phoneNumber}`;
      const response = await fetchApi('v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone_number: fullPhone,
          password: password,
          role: 'A2C Farmer'
        }),
      });

      if (response.data && response.data.already_exists) {
        setError(response.data.message || 'Account already exists. Please log in.');
      } else {
        setIsSuccess(true);
      }
    } catch (e) {
      const fromServer = extractFieldErrors(e);
      if (fromServer.full_name || fromServer.email) {
        // Shown beside the field they name; anything said about another field
        // still needs the banner.
        const { full_name: _name, email: _email, ...others } = fromServer;
        setFieldErrors(fromServer);
        setError(Object.values(others).join(' ') || null);
      } else if (e instanceof ApiError || e instanceof Error) {
        setError(e.message);
      } else {
        setError('Registration failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PortalShell badge="Farmer Portal" backHref="/login/farmer">
      <div className="max-w-[460px] mx-auto w-full flex-grow flex flex-col justify-center">

        <div className="text-center mb-8">
          <h2 className="text-4xl font-extrabold text-gray-900 mb-4 tracking-tight">{tShell('createAccount')}</h2>
          <p className="text-gray-500 text-lg font-medium leading-relaxed px-4">{t('intro')}</p>
        </div>

        {error && <ErrorAlert className="mb-6">{known(error)}</ErrorAlert>}

        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center space-y-6 animate-in fade-in zoom-in-95 duration-500">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center text-green-600 shadow-sm border border-green-200 mb-2">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">{t('createdTitle')}</h3>
              <p className="text-gray-500 font-medium">{t('createdBody')}</p>
            </div>
            <Link 
              href="/login/farmer"
              className="w-full bg-brand-green hover:bg-brand-green-dark text-white py-4 rounded-2xl font-extrabold text-[15px] transition-all transform active:scale-[0.98] shadow-sm flex items-center justify-center"
            >
              {t('proceed')}
            </Link>
          </div>
        ) : (
          /* Signup Form */
          <form className="space-y-5 mb-8" onSubmit={handleSignUpSubmit}>

            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-gray-700 flex items-center">
                {t('fullName')} <span className="text-red-500 ml-1">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"><User className="w-5 h-5" /></span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldErrors(({ full_name: _cleared, ...rest }) => rest);
                  }}
                  maxLength={PERSON_NAME_MAX_LENGTH}
                  aria-invalid={!!fieldErrors.full_name}
                  aria-describedby={fieldErrors.full_name ? 'farmer-signup-full-name-error' : undefined}
                  placeholder={t('fullName')}
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white border border-line-strong rounded-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle font-medium shadow-sm"
                />
              </div>
              {fieldErrors.full_name && (
                <p id="farmer-signup-full-name-error" role="alert" className="text-xs font-medium text-red-600">{known(fieldErrors.full_name)}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-gray-700 flex items-center">
                {t('email')} <span className="text-red-500 ml-1">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"><Mail className="w-5 h-5" /></span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFieldErrors(({ email: _cleared, ...rest }) => rest);
                  }}
                  maxLength={EMAIL_MAX_LENGTH}
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? 'farmer-signup-email-error' : undefined}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white border border-line-strong rounded-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle font-medium shadow-sm"
                />
              </div>
              {fieldErrors.email ? (
                <p id="farmer-signup-email-error" role="alert" className="text-xs font-medium text-red-600">{known(fieldErrors.email)}</p>
              ) : (
                <p className="text-[12px] text-gray-500 font-medium">
                  {t('emailHint')}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-gray-700 flex items-center">
                {t('phone')} <span className="text-red-500 ml-1">*</span>
              </label>
              <div className="flex shadow-sm">
                <CountryCodeSelect
                  value={countryCode}
                  onChange={(val) => setCountryCode(val)}
                  options={phoneCountries}
                  triggerClassName="flex items-center gap-2 px-3 py-3 bg-gray-50 border border-r-0 border-line-strong rounded-l-xl text-[14px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green font-medium cursor-pointer hover:bg-gray-100 min-w-[90px]"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(toLocalPhoneDigits(e.target.value, countryCode))}
                  placeholder={t('phonePlaceholder')}
                  required
                  className="w-full px-4 py-3 bg-white border border-line-strong rounded-r-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle font-medium"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-gray-700 flex items-center">
                {tLogin('password')} <span className="text-red-500 ml-1">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"><Lock className="w-5 h-5" /></span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white border border-line-strong rounded-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle font-medium shadow-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-gray-700 flex items-center">
                {t('confirmPassword')} <span className="text-red-500 ml-1">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"><Lock className="w-5 h-5" /></span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  {...blockPasteProps}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white border border-line-strong rounded-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle font-medium shadow-sm"
                />
              </div>
            </div>

            <PasswordRequirements password={password} />

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-brand-green hover:bg-brand-green-dark text-white py-4 rounded-2xl font-extrabold text-[15px] transition-all transform active:scale-[0.98] disabled:opacity-70 disabled:active:scale-100 flex justify-center items-center mt-4 shadow-sm"
            >
              {isLoading ? <Spinner size="sm" /> : tShell('createAccount')}
            </button>
          </form>
        )}

        {!isSuccess && (
          <p className="text-center text-gray-600 font-medium">
            {t('haveAccount')}{' '}
            <Link href="/login/farmer" className="text-brand-green hover:text-brand-green-dark font-bold">
              {t('logIn')}
            </Link>
          </p>
        )}

      </div>
    </PortalShell>
  );
}
