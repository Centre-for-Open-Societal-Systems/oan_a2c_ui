import { describe, expect, it, vi, beforeEach } from 'vitest';
import { consentService } from './consent.service';
import { fetchApi } from '@/lib/api/fetchApi';

vi.mock('@/lib/api/fetchApi');

describe('consentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createConsentRequest', () => {
    it('opens a consent request and returns the OTP details', async () => {
      const mockResponse = {
        data: {
          consent_request: 'REQ-123',
          transaction_id: 'TX-999',
          masked_phone: '******7890',
        },
      };

      vi.mocked(fetchApi).mockResolvedValue(mockResponse);

      const result = await consentService.createConsentRequest({
        farmerId: 'FID-123',
        leadId: 'LD-12345',
      });

      expect(fetchApi).toHaveBeenCalledWith('v1/consent/requests', {
        method: 'POST',
        body: '{"fayda_id":"FID-123","lead_id":"LD-12345"}',
      });

      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('uploadEvidence', () => {
    it('posts the signed form to the consent request', async () => {
      vi.mocked(fetchApi).mockResolvedValue({ data: {} });

      await consentService.uploadEvidence({ consent_request: 'REQ-123', filename: 'form.pdf', content_base64: 'JVBERi0=' });

      expect(fetchApi).toHaveBeenCalledWith('v1/consent/requests/REQ-123/evidence', {
        method: 'POST',
        body: '{"filename":"form.pdf","content_base64":"JVBERi0="}',
      });
    });
  });

  describe('verifyOtp', () => {
    it('should verify OTP and return consent details', async () => {
      const mockResponse = {
        data: {
          lead_id: 'LD-12345',
          consent_request: 'REQ-123',
          transaction_id: 'TX-999',
          status: 'OTP Verified',
        },
      };

      vi.mocked(fetchApi).mockResolvedValue(mockResponse);

      const result = await consentService.verifyOtp({
        leadId: 'LD-12345',
        consent_request: 'REQ-123',
        otp_code: '123456',
      });

      expect(fetchApi).toHaveBeenCalledWith('v1/consent/requests/REQ-123/verify-otp', {
        method: 'POST',
        body: '{"otp_code":"123456","lead_id":"LD-12345"}',
      });

      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('fetchFarmerData', () => {
    it('fetches farmer data for the approved consent request', async () => {
      const mockResponse = {
        data: {
          lead_id: 'LD-12345',
          consent_request: 'REQ-123',
          status: 'Data fetched',
        },
      };

      vi.mocked(fetchApi).mockResolvedValue(mockResponse);

      const payload = {
        lead_id: 'LD-12345',
        consent_request: 'REQ-123',
        consent_form_filename: 'signed_consent.pdf',
        consent_form_base64: 'base64encodedstring',
      };

      const result = await consentService.fetchFarmerData(payload);

      expect(fetchApi).toHaveBeenCalledWith('v1/consent/requests/REQ-123/farmer-data', {
        method: 'POST',
        body: JSON.stringify({
          consent_form_filename: 'signed_consent.pdf',
          consent_form_base64: 'base64encodedstring',
          lead_id: 'LD-12345',
        }),
      });

      expect(result).toEqual(mockResponse.data);
    });
  });
});
