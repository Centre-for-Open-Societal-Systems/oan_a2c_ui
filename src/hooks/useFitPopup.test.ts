import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFitPopup } from './useFitPopup';

function popupAt(top: number) {
  const popup = document.createElement('div');
  popup.getBoundingClientRect = () => ({ top }) as DOMRect;
  popup.scrollIntoView = vi.fn();
  document.body.appendChild(popup);
  return popup;
}

describe('useFitPopup', () => {
  beforeEach(() => {
    vi.stubGlobal('innerHeight', 700);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('caps the popup to the space below it, so its footer stays on screen', () => {
    const popup = popupAt(200);
    renderHook(() => useFitPopup({ current: popup }, true));

    expect(popup.style.maxHeight).toBe('492px');
  });

  it('keeps a usable height and scrolls the popup into view when little space is left', () => {
    const popup = popupAt(600);
    renderHook(() => useFitPopup({ current: popup }, true));

    expect(popup.style.maxHeight).toBe('320px');
    expect(popup.scrollIntoView).toHaveBeenCalled();
  });

  it('stops at the bottom of a scroll container that would cut the popup off', () => {
    const popup = popupAt(100);
    const container = document.createElement('div');
    container.style.overflowY = 'auto';
    container.getBoundingClientRect = () => ({ bottom: 550 }) as DOMRect;
    document.body.appendChild(container);
    container.appendChild(popup);

    renderHook(() => useFitPopup({ current: popup }, true));

    expect(popup.style.maxHeight).toBe('442px');
  });

  it('sizes a portalled popup from where it will be placed, not where it is animating from', () => {
    const popup = popupAt(0);
    const position = { top: 250 };
    renderHook(() => useFitPopup({ current: popup }, true, position));

    expect(popup.style.maxHeight).toBe('442px');
    expect(popup.scrollIntoView).not.toHaveBeenCalled();
  });

  it('does nothing while closed or before a portalled popup is placed', () => {
    const popup = popupAt(100);
    const unplaced = { top: 0 };
    renderHook(() => useFitPopup({ current: popup }, false));
    renderHook(() => useFitPopup({ current: popup }, true, unplaced));

    expect(popup.style.maxHeight).toBe('');
  });
});
