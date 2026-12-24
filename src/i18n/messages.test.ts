import { describe, expect, it } from 'vitest';
import am from '../../messages/am.json';
import en from '../../messages/en.json';
import om from '../../messages/om.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>(
    (all, [key, value]) =>
      Object.assign(all, typeof value === 'string' ? { [prefix + key]: value } : flatten(value, `${prefix}${key}.`)),
    {}
  );
}

/** `{name}` arguments and `<tag>` names a message needs the caller to supply. */
const slots = (message: string) => [...new Set(message.match(/\{\w+|<\w+/g) ?? [])].sort();

const english = flatten(en as unknown as Tree);

describe.each([
  ['am', am],
  ['om', om],
])('%s catalog', (_, catalog) => {
  const translated = flatten(catalog as unknown as Tree);

  it('has exactly the English keys', () => {
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
  });

  it('keeps the placeholders of every message', () => {
    for (const [key, message] of Object.entries(translated)) {
      expect(message.trim(), key).not.toBe('');
      expect(slots(message), key).toEqual(slots(english[key]!));
    }
  });
});

describe('known sentences', () => {
  it('maps each English sentence to one key, so it can be looked up by wording', () => {
    const sentences = Object.values(en.known);
    expect(new Set(sentences).size).toBe(sentences.length);
  });
});
