import { FormCard } from './FormCard';
import { ORG_TEXT_MAX_LENGTH } from '@/features/seller/constants/field-limits';
import { validateOrganisationField } from '@/features/seller/utils/organisation-fields';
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
  // Not reported while the number is still being typed for the first time.
  const [isTaxNumberTouched, setIsTaxNumberTouched] = useState(false);
  const showTaxNumberError =
    (isTaxNumberTouched || submitAttempted) && !isValidTaxRegistrationNumber(fields.bank_code);

  // A length message appears once a field has been left, or after a submit attempt.
  // A message the server sent for the field comes first.
  const [touched, setTouched] = useState<Partial<Record<'bank_name' | 'brand_name' | 'entity_type', boolean>>>({});
  const touch = (field: 'bank_name' | 'brand_name' | 'entity_type') => setTouched((prev) => ({ ...prev, [field]: true }));
  const lengthError = (field: 'bank_name' | 'brand_name' | 'entity_type') =>
    errors[field] ?? (touched[field] || submitAttempted ? validateOrganisationField(field, fields[field]) : undefined);

  return (
    <FormCard title="Organisation" bodyClassName="space-y-5">
      <InputField
        label="Legal entity name"
        required
        placeholder="Enter Legal entity name"
        maxLength={ORG_TEXT_MAX_LENGTH}
        value={fields.bank_name}
        onChange={(e) => onChange({ bank_name: e.target.value })}
        onBlur={() => touch('bank_name')}
        error={lengthError('bank_name')}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <InputField
          label="Brand / display name"
          placeholder="Enter if different from legal name"
          hint="If different from legal name"
          maxLength={ORG_TEXT_MAX_LENGTH}
          value={fields.brand_name}
          onChange={(e) => onChange({ brand_name: e.target.value })}
          onBlur={() => touch('brand_name')}
          error={lengthError('brand_name')}
        />
        <InputField
          label="Entity type"
          required
          placeholder="Enter Entity type"
          maxLength={ORG_TEXT_MAX_LENGTH}
          value={fields.entity_type}
          onChange={(e) => onChange({ entity_type: e.target.value })}
          onBlur={() => touch('entity_type')}
          error={lengthError('entity_type')}
        />
        <InputField
          label="Tax registration number"
          required
          placeholder="Enter Tax registration number"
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
