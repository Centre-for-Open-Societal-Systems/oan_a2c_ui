import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

/**
 * theme.css points several Tailwind shades at one ATI colour (red-600 and red-700, for example), so a
 * `bg-red-500 hover:bg-red-600` button would not change on hover. Use `hover:brightness-90`, an underline
 * or a border for the hover state instead.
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

it('has no hover or active colour that resolves to the same colour as its base class', () => {
  const clashes: string[] = [];
  for (const file of sourceFiles('src')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      const tokens = line.match(/[\w:/.[\]#()-]+/g) ?? [];
      for (const property of ['bg', 'text', 'border']) {
        const base = tokens.filter((t) => t.startsWith(`${property}-`)).map((t) => t.slice(property.length + 1));
        const states = tokens
          .filter((t) => /^(hover|active):/.test(t) && t.replace(/^[a-z]+:/, '').startsWith(`${property}-`))
          .map((t) => ({ token: t, colour: t.replace(/^[a-z]+:/, '').slice(property.length + 1) }));
        for (const { token, colour } of states) {
          for (const b of base) {
            // The same class twice is one branch of a conditional, not a shade clash.
            if (b !== colour && colours.has(b) && colours.get(b) === colours.get(colour)) {
              clashes.push(`${file}:${index + 1} ${property}-${b} -> ${token}`);
            }
          }
        }
      }
    });
  }
  expect(clashes).toEqual([]);
});
