'use client';

import { PHONE_NUMBER_ERROR } from '@/lib/validation/phone';
import { ContactDetailsSection, type ContactFields } from '@/features/seller/components/register/ContactDetailsSection';
import { OrganisationSection, type OrganisationFields } from '@/features/seller/components/register/OrganisationSection';
import { RegisteredAddressSection, type RegisteredAddressFields } from '@/features/seller/components/register/RegisteredAddressSection';
import { RegisterFooterCard } from '@/features/seller/components/register/RegisterFooterCard';
import { RegisterHeaderCard } from '@/features/seller/components/register/RegisterHeaderCard';
import { performGlobalLogout } from '@/features/auth/logout';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectAuthStatus, selectUser } from '@/features/auth/store/authSlice';
import {
  registerBank,
  selectOnboardingRegistrationError,
  selectOnboardingRegistrationFieldErrors,
  selectOnboardingRegistrationStatus,
} from '@/features/seller/store/onboardingSlice';
// eslint-disable-next-line boundaries/dependencies -- the account's own email and phone come from the shared profile API
import { getUserProfile } from '@/features/auth/api/authApi';
import { logger } from '@/lib/logger';
import { splitPhoneNumber } from '@/lib/validation/phone';
import { TAX_REGISTRATION_NUMBER_ERROR, isValidTaxRegistrationNumber } from '@/lib/validation/taxRegistration';
import { validateOrganisationFields } from '@/features/seller/utils/organisation-fields';
import { toast } from '@/lib/toast';
import type { AppDispatch } from '@/store';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();

  const registrationStatus = useSelector(selectOnboardingRegistrationStatus);
  const registrationError = useSelector(selectOnboardingRegistrationError);
  const registrationFieldErrors = useSelector(selectOnboardingRegistrationFieldErrors);
  const user = useSelector(selectUser);
  const authStatus = useSelector(selectAuthStatus);

  // Mirror of the dashboard's onboarding gate: a bank_admin whose bank is
  // already provisioned (bankId set) has no reason to be here, so bounce them
  // to the dashboard once auth has resolved.
  const authResolved = authStatus === 'succeeded' || authStatus === 'failed';
  const alreadyProvisioned = user?.kind === 'bank_admin' && !!user.bankId;

  const [isAgreed, setIsAgreed] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  useEffect(() => {
    if (authResolved && alreadyProvisioned) {
      router.replace('/dashboard');
    }
  }, [authResolved, alreadyProvisioned, router]);

  const [orgFields, setOrgFields] = useState<OrganisationFields>({
    bank_name: '',
    brand_name: '',
    entity_type: '',
    bank_code: '',
  });

  const [addressFields, setAddressFields] = useState<RegisteredAddressFields>({
    registered_street: '',
    registered_kebele_village: '',
    registered_woreda_district: '',
    registered_zone: '',
    registered_region: '',
    registered_country: 'Ethiopia',
    registered_postal_code: '',
    website: '',
  });

  const [contactFields, setContactFields] = useState<ContactFields>({
    registered_email: '',
    registered_phone: '',
  });
  const [isPhoneValid, setIsPhoneValid] = useState(false);

  // Work email and phone are the ones the account was created with. They are filled in
  // from the profile and not editable; one the account does not have (a signup without
  // an email, or without a phone) is left for the person to enter.
  const [accountContact, setAccountContact] = useState<{ email: string; phone: string } | null>(null);
  const [isAccountLoading, setIsAccountLoading] = useState(true);

  useEffect(() => {
    if (!authResolved || alreadyProvisioned) return;
    let cancelled = false;
    getUserProfile()
      .then((profile) => {
        if (cancelled) return;
        const email = profile.personal_information.email_address?.trim() ?? '';
        const phone = profile.personal_information.phone_number?.trim() ?? '';
        setAccountContact({ email, phone });
        setContactFields((prev) => ({
          registered_email: email || prev.registered_email,
          registered_phone: phone ? `${splitPhoneNumber(phone).countryCode}${splitPhoneNumber(phone).localDigits}` : prev.registered_phone,
        }));
      })
      .catch((error) => {
        // Not fatal: the fields stay editable, and the API checks what is sent.
        logger.error('getUserProfile failed on registration', { error });
      })
      .finally(() => {
        if (!cancelled) setIsAccountLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authResolved, alreadyProvisioned]);

  const lockedEmail = Boolean(accountContact?.email);
  const lockedPhone = Boolean(accountContact?.phone);

  const isLoading = registrationStatus === 'loading';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    // A phone number that comes from the account is not re-checked here.
    if (!lockedPhone && !isPhoneValid) {
      toast.error(PHONE_NUMBER_ERROR);
      return;
    }
    if (!isValidTaxRegistrationNumber(orgFields.bank_code)) {
      toast.error(TAX_REGISTRATION_NUMBER_ERROR);
      return;
    }
    // The same rules the API enforces. The messages are already under the fields.
    const lengthErrors = validateOrganisationFields({
      bank_name: orgFields.bank_name,
      brand_name: orgFields.brand_name,
      entity_type: orgFields.entity_type,
      registered_street: addressFields.registered_street,
      registered_postal_code: addressFields.registered_postal_code,
      website: addressFields.website,
    });
    if (Object.keys(lengthErrors).length > 0) {
      toast.error('Please correct the highlighted fields.');
      return;
    }
    const result = await dispatch(registerBank({
      ...orgFields,
      ...addressFields,
      ...contactFields,
      bank_name: orgFields.bank_name.trim(),
      brand_name: orgFields.brand_name.trim(),
      entity_type: orgFields.entity_type.trim(),
      bank_code: orgFields.bank_code.trim(),
      registered_street: addressFields.registered_street.trim(),
      registered_postal_code: addressFields.registered_postal_code.trim(),
      website: addressFields.website.trim() || null,
    }));
    if (registerBank.fulfilled.match(result)) {
      const message = (result.payload as { message?: string } | undefined)?.message;
      toast.success(message || 'Bank registered successfully.');
      router.push('/dashboard');
    } else if (registerBank.rejected.match(result)) {
      const msg = result.payload?.message ?? '';
      if (msg.toLowerCase().includes('already associated')) {
        router.push('/dashboard');
      }
    }
  };

  // Don't flash the registration form while we resolve auth or redirect an
  // already-provisioned admin away.
  if (!authResolved || alreadyProvisioned) {
    return null;
  }

  // The API's message for each field it refused goes under that field, in its own plain words.
  const parsedErrors: Record<string, string> = { ...registrationFieldErrors };
  if (registrationError && Object.keys(registrationFieldErrors).length === 0) {
    const KNOWN_FIELDS = [
      'Bank Name', 'Bank Code', 'Brand Name', 'Entity Type',
      'Registered Street', 'Registered Kebele Village', 'Registered Woreda District',
      'Registered Zone', 'Registered Region', 'Registered Country',
      'Registered Postal Code', 'Registered Email', 'Registered Phone', 'Website',
    ];
    const fieldPattern = KNOWN_FIELDS.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`(${fieldPattern}):\\s*(.*?)(?=(?:\\.\\s*(?:${fieldPattern}):)|\\.?$)`, 'gs');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(registrationError)) !== null) {
      const field = match[1]?.trim();
      const rawMsg = match[2]?.trim();
      if (!field || !rawMsg) continue;
      const errorMsg = rawMsg.replace(/^Value error,\s*/i, '').replace(/\.$/, '');

      switch (field) {
        case 'Bank Name': parsedErrors.bank_name = errorMsg; break;
        case 'Bank Code': parsedErrors.bank_code = errorMsg; break;
        case 'Brand Name': parsedErrors.brand_name = errorMsg; break;
        case 'Entity Type': parsedErrors.entity_type = errorMsg; break;
        case 'Registered Street': parsedErrors.registered_street = errorMsg; break;
        case 'Registered Kebele Village': parsedErrors.registered_kebele_village = errorMsg; break;
        case 'Registered Woreda District': parsedErrors.registered_woreda_district = errorMsg; break;
        case 'Registered Zone': parsedErrors.registered_zone = errorMsg; break;
        case 'Registered Region': parsedErrors.registered_region = errorMsg; break;
        case 'Registered Country': parsedErrors.registered_country = errorMsg; break;
        case 'Registered Postal Code': parsedErrors.registered_postal_code = errorMsg; break;
        case 'Registered Email': parsedErrors.registered_email = errorMsg; break;
        case 'Registered Phone': parsedErrors.registered_phone = errorMsg; break;
        case 'Website': parsedErrors.website = errorMsg; break;
      }
    }

    if (Object.keys(parsedErrors).length === 0) {
      parsedErrors.global = registrationError;
    }
  }

  return (
    <div className="flex-1 w-full flex flex-col bg-[#F8F9FA]">
      <div className="max-w-5xl mx-auto w-full pb-12 pt-8 px-4 sm:px-6">
        {/* Not a <Link> to /login/bank-admin. Everyone who reaches this page is a
            signed-in bank_admin — the only ways in are the /login/bank-admin portal and the
            dashboard's onboarding gate — and proxy.ts bounces an authenticated
            visitor off every /login route to their home route, which the gate then
            bounces straight back here. The link therefore looked inert. Leaving
            the session is the only way out, so this signs out and lands on the
            /login role chooser (see LOGIN_ROUTE in auth/rbac.ts). */}
        <button
          type="button"
          onClick={() => void performGlobalLogout(dispatch)}
          className="inline-flex items-center text-[14px] font-semibold text-[#4B5563] hover:text-[#1F2937] transition-colors mb-4 cursor-pointer"
        >
          <ArrowLeft size={16} className="mr-1.5" />
          Back to Sign In
        </button>

        <form onSubmit={handleSubmit} className="space-y-6">
          <RegisterHeaderCard />
          <OrganisationSection
            fields={orgFields}
            onChange={(partial) => setOrgFields((prev) => ({ ...prev, ...partial }))}
            errors={parsedErrors}
            submitAttempted={submitAttempted}
          />
          <RegisteredAddressSection
            fields={addressFields}
            onChange={(partial) => setAddressFields((prev) => ({ ...prev, ...partial }))}
            errors={parsedErrors}
            submitAttempted={submitAttempted}
          />
          <ContactDetailsSection
            fields={contactFields}
            onChange={(partial) => setContactFields((prev) => ({ ...prev, ...partial }))}
            lockedEmail={lockedEmail}
            lockedPhone={lockedPhone}
            isLoading={isAccountLoading}
            isAgreed={isAgreed}
            setIsAgreed={setIsAgreed}
            errors={parsedErrors}
            onPhoneValidityChange={setIsPhoneValid}
          />
          {parsedErrors.global && (
            <p className="text-sm text-red-600 px-1">{parsedErrors.global}</p>
          )}
          <RegisterFooterCard
            isLoading={isLoading}
            isAgreed={isAgreed}
            onBack={() => router.back()}
          />
        </form>
      </div>
    </div>
  );
}
