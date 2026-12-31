'use client';

import { useTranslations } from 'next-intl';

interface ApplicationIdValueProps {
  /** Our own id (APP-YYYY-NNNNN). */
  internalId: string;
  /** The bank's id, once the bank has sent one. */
  externalId?: string | null | undefined;
}

/**
 * The application id a user quotes to the bank. The bank's id is the one shown;
 * ours follows as a smaller internal reference. Until the bank sends one, ours is
 * shown and marked as pending. Takes the surrounding text style.
 */
export function ApplicationIdValue({ internalId, externalId }: ApplicationIdValueProps) {
  const tx = useTranslations('app');

  return (
    <span className="inline-flex flex-col">
      <span className="break-all">{externalId || internalId}</span>
      <span className="text-xs font-normal normal-case tracking-normal opacity-70">
        {externalId ? tx('internalReference', { id: internalId }) : tx('pendingBankReference')}
      </span>
    </span>
  );
}
