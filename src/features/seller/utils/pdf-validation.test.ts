import { describe, expect, it } from 'vitest';
import {
  MAX_PDF_BYTES,
  PDF_TOO_LARGE_MESSAGE,
  PdfValidationError,
  friendlyUploadError,
  validateAndEncodePdf,
} from './pdf-validation';

describe('friendlyUploadError (A2C-564)', () => {
  it("replaces the backend's raw size refusal with a clear message", () => {
    expect(friendlyUploadError('Filedata: String should have at most 15000000 characters')).toBe(PDF_TOO_LARGE_MESSAGE);
  });

  it('leaves any other message as sent', () => {
    expect(friendlyUploadError('Only PDF documents are accepted.')).toBe('Only PDF documents are accepted.');
    expect(friendlyUploadError('Network error. Please check your connection.')).toBe(
      'Network error. Please check your connection.'
    );
  });
});

describe('validateAndEncodePdf size limit (A2C-564)', () => {
  it('names the 10 MB limit when a file is over it', async () => {
    const big = new File([new Uint8Array(MAX_PDF_BYTES + 1)], 'big.pdf', { type: 'application/pdf' });

    await expect(validateAndEncodePdf(big)).rejects.toThrow(PdfValidationError);
    await expect(validateAndEncodePdf(big)).rejects.toThrow('smaller than 10 MB');
  });
});
