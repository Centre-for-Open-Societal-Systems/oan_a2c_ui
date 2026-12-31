import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { blockPasteProps } from './blockPaste';

describe('blockPasteProps (A2C-602)', () => {
  it('cancels a paste and a drop on the input it is spread onto', () => {
    render(<input aria-label="Confirm" {...blockPasteProps} />);
    const input = screen.getByLabelText('Confirm');

    const paste = createEvent.paste(input);
    fireEvent(input, paste);
    const drop = createEvent.drop(input);
    fireEvent(input, drop);

    expect(paste.defaultPrevented).toBe(true);
    expect(drop.defaultPrevented).toBe(true);
  });

  it('still lets the user type', () => {
    render(<input aria-label="Confirm" {...blockPasteProps} />);
    const input = screen.getByLabelText('Confirm') as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'typed' } });

    expect(input.value).toBe('typed');
  });
});
