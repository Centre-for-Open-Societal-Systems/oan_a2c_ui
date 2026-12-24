import { useTranslations } from 'next-intl';
import { FormCard } from './FormCard';
import { ORG_TEXT_MAX_LENGTH } from '@/features/seller/constants/field-limits';
import { useShownFieldErrors } from '@/features/seller/hooks/useShownFieldErrors';
import {
  TAX_REGISTRATION_NUMBER_ERROR,
  isValidTaxRegistrationNumber,
  toTaxRegistrationDigits,
} from '@/lib/validation/taxRegistration';
import { useState } from 'react';
import { InputField } from './InputField';

export interface OrganisationFields {
  bank_name: string;
  brand_name: string;
  entity_type: string;
  bank_code: string;
}

interface OrganisationSectionProps {
  fields: OrganisationFields;
  onChange: (fields: Partial<OrganisationFields>) => void;
  errors?: Record<string, string>;
  /** After a submit attempt, a missing or short tax number is reported too. */
  submitAttempted?: boolean;
}

export function OrganisationSection({
  fields,
  onChange,
  errors = {},
  submitAttempted = false,
}: OrganisationSectionProps) {
  const tx = useTranslations('app');
  // Not reported while the number is still being typed for the first time.
  const [isTaxNumberTouched, setIsTaxNumberTouched] = useState(false);
  const showTaxNumberError =
    (isTaxNumberTouched || submitAttempted) && !isValidTaxRegistrationNumber(fields.bank_code);

  const { errorFor, touch } = useShownFieldErrors(
    { bank_name: fields.bank_name, brand_name: fields.brand_name, entity_type: fields.entity_type },
    errors,
    submitAttempted,
  );

  return (
    <FormCard title={tx('organisation')} bodyClassName="space-y-5">
      <InputField
        label={tx('legalEntityName')}
        required
        placeholder={tx('enterLegalEntityName')}
        maxLength={ORG_TEXT_MAX_LENGTH}
        value={fields.bank_name}
        onChange={(e) => onChange({ bank_name: e.target.value })}
        onBlur={() => touch('bank_name')}
        error={errorFor('bank_name')}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <InputField
          label={tx('brandDisplayName')}
          placeholder={tx('enterIfDifferentFromLegalName')}
          hint="If different from legal name"
          maxLength={ORG_TEXT_MAX_LENGTH}
          value={fields.brand_name}
          onChange={(e) => onChange({ brand_name: e.target.value })}
          onBlur={() => touch('brand_name')}
          error={errorFor('brand_name')}
        />
        <InputField
          label={tx('entityType')}
          required
          placeholder={tx('enterEntityType')}
          maxLength={ORG_TEXT_MAX_LENGTH}
          value={fields.entity_type}
          onChange={(e) => onChange({ entity_type: e.target.value })}
          onBlur={() => touch('entity_type')}
          error={errorFor('entity_type')}
        />
        <InputField
          label={tx('taxRegistrationNumber')}
          required
          placeholder={tx('enterTaxRegistrationNumber')}
          hint="Tax Identification number (9–10 digits)"
          inputMode="numeric"
          value={fields.bank_code}
          onChange={(e) => onChange({ bank_code: toTaxRegistrationDigits(e.target.value) })}
          onBlur={() => setIsTaxNumberTouched(true)}
          error={errors.bank_code ?? (showTaxNumberError ? TAX_REGISTRATION_NUMBER_ERROR : undefined)}
        />
      </div>
    </FormCard>
  );
}
