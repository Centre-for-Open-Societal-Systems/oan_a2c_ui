'use client';

import { ApplicationIdValue } from '@/components/ApplicationIdValue';
import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Portal } from '@/components/Portal';
import { useModalA11y } from '@/hooks/useModalA11y';
import { formatAmount, formatRate, formatTenure } from '@/lib/format/loanTerms';
import { useAppSelector } from '@/store/hooks';
import { AlertTriangle, Landmark, X } from 'lucide-react';
import { useState } from 'react';
import type { LoanDetailsAPI, LoanFieldsAPI } from '../api/newLead.service';
import { type LoanApplicationAuditEvent, selectLoanApplicationAudit } from '../store/newLeadSlice';

function formatAuditTimestamp(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const datePart = date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

/** The application's loan fields, marking those this update changed. Empty ones are left out. */
function LoanDetails({ details }: { details: LoanDetailsAPI }) {
  const tx = useTranslations('app');

  const amount = (value?: number | null) => (value == null ? null : formatAmount(value));
  // On a bank update the amount is the bank's: the approved one, else the one it reported.
  // The farmer's request is shown only when the bank sent neither.
  const amounts = (values: LoanFieldsAPI): [keyof LoanFieldsAPI, string, string | null][] => {
    const approved: [keyof LoanFieldsAPI, string, string | null] =
      ['approved_amount', tx('amountApproved'), amount(values.approved_amount)];
    if (details.reported_amount == null) {
      return [['requested_amount', tx('amountRequested'), amount(values.requested_amount)], approved];
    }
    return details.approved_amount == null
      ? [['reported_amount', tx('amountReportedByBank'), amount(values.reported_amount)]]
      : [approved];
  };
  const format = (values: LoanFieldsAPI): [keyof LoanFieldsAPI, string, string | null | undefined][] => [
    ...amounts(values),
    ['interest_rate', tx('interestRate'), values.interest_rate == null ? null : formatRate(values.interest_rate)],
    ['tenure_months', tx('tenure'), values.tenure_months == null ? null : formatTenure(values.tenure_months)],
    ['loan_reason', tx('loanPurpose'), values.loan_reason],
  ];
  const before = new Map(format(details.previous ?? {}).map(([field, , value]) => [field, value]));
  const filled = format(details).filter(([, , value]) => value);
  if (filled.length === 0) return null;

  return (
    <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-line-soft">
      {filled.map(([field, label, value]) => (
        <div key={field} className="min-w-0">
          <dt className="text-xs font-medium text-muted">{label}</dt>
          <dd className="font-medium text-ink break-words [overflow-wrap:anywhere]">
            {value}
            {details.previous && field in details.previous && (
              <span className="block text-xs font-normal text-amber-700">
                {before.get(field) ? tx('changedFrom', { value: before.get(field) ?? '' }) : tx('changed')}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BankStatusUpdatesSection() {
  const known = useKnownText();
  const tx = useTranslations('app');
  const auditEvents = useAppSelector(selectLoanApplicationAudit);
  const [selectedEvent, setSelectedEvent] = useState<LoanApplicationAuditEvent | null>(null);
  const dialogRef = useModalA11y<HTMLDivElement>(Boolean(selectedEvent), () => setSelectedEvent(null));

  if (auditEvents.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col items-start pb-6 gap-4 w-full bg-white border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl">
      <div className="flex flex-row items-center p-5 w-full border-b border-legacy-dedede">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-ink">
          <Landmark size={20} className="text-muted" />
          {tx('statusUpdatesFromBanks')}
        </h2>
      </div>

      <div className="w-full px-6 overflow-x-auto">
        <div className="border border-line rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-soft border-b border-line">
                <th className="py-3 px-4 text-sm font-semibold text-ink-mid">{tx('timestamp')}</th>
                <th className="py-3 px-4 text-sm font-semibold text-ink-mid">{tx('bank')}</th>
                <th className="py-3 px-4 text-sm font-semibold text-ink-mid">{tx('status')}</th>
                <th className="py-3 px-4 text-sm font-semibold text-ink-mid w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {auditEvents.map((event) => (
                <tr key={event.id} className="hover:bg-surface-soft/60 transition-colors">
                  <td className="py-3.5 px-4 text-sm text-ink whitespace-nowrap">
                    {formatAuditTimestamp(event.creation)}
                  </td>
                  <td className="py-3.5 px-4 text-sm text-ink max-w-[220px] truncate" title={event.bankName}>
                    {event.bankName}
                  </td>
                  <td className="py-3.5 px-4 text-sm text-ink">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{known(event.statusLabel)}</span>
                      {event.applicationIdMismatch && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-icon-gold border border-icon-gold/25">
                          <AlertTriangle size={12} />
                          {tx('applicationIdMismatch')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-sm text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="text-sm font-medium text-brand-green-dark underline hover:text-brand-green-dark cursor-pointer"
                    >
                      {tx('details')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedEvent && (
        <Portal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="bank-status-detail-title"
              tabIndex={-1}
              className="flex flex-col bg-white border border-legacy-edeff1 shadow-xl rounded-xl w-full max-w-[520px] max-h-[90vh] overflow-hidden"
            >
              <div className="flex flex-row justify-between items-center gap-3 px-6 py-4 border-b border-line-soft">
                <h3 id="bank-status-detail-title" className="font-inter font-bold text-lg text-ink m-0 min-w-0 break-words [overflow-wrap:anywhere]">
                  {known(selectedEvent.statusLabel)}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  aria-label={tx('closeDetails')}
                  className="flex items-center justify-center shrink-0 w-9 h-9 rounded-full bg-line-soft hover:bg-legacy-e2e8f0 transition-colors"
                >
                  <X size={18} className="text-muted-cool" />
                </button>
              </div>

              <div className="flex flex-col gap-3 px-6 py-5 text-sm text-ink-mid overflow-y-auto">
                {selectedEvent.applicationIdMismatch && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900"
                  >
                    <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-1 text-xs min-w-0">
                      <span className="font-semibold">{tx('applicationIdMismatch')}</span>
                      <span>
                        {tx('multipleLoanApplicationIdsHaveBeenRecorded')}
                      </span>
                      {selectedEvent.leadApplicationIds.length > 0 && (
                        <span>
                          {tx('a2cIds')}{' '}
                          <span className="font-medium break-all">
                            {selectedEvent.leadApplicationIds.join(', ')}
                          </span>
                        </span>
                      )}
                      {selectedEvent.leadExternalIds.length > 0 && (
                        <span>
                          {tx('externalBankIds')}{' '}
                          <span className="font-medium break-all">
                            {selectedEvent.leadExternalIds.join(', ')}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-muted block">{tx('bank')}</span>
                    <span className="font-semibold text-ink break-words [overflow-wrap:anywhere]">{selectedEvent.bankName}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-muted block">{tx('timestamp')}</span>
                    <span className="font-medium text-ink break-words [overflow-wrap:anywhere]">{formatAuditTimestamp(selectedEvent.creation)}</span>
                  </div>
                  {selectedEvent.loanApplication && (
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-muted block">{tx('applicationId')}</span>
                      <span className="font-medium text-ink break-words [overflow-wrap:anywhere]">
                        <ApplicationIdValue
                          internalId={selectedEvent.loanApplication}
                          externalId={selectedEvent.externalId}
                        />
                      </span>
                    </div>
                  )}
                  {selectedEvent.owner && (
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-muted block">{tx('updatedBy')}</span>
                      <span className="font-medium text-ink break-all">{selectedEvent.owner}</span>
                    </div>
                  )}
                </div>

                {selectedEvent.loanDetails && <LoanDetails details={selectedEvent.loanDetails} />}

                {selectedEvent.description && (
                  <div className="mt-1">
                    <span className="text-xs font-medium text-muted block mb-1">{tx('details')}</span>
                    <div className="p-3 rounded-lg bg-surface-soft border border-line whitespace-pre-line break-words [overflow-wrap:anywhere] text-ink">
                      {known(selectedEvent.description)}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end px-6 py-3 bg-legacy-f6f8fa border-t border-line-soft">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 bg-white border border-line rounded-lg text-sm font-semibold text-legacy-3a474e hover:bg-slate-50 transition-colors"
                >
                  {tx('close')}
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </section>
  );
}
