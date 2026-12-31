import type { ClipboardEvent, DragEvent } from 'react';

/**
 * Handlers for a "Confirm password" input: the second entry only means something
 * if it is typed again, so pasting into it (or dropping text on it) is refused.
 * Spread onto the input: `<input {...blockPasteProps} />`.
 */
export const blockPasteProps = {
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => event.preventDefault(),
  onDrop: (event: DragEvent<HTMLInputElement>) => event.preventDefault(),
};
