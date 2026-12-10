/**
 * Single source of truth for "has this farmer's consent flow completed": the
 * consent is approved (the Consent Manager granted it at OTP verification) and
 * the farmer's registry data has been fetched under it.
 *
 * This used to be reimplemented independently in three components
 * (ConsentFinalizationSection, ConsentManagementSection, CreditInformation)
 * plus a fourth, slightly different copy inside the consent slice reducer —
 * the reducer's copy had already drifted, missing the `consentDate` fallback
 * clause the other three carried. Route every check through here instead.
 */
export interface ConsentApprovalInput {
  consent_request_status?: string | null | undefined;
  consent_request_data_fetched?: boolean | null | undefined;
  farmer_profile_created?: boolean | null | undefined;
  firstName?: string | null | undefined;
}

export function isConsentApproved(
  details: ConsentApprovalInput | null | undefined,
  consentDate?: string | null | undefined,
): boolean {
  return (
    // `data_fetched` is absent from older backends, where Approved already meant fetched.
    (details?.consent_request_status === 'Approved' && details?.consent_request_data_fetched !== false) ||
    (details?.farmer_profile_created === true && !!details?.firstName) ||
    !!consentDate
  );
}
