import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/styles/theme.css', 'utf8');

function luminance(token: string) {
  if (token === 'white') token = 'white-literal';
  const hex = token === 'white-literal' ? 'ffffff' : css.match(new RegExp('--color-' + token + ':\\s*#([0-9a-f]{6});', 'i'))?.[1];
  if (!hex) throw new Error('Missing theme token ' + token);
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const c = parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255;
    return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
}

it.each([
  ['brand-green', 'white', 4.5],
  ['brand-green-dark', 'brand-tint', 4.5],
  ['ink', 'warning', 4.5],
  ['ink', 'info', 4.5],
  ['ink', 'gold', 4.5],
  ['danger', 'white', 4.5],
  ['danger-ink', 'danger-wash', 4.5],
  ['muted', 'page', 4.5],
  ['subtle', 'white', 4.5],
  ['danger-ink', 'danger-wash', 4.5],
  ['brand-green-dark', 'brand-tint', 4.5],
  ['icon-cyan', 'info-wash', 4.5],
  ['icon-gold', 'gold-wash', 4.5],
  ['success', 'brand-tint', 3],
  ['control', 'page', 3],
  // Checkbox border and keyboard focus outline sit on white and need 3:1 (WCAG 1.4.11).
  ['muted', 'white', 3],
  ['brand-green', 'white', 3],
  ['control', 'white', 3], // input borders
  ['muted', 'white', 4.5], // unmet password rules and placeholders
  ['brand-green-dark', 'white', 4.5], // selected 14 px labels
] as const)('checks %s against %s at %s:1', (first, second, minimum) => {
  const a = luminance(first);
  const b = luminance(second);
  expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(minimum);
});
