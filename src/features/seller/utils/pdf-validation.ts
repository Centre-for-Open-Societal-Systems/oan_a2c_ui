export class PdfValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfValidationError';
  }
}

const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
// The backend rejects a payload over 15,000,000 base64 characters (~11 MB of file).
// 10 MB is the one limit shown on the page and enforced here, so what the page says
// and what is refused agree; it sits safely under the backend's own ceiling.
const MAX_BASE64_CHARS = 15_000_000;
export const MAX_PDF_MB = 10;
export const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;
export const PDF_TOO_LARGE_MESSAGE = `The file is too large. Please upload a PDF smaller than ${MAX_PDF_MB} MB.`;

/**
 * The backend's raw size refusal ("Filedata: String should have at most 15000000
 * characters") is a validation detail, not something to put in front of a user.
 * Any other message is returned as sent.
 */
export function friendlyUploadError(message: string): string {
  return /filedata/i.test(message) && /(at most|too long|exceed|maximum)/i.test(message)
    ? PDF_TOO_LARGE_MESSAGE
    : message;
}

export async function validateAndEncodePdf(file: File): Promise<{ filename: string; filedata: string }> {
  if (!/\.pdf$/i.test(file.name)) {
    throw new PdfValidationError('Only PDF documents are accepted (file extension must be .pdf).');
  }
  if (file.name.length < 4 || file.name.length > 30) {
    throw new PdfValidationError('Filename must be between 4 and 30 characters long.');
  }
  if (file.type && file.type !== 'application/pdf') {
    throw new PdfValidationError('Invalid MIME type. Selected file must be a PDF document.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfValidationError(PDF_TOO_LARGE_MESSAGE);
  }

  const arrayBuffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 5));
  const isPdfHeaderValid = PDF_MAGIC_HEADER.every((byte, index) => headerBytes[index] === byte);

  if (!isPdfHeaderValid) {
    throw new PdfValidationError('Invalid PDF content: magic header bytes (%PDF-) check failed.');
  }

  const base64String = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64Payload = (result.includes(',') ? result.split(',')[1] : result) || '';
      resolve(base64Payload);
    };
    reader.onerror = () => reject(new PdfValidationError('Failed to read binary file content.'));
    reader.readAsDataURL(file);
  });

  if (base64String.length < 10 || base64String.length > MAX_BASE64_CHARS) {
    throw new PdfValidationError('Encoded payload size is outside acceptable bounds.');
  }

  return { filename: file.name, filedata: base64String };
}
