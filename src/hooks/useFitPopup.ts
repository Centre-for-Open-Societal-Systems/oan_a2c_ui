'use client';

import { useEffect, useRef, type RefObject } from 'react';

/** Enough for a header, a few options and the footer buttons. */
const MIN_HEIGHT = 320;
const GAP = 8;

/** The lowest point a popup can reach before the screen or a scroll container cuts it off. */
function visibleBottom(popup: HTMLElement): number {
  let bottom = window.innerHeight;
  for (let el = popup.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const { overflowY } = window.getComputedStyle(el);
    if (overflowY && overflowY !== 'visible') {
      bottom = Math.min(bottom, el.getBoundingClientRect().bottom);
    }
  }
  return bottom;
}

/**
 * Keeps a dropdown's footer (Apply, Clear) on screen by capping its height to the
 * space below it. The popup must be a flex column whose option list has
 * `min-h-0 overflow-y-auto`, so the list is what shrinks and scrolls.
 *
 * Where less than `MIN_HEIGHT` is left, the popup keeps that height and is scrolled
 * into view. That has to be done here: an open filter dialog locks page scrolling,
 * so the user cannot do it.
 *
 * Pass `position` for a popup portalled to <body> and placed after it opens, with
 * `top` in document coordinates (0 until it has been placed).
 */
export function useFitPopup(
  ref: RefObject<HTMLElement | null>,
  isOpen: boolean,
  position?: { top: number }
): void {
  const hasScrolled = useRef(false);
  // Depend on the number, not the object: callers build `position` on each render, and
  // the resize listener should not be torn down and re-added every time.
  const hasPosition = position !== undefined;
  const placedTop = position?.top;

  useEffect(() => {
    if (!isOpen) {
      hasScrolled.current = false;
      return;
    }
    const popup = ref.current;
    if (!popup || placedTop === 0) return;

    const fit = () => {
      // A placed popup animates to its position, so measuring it now would read
      // where it is coming from rather than where it will be.
      const top = placedTop !== undefined ? placedTop - window.scrollY : popup.getBoundingClientRect().top;
      const room = visibleBottom(popup) - top - GAP;
      popup.style.maxHeight = `${Math.max(MIN_HEIGHT, Math.floor(room))}px`;
    };

    fit();
    // A portalled popup is already placed on screen; only one inside the table
    // may need bringing into view.
    if (!hasPosition && !hasScrolled.current) {
      hasScrolled.current = true;
      popup.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      fit();
    }

    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ref, isOpen, hasPosition, placedTop]);
}
