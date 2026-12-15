import { useState } from 'react';
import { validateOrganisationField, type OrganisationTextField } from '@/features/seller/utils/organisation-fields';

/**
 * Which organisation field messages to show right now.
 *
 * A message appears once its field has been left, or after a submit attempt, so a
 * field is not marked wrong while it is still being typed for the first time. A
 * message the server sent for the field comes before the rule's own.
 */
export function useShownFieldErrors(
  values: Partial<Record<OrganisationTextField, string>>,
  serverErrors: Record<string, string>,
  submitAttempted: boolean,
) {
  const [touched, setTouched] = useState<Partial<Record<OrganisationTextField, boolean>>>({});

  const touch = (field: OrganisationTextField) => setTouched((prev) => ({ ...prev, [field]: true }));

  const errorFor = (field: OrganisationTextField): string | undefined =>
    serverErrors[field] ?? (touched[field] || submitAttempted ? validateOrganisationField(field, values[field]) : undefined);

  return { errorFor, touch };
}
