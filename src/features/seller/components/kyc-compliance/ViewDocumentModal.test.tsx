import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewDocumentModal } from './ViewDocumentModal';

describe('ViewDocumentModal', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:http://localhost/pdf-1');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('frames an uploaded PDF from its blob: URL', async () => {
    const file = new File(['%PDF-1.4'], 'tax-certificate.pdf', { type: 'application/pdf' });
    render(<ViewDocumentModal isOpen onClose={() => {}} document={{ type: 'file', file }} />);

    const frame = await screen.findByTitle('tax-certificate.pdf');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame.getAttribute('src')).toContain('blob:http://localhost/pdf-1');
  });

  it('shows an image upload in an img, not a frame', async () => {
    const file = new File(['x'], 'stamp.png', { type: 'image/png' });
    render(<ViewDocumentModal isOpen onClose={() => {}} document={{ type: 'file', file }} />);

    expect(await screen.findByRole('img', { name: 'stamp.png' })).toBeTruthy();
  });
});
