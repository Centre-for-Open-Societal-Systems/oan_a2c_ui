import { describe, expect, it } from 'vitest';
import am from '../../messages/am.json';
import en from '../../messages/en.json';
import om from '../../messages/om.json';
import sentences from './knownSentences.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>(
    (all, [key, value]) =>
      Object.assign(all, typeof value === 'string' ? { [prefix + key]: value } : flatten(value, `${prefix}${key}.`)),
    {}
  );
}

/** `{name}` arguments and `<tag>` names a message needs the caller to supply. */
const slots = (message: string) => [...new Set(message.match(/\{\w+|<\/?\w+/g) ?? [])].sort();

// English shows a known sentence as it is, so en.json has no `known` namespace.
const english = flatten({ ...en, known: sentences });

describe.each([
  ['am', am],
  ['om', om],
])('%s catalog', (_, catalog) => {
  const translated = flatten(catalog);

  it('has exactly the English keys', () => {
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
  });

  it('keeps the placeholders of every message', () => {
    for (const [key, message] of Object.entries(translated)) {
      expect(message.trim(), key).not.toBe('');
      expect(slots(message), key).toEqual(slots(english[key] ?? ''));
    }
  });
});
