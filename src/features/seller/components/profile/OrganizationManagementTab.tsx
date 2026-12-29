'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { onboardingService, type BankProfile } from '@/features/seller/api/onboarding.service';
import { ORG_TEXT_MAX_LENGTH, POSTAL_CODE_MAX_LENGTH } from '@/features/seller/constants/field-limits';
import {
  ORGANISATION_FIELDS,
  isOrganisationField,
  validateOrganisationFields,
  type OrganisationFieldErrors,
  type OrganisationTextField,
} from '@/features/seller/utils/organisation-fields';
import { extractFieldErrors } from '@/lib/api/fetchApi';
import {
  TAX_REGISTRATION_NUMBER_ERROR,
  isValidTaxRegistrationNumber,
  toTaxRegistrationDigits,
} from '@/lib/validation/taxRegistration';
import { logger } from '@/lib/logger';
import { formatPhoneForDisplay } from '@/lib/validation/phone';
import { toast } from '@/lib/toast';
import { cn, toProxiedFileUrl } from '@/lib/utils';
import { ArrowRight, Camera } from 'lucide-react';
import { LocationSelects, type LocationValue } from '@/components/ui/LocationSelects';
import { useEffect, useRef, useState } from 'react';

/** One short toast when fields are highlighted; the reasons are under the fields. */
const CORRECT_FIELDS_MESSAGE = 'Please correct the highlighted fields.';

const inputClass = (disabled: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-brand-green ${disabled ? 'border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed' : 'border-gray-300 bg-white text-gray-900'
  }`;

const NOT_PROVIDED = 'Not provided';

/** The phone as entered at registration, with its dial code; a foreign number is shown as stored. */
const formatRegisteredPhone = (value: string | null | undefined): string => formatPhoneForDisplay(value) || NOT_PROVIDED;

export default function OrganizationManagementTab({ readOnly = false }: { readOnly?: boolean }) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [profile, setProfile] = useState<BankProfile | null>(null);
  const [originalBankCode, setOriginalBankCode] = useState('');
  const [bankCodeError, setBankCodeError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OrganisationFieldErrors>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  /** A field's message goes as soon as that field is edited. */
  const clearFieldErrors = (...fields: OrganisationTextField[]) =>
    setFieldErrors((prev) => {
      const next: OrganisationFieldErrors = {};
      for (const field of ORGANISATION_FIELDS) {
        const message = prev[field];
        if (message && !fields.includes(field)) next[field] = message;
      }
      return next;
    });

  useEffect(() => {
    onboardingService.getBankProfile()
      .then((res) => {
        setProfile(res.data);
        setOriginalBankCode(res.data.bank_code);
      })
      .catch((error) => {
        logger.error('getBankProfile failed', { error });
        toast.error(known('Failed to load organization profile'));
      })
      .finally(() => setLoading(false));
  }, [known]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!readOnly && profile) {
      const { name, value } = e.target;
      const isBankCode = name === 'bank_code';
      if (isBankCode) setBankCodeError(null);
      if (isOrganisationField(name)) clearFieldErrors(name);
      setProfile({ ...profile, [name]: isBankCode ? toTaxRegistrationDigits(value) : value });
    }
  };

  const handleLocationChange = (next: Partial<LocationValue>) => {
    if (readOnly || !profile) return;
    if (next.region !== undefined) clearFieldErrors('registered_region');
    if (next.zone !== undefined) clearFieldErrors('registered_zone');
    setProfile({
      ...profile,
      ...(next.region !== undefined && { registered_region: next.region }),
      ...(next.zone !== undefined && { registered_zone: next.zone }),
      ...(next.woreda !== undefined && { registered_woreda_district: next.woreda }),
      ...(next.kebele !== undefined && { registered_kebele_village: next.kebele }),
    });
  };

  const handleSave = async () => {
    if (!profile || readOnly) return;
    // The registration number is only sent, and its rule only enforced, when
    // it was actually edited — an org whose registration number predates
    // this rule shouldn't be unable to save an unrelated change (name, address,
    // logo) because of it.
    const bankCodeChanged = profile.bank_code !== originalBankCode;
    const taxNumberError =
      bankCodeChanged && !isValidTaxRegistrationNumber(profile.bank_code) ? TAX_REGISTRATION_NUMBER_ERROR : null;
    // The same rules as bank registration (and the API), shown under each field
    // instead of after a round trip.
    const rulesErrors = validateOrganisationFields({
      bank_name: profile.bank_name,
      brand_name: profile.brand_name,
      entity_type: profile.entity_type,
      registered_street: profile.registered_street,
      registered_postal_code: profile.registered_postal_code,
      registered_region: profile.registered_region,
      registered_zone: profile.registered_zone,
      website: profile.website,
    });
    setBankCodeError(taxNumberError);
    setFieldErrors(rulesErrors);
    if (taxNumberError || Object.keys(rulesErrors).length > 0) {
      toast.error(known(CORRECT_FIELDS_MESSAGE));
      return;
    }
    setSaving(true);
    try {
      await onboardingService.updateBankProfile({
        bank_name: profile.bank_name.trim(),
        ...(bankCodeChanged && { bank_code: profile.bank_code.trim() }),
        ...(profile.brand_name !== undefined && { brand_name: profile.brand_name.trim() }),
        entity_type: profile.entity_type.trim(),
        ...(profile.website !== undefined && { website: profile.website.trim() }),
        registered_street: profile.registered_street.trim(),
        ...(profile.registered_kebele_village !== undefined && { registered_kebele_village: profile.registered_kebele_village }),
        ...(profile.registered_woreda_district !== undefined && { registered_woreda_district: profile.registered_woreda_district }),
        registered_zone: profile.registered_zone,
        registered_region: profile.registered_region,
        registered_postal_code: profile.registered_postal_code,
        ...(logoPreview || profile.logo ? { logo: logoPreview || profile.logo } : {}),
      });
      setOriginalBankCode(profile.bank_code);
      setBankCodeError(null);
      setFieldErrors({});
      toast.success(known('Organization profile updated successfully'));
    } catch (err) {
      // A message the API sends for one of these fields goes under that field, in
      // the API's own plain wording. Anything else (a registration number already
      // in use, an invalid logo) is one toast with the API's message.
      const apiErrors = extractFieldErrors(err);
      const apiFieldErrors: OrganisationFieldErrors = {};
      for (const field of ORGANISATION_FIELDS) {
        const message = apiErrors[field];
        if (message) apiFieldErrors[field] = message;
      }
      const apiTaxNumberError = apiErrors.bank_code ?? null;
      setBankCodeError(apiTaxNumberError);
      setFieldErrors(apiFieldErrors);
      const hasFieldErrors = apiTaxNumberError !== null || Object.keys(apiFieldErrors).length > 0;
      toast.error(known(hasFieldErrors ? CORRECT_FIELDS_MESSAGE : (err instanceof Error && err.message) || 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUri = reader.result as string;
      setLogoPreview(dataUri); // show preview immediately
      try {
        const res = await onboardingService.uploadImage({
          filename: file.name,
          filedata: dataUri.split(',')[1] ?? '',
        });
        if (res?.data?.file_url) {
          setLogoPreview(res.data.file_url); // replace preview with the real URL
        }
      } catch (err) {
        toast.error(known((err instanceof Error && err.message) || 'Failed to upload logo'));
        setLogoPreview(null);
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading) return <div className="py-12 text-center text-gray-500 font-medium bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">{tx('loadingOrganizationDetails')}</div>;
  if (!profile) return null;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-1 duration-300">

      {/* SECTION 1: Organization Details */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex justify-between items-center border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-bold text-gray-900">{tx('organizationDetails')}</h2>
          {!readOnly && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-white border border-brand-green hover:bg-brand-green text-brand-green hover:text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
            >
              <span className='font-semibold'>{saving ? tx('saving') : tx('saveChange')}</span>
            </button>
          )}
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          {[
            { label: 'Legal Name', name: 'bank_name', placeholder: 'Ethiopia OpenAgriNet PLC', required: true, maxLength: ORG_TEXT_MAX_LENGTH, error: fieldErrors.bank_name },
            { label: 'TIN', name: 'bank_code', placeholder: '0012345678', required: true, inputMode: 'numeric' as const, error: bankCodeError },
            { label: 'Street address', name: 'registered_street', placeholder: 'Enter Street address', required: true, maxLength: ORG_TEXT_MAX_LENGTH, error: fieldErrors.registered_street },
            { label: 'Postal code', name: 'registered_postal_code', placeholder: 'Enter Postal code', required: true, maxLength: POSTAL_CODE_MAX_LENGTH, error: fieldErrors.registered_postal_code },
            { label: 'Organization Type', name: 'entity_type', placeholder: 'e.g. Bank, Microfinance Institution', required: true, maxLength: ORG_TEXT_MAX_LENGTH, error: fieldErrors.entity_type },
            { label: 'Website URL', name: 'website', placeholder: 'https://www.example.com', type: 'text', maxLength: ORG_TEXT_MAX_LENGTH, error: fieldErrors.website },
          ].map(({ label, name, placeholder, required, type, maxLength, inputMode, error }) => (
            <div key={name}>
              <label htmlFor={`org-${name}`} className="block text-xs font-bold text-gray-900 mb-1.5">
                {known(label)} {required && <span className="text-red-500">*</span>}
              </label>
              <input
                id={`org-${name}`}
                type={type ?? 'text'}
                name={name}
                value={(profile as unknown as Record<string, string>)[name] || ''}
                onChange={handleChange}
                disabled={readOnly}
                placeholder={known(placeholder)}
                maxLength={maxLength}
                inputMode={inputMode}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${name}-error` : undefined}
                className={cn(inputClass(readOnly), error && 'border-red-500')}
              />
              {error && (
                <p id={`${name}-error`} role="alert" className="mt-1 text-xs text-red-500">
                  {known(error)}
                </p>
              )}
            </div>
          ))}
          {/* Entered at registration and not editable here, for Bank Admin and Bank Agent alike. */}
          {[
            { label: 'Email ID', name: 'registered_email', value: profile.registered_email?.trim() || NOT_PROVIDED },
            { label: 'Phone Number', name: 'registered_phone', value: formatRegisteredPhone(profile.registered_phone) },
          ].map(({ label, name, value }) => (
            <div key={name}>
              <label htmlFor={`org-${name}`} className="block text-xs font-bold text-gray-900 mb-1.5">
                {known(label)}
              </label>
              <input id={`org-${name}`} type="text" value={value} disabled readOnly className={inputClass(true)} />
            </div>
          ))}
          <LocationSelects
            value={{
              region: profile.registered_region || '',
              zone: profile.registered_zone || '',
              woreda: profile.registered_woreda_district || '',
              kebele: profile.registered_kebele_village || '',
            }}
            onChange={handleLocationChange}
            disabled={readOnly}
            labels={{ woreda: 'Woreda / District', kebele: 'Kebele / Village' }}
            required={{ region: true, zone: true }}
            errors={{ region: fieldErrors.registered_region, zone: fieldErrors.registered_zone }}
          />
        </div>
      </div>

      {/* SECTION 2: Branding */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-bold text-gray-900">{tx('branding')}</h2>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6 items-start md:items-end w-full">

            {/* Left half: Logo and Upload */}
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center overflow-hidden">
                  {logoPreview || profile.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- logoPreview can be a data: URL (fresh selection, needs `unoptimized` on next/image, unverified without a browser here)
                    <img src={toProxiedFileUrl(logoPreview || profile.logo)} alt={tx('logo')} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-brand-green font-bold text-lg">oan</span>
                  )}
                </div>
                {!readOnly && (
                  <>
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      className="absolute -bottom-1 -right-1 w-6 h-6 bg-brand-green rounded-full border-2 border-white flex items-center justify-center text-white hover:bg-brand-green-dark transition-colors"
                    >
                      <Camera className="w-3 h-3" />
                    </button>
                    <input type="file" ref={logoInputRef} accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </>
                )}
              </div>
              <div className="pb-2 min-w-0">
                <p className="font-bold text-gray-900 text-sm [overflow-wrap:anywhere]">{profile.brand_name || profile.bank_name || 'Ethiopia OpenAgriNet'}</p>
                {!readOnly && (
                  <button onClick={() => logoInputRef.current?.click()} className="text-brand-green text-xs font-semibold hover:underline mt-0.5">
                    {tx('uploadNewPhoto')}
                  </button>
                )}
              </div>
            </div>

            {/* Right half: Display Name and Save Button */}
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 w-full min-w-0">
              <div className="flex-1 w-full min-w-0">
                <label htmlFor="org-brand_name" className="block text-xs font-bold text-gray-900 mb-1.5">
                  {tx('displayName')}
                </label>
                <input
                  id="org-brand_name"
                  type="text"
                  name="brand_name"
                  value={profile.brand_name ?? ''}
                  onChange={handleChange}
                  disabled={readOnly}
                  placeholder="Ethiopia OpenAgriNet"
                  maxLength={ORG_TEXT_MAX_LENGTH}
                  aria-invalid={fieldErrors.brand_name ? true : undefined}
                  aria-describedby={fieldErrors.brand_name ? 'brand_name-error' : undefined}
                  className={cn(inputClass(readOnly), fieldErrors.brand_name && 'border-red-500')}
                />
                {fieldErrors.brand_name && (
                  <p id="brand_name-error" role="alert" className="mt-1 text-xs text-red-500">
                    {fieldErrors.brand_name}
                  </p>
                )}
              </div>
              {!readOnly && (
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full sm:w-auto bg-white border border-brand-green hover:bg-brand-green text-brand-green hover:text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 shrink-0"
                >
                  <span className='font-semibold'>{tx('saveChange')}</span>
                </button>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* SECTION 3: KYC / Compliance — hidden per requirements */}

      {/* SECTION 4: Bottom save banner — admin only */}
      {!readOnly && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 flex justify-end shadow-sm">
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-brand-green hover:bg-brand-green-dark text-white px-6 py-3 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
          >
            <span className='font-semibold'>{tx('updateOrganizationDetails')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

    </div>
  );
}
