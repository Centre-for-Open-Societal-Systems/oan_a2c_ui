import { useTranslations } from 'next-intl';
import { ORG_TEXT_MAX_LENGTH, POSTAL_CODE_MAX_LENGTH } from '@/features/seller/constants/field-limits';
import { useShownFieldErrors } from '@/features/seller/hooks/useShownFieldErrors';
import { LocationSelects } from '@/components/ui/LocationSelects';
import { FormCard } from './FormCard';
import { InputField } from './InputField';

export interface RegisteredAddressFields {
  registered_street: string;
  registered_kebele_village: string;
  registered_woreda_district: string;
  registered_zone: string;
  registered_region: string;
  registered_country: string;
  registered_postal_code: string;
  website: string;
}

interface RegisteredAddressSectionProps {
  fields: RegisteredAddressFields;
  onChange: (fields: Partial<RegisteredAddressFields>) => void;
  errors?: Record<string, string>;
  /** After a submit attempt, every length message is shown, not only those of fields already left. */
  submitAttempted?: boolean;
}

export function RegisteredAddressSection({
  fields,
  onChange,
  errors = {},
  submitAttempted = false,
}: RegisteredAddressSectionProps) {
  const tx = useTranslations('app');
  const { errorFor, touch } = useShownFieldErrors(
    {
      registered_street: fields.registered_street,
      registered_postal_code: fields.registered_postal_code,
      registered_region: fields.registered_region,
      registered_zone: fields.registered_zone,
      website: fields.website,
    },
    errors,
    submitAttempted,
  );

  return (
    <FormCard title={tx('registeredAddress')} bodyClassName="space-y-5">
      <InputField
        label={tx('streetAddress')}
        required
        placeholder={tx('enterStreetAddress')}
        maxLength={ORG_TEXT_MAX_LENGTH}
        value={fields.registered_street}
        onChange={(e) => onChange({ registered_street: e.target.value })}
        onBlur={() => touch('registered_street')}
        error={errorFor('registered_street')}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <LocationSelects
          value={{
            region: fields.registered_region,
            zone: fields.registered_zone,
            woreda: fields.registered_woreda_district,
            kebele: fields.registered_kebele_village,
          }}
          onChange={(next) =>
            onChange({
              ...(next.region !== undefined && { registered_region: next.region }),
              ...(next.zone !== undefined && { registered_zone: next.zone }),
              ...(next.woreda !== undefined && { registered_woreda_district: next.woreda }),
              ...(next.kebele !== undefined && { registered_kebele_village: next.kebele }),
            })
          }
          labels={{ woreda: 'Woreda / District', kebele: 'Kebele / Village' }}
          required={{ region: true, zone: true }}
          errors={{ region: errorFor('registered_region'), zone: errorFor('registered_zone') }}
        />
        <InputField
          label={tx('country')}
          required
          placeholder={tx('enterCountry')}
          value={fields.registered_country}
          onChange={(e) => onChange({ registered_country: e.target.value })}
          error={errors.registered_country}
        />
        <InputField
          label={tx('postalCode')}
          required
          placeholder={tx('enterPostalCode')}
          maxLength={POSTAL_CODE_MAX_LENGTH}
          inputMode="numeric"
          value={fields.registered_postal_code}
          onChange={(e) => onChange({ registered_postal_code: e.target.value })}
          onBlur={() => touch('registered_postal_code')}
          error={errorFor('registered_postal_code')}
        />
        <InputField
          label={tx('website')}
          type="text"
          placeholder={tx('enterWebsite')}
          hint="Your website - used as your network address - can be added later"
          maxLength={ORG_TEXT_MAX_LENGTH}
          value={fields.website}
          onChange={(e) => onChange({ website: e.target.value })}
          onBlur={() => touch('website')}
          error={errorFor('website')}
        />
      </div>
    </FormCard>
  );
}
