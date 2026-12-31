import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

/**
 * theme.css points several Tailwind shades at one ATI colour (amber-50 and amber-500 are both Gold, for
 * example). A badge written as `bg-amber-50` with a `bg-amber-500` dot then shows no dot at all. Use a
 * wash token for the badge and an icon token for the dot (`bg-gold-wash` + `bg-icon-gold`).
 */
const css = readFileSync('src/styles/theme.css', 'utf8');
const colours = new Map<string, string>();
for (const m of css.matchAll(/--color-([a-z]+-\d+):\s*(#[0-9a-fA-F]{6})/g)) colours.set(m[1] as string, (m[2] as string).toLowerCase());

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

it('has no badge whose dot or fill resolves to the same colour as its background', () => {
  const clashes: string[] = [];
  for (const file of sourceFiles('src')) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((_, index) => {
      // A badge and its dot sit within a couple of lines of each other.
      const window = lines.slice(index, index + 3).join(' ');
      for (const hue of new Set([...window.matchAll(/\bbg-([a-z]+)-(?:50|100)\b/g)].map((m) => m[1] as string))) {
        for (const light of ['50', '100']) {
          const wash = colours.get(`${hue}-${light}`);
          if (!wash || !new RegExp(`\\bbg-${hue}-${light}\\b`).test(window)) continue;
          for (const strong of ['400', '500', '600']) {
            if (new RegExp(`\\bbg-${hue}-${strong}\\b`).test(window) && colours.get(`${hue}-${strong}`) === wash) {
              clashes.push(`${file}:${index + 1} bg-${hue}-${light} with bg-${hue}-${strong}`);
            }
          }
        }
      }
    });
  }
  expect([...new Set(clashes)]).toEqual([]);
});
