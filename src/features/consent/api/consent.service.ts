import {
    consentOtpSentResponseSchema,
    consentRequestSchema,
    fetchFarmerDataResponseSchema,
    validateResponse,
    verifyOtpResponseSchema,
    type ConsentOtpSentResponse,
    type ConsentRequest,
    type FetchFarmerDataResponse,
    type VerifyOtpResponse
} from '@/lib/api/api.schemas';
import { fetchApi } from '@/lib/api/fetchApi';
import { normalizeLeadId } from '@/lib/utils';
import type { ApiResponse } from '@/types/api';

export interface ConsentReason {
  id: number;
  name: string;
  description: string;
}

export interface AllowedDataField {
  id: number;
  name: string;
  code?: string | undefined;
  data_controller?: string | undefined;
  allowed_purposes?: string[] | undefined;
  max_validity_duration?: string | null | undefined;
}

export interface ConsentRequestOptionsPayload {
  consent_type?: 'specific' | 'baseline' | undefined;
  consent_reason_id?: number | undefined;
  validity_months?: number | undefined;
  allowed_data_field_ids?: number[] | undefined;
}

const cleanId = (id: string): string => normalizeLeadId(id);

const requestPath = (consentRequest: string): string =>
  `v1/consent/requests/${encodeURIComponent(consentRequest)}`;

const withLead = <T extends object>(payload: T, leadId?: string): T & { lead_id?: string } =>
  leadId ? { ...payload, lead_id: cleanId(leadId) } : payload;

// Each call mirrors one Consent Manager / Aggregation Layer call made by the backend.
export const consentService = {
  /** Open a consent request; the Consent Manager sends the farmer an OTP. */
  async createConsentRequest(
    data: { farmerId: string; leadId?: string | undefined } & ConsentRequestOptionsPayload
  ): Promise<ConsentOtpSentResponse> {
    const body: Record<string, unknown> = { fayda_id: data.farmerId };
    if (data.consent_type !== undefined) body.consent_type = data.consent_type;
    if (data.consent_reason_id !== undefined) body.consent_reason_id = data.consent_reason_id;
    if (data.validity_months !== undefined) body.validity_months = data.validity_months;
    if (data.allowed_data_field_ids !== undefined) body.allowed_data_field_ids = data.allowed_data_field_ids;
    const response = await fetchApi('v1/consent/requests', {
      method: 'POST',
      body: JSON.stringify(withLead(body, data.leadId)),
    }) as ApiResponse<ConsentOtpSentResponse>;
    return validateResponse(consentOtpSentResponseSchema, response.data, 'consent.create_consent_request');
  },

  /** Attach the signed form to the pending request; the Consent Manager accepts it only before the OTP is verified. */
  async uploadEvidence(data: { consent_request: string; filename: string; content_base64: string }): Promise<void> {
    await fetchApi(`${requestPath(data.consent_request)}/evidence`, {
      method: 'POST',
      body: JSON.stringify({ filename: data.filename, content_base64: data.content_base64 }),
    });
  },

  /** The farmer's OTP; a correct code approves the consent. */
  async verifyOtp(data: { leadId?: string | undefined; consent_request: string; otp_code: string }): Promise<VerifyOtpResponse> {
    const response = await fetchApi(`${requestPath(data.consent_request)}/verify-otp`, {
      method: 'POST',
      body: JSON.stringify(withLead({ otp_code: data.otp_code }, data.leadId)),
    }) as ApiResponse<VerifyOtpResponse>;
    return validateResponse(verifyOtpResponseSchema, response.data, 'consent.verify_consent_otp');
  },

  /** Send a new OTP for the same consent request; the previous code stops working. */
  async resendOtp(data: { leadId?: string | undefined; consent_request: string }): Promise<ConsentOtpSentResponse> {
    const response = await fetchApi(`${requestPath(data.consent_request)}/resend-otp`, {
      method: 'POST',
      body: JSON.stringify(withLead({}, data.leadId)),
    }) as ApiResponse<ConsentOtpSentResponse>;
    return validateResponse(consentOtpSentResponseSchema, response.data, 'consent.resend_consent_otp');
  },

  /** Fetch the farmer's registry data under the approved consent. */
  async fetchFarmerData(data: {
    lead_id?: string | undefined;
    consent_request: string;
  }): Promise<FetchFarmerDataResponse> {
    const response = await fetchApi(`${requestPath(data.consent_request)}/farmer-data`, {
      method: 'POST',
      body: JSON.stringify(withLead({}, data.lead_id)),
    }) as ApiResponse<FetchFarmerDataResponse>;
    return validateResponse(fetchFarmerDataResponseSchema, response.data, 'consent.fetch_consent_farmer_data');
  },

  /** The consent request's state: purpose, data scopes, validity and the next step. */
  async getConsentRequest(consentRequest: string): Promise<ConsentRequest> {
    const response = await fetchApi(requestPath(consentRequest), {
      method: 'GET',
    }) as ApiResponse<ConsentRequest>;
    return validateResponse(consentRequestSchema, response.data, 'consent.get_consent_request');
  },

  async get_consent_reasons(): Promise<ConsentReason[]> {
    const response = await fetchApi('v1/consent/reasons', {
      method: 'GET',
    }) as ApiResponse<ConsentReason[]>;
    return response.data;
  },

  async get_consent_allowed_fields(): Promise<AllowedDataField[]> {
    const response = await fetchApi('v1/consent/allowed-fields', {
      method: 'GET',
    }) as ApiResponse<AllowedDataField[]>;
    return response.data;
  }
};
