import { describe, expect, it } from 'vitest';

import { PORTALS } from '@/app/(portal-account)/login/portals';
import { SSO_MESSAGES } from '@/features/auth/components/SsoSignIn';
import { PASSWORDS_DO_NOT_MATCH_ERROR, PASSWORD_RULES } from '@/lib/api/api.schemas';
import { AUTH_MESSAGES } from '@/lib/authMessages';
import { EMAIL_TOO_LONG_ERROR } from '@/lib/validation/email';
import { validatePersonName } from '@/lib/validation/personName';
import { PHONE_NUMBER_ERROR } from '@/lib/validation/phone';
import sentences from './knownSentences.json';

const listed = new Set(Object.values(sentences));
const unlisted = (texts: (string | null | undefined)[]) => texts.filter((text) => text && !listed.has(text));

describe('known sentences', () => {
  it('lists each sentence once, so it can be looked up by wording', () => {
    expect(listed.size).toBe(Object.keys(sentences).length);
  });

  it('covers the wording of the shared messages and rules', () => {
    expect(
      unlisted([
        ...Object.values(AUTH_MESSAGES),
        ...Object.values(SSO_MESSAGES),
        ...PASSWORD_RULES.flatMap((rule) => [rule.label, rule.message]),
        PASSWORDS_DO_NOT_MATCH_ERROR,
        PHONE_NUMBER_ERROR,
        EMAIL_TOO_LONG_ERROR,
        ...['', 'a', 'a'.repeat(101), '123'].map((name) => validatePersonName(name)),
      ])
    ).toEqual([]);
  });

  it('covers the wording of every portal', () => {
    expect(
      unlisted(
        Object.values(PORTALS).flatMap(({ badge, form }) => [badge, form.heading, form.subtitle, form.usernameLabel])
      )
    ).toEqual([]);
  });
});
