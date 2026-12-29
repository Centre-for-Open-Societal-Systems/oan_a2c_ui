'use client';

import { ApplicationIdValue } from '@/components/ApplicationIdValue';
import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Portal } from '@/components/Portal';
import { RegistryDataView } from '@/components/registry/RegistryDataView';
import { toast } from '@/lib/toast';
import { useModalA11y } from '@/hooks/useModalA11y';
import type { LoanStage } from '@/lib/api/api.schemas';
import { ChevronDown, Loader2, Package, RefreshCw, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { LoanApplicationFull } from '../../api/loan.service';
import { LoanTableRow } from '../LoanTable';
import { PINNED_OR_META_KEYS, useLoanApplicationModal } from './useLoanApplicationModal';

interface LoanApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: LoanTableRow | null;
  /**
   * The owning bank's pipeline, from `get_stages`. The picker offers exactly
   * these — a bank names its own stages, so there is no fixed set of outcomes
   * to fall back on, and an empty list means the picker is not offered at all.
   */
  stages?: readonly LoanStage[];
  /**
   * `status` is a stage ID the backend resolves against the bank's pipeline.
   * Must reject when the update fails, so the failure can be shown.
   */
  onStatusChange?: (id: string, status: string, reason?: string) => Promise<unknown>;
}

/** Stages an application can no longer be moved out of; the API 400s on these. */
const REJECTED_ARCHETYPE = 'Rejected';
const TERMINAL_ARCHETYPES = new Set(['Completed', REJECTED_ARCHETYPE, 'Cancelled']);

/** Matches the endpoint's own cap on the audit remark. */
const REASON_MAX_LENGTH = 2000;

/** Tone for a stage, taken from its archetype rather than its label — labels are
 *  tenant free text and cannot be matched against a fixed vocabulary. */
function toneForArchetype(archetype: string): { border: string; ring: string; button: string } {
  if (archetype === 'Rejected' || archetype === 'Cancelled') {
    return {
      border: 'border-red-200 bg-red-50/30',
      ring: 'focus:ring-red-500/20 focus:border-red-500',
      button: 'bg-danger hover:bg-danger',
    };
  }
  if (archetype === 'Completed') {
    return {
      border: 'border-emerald-200 bg-emerald-50/30',
      ring: 'focus:ring-emerald-500/20 focus:border-emerald-500',
      button: 'bg-brand-green hover:bg-brand-green-dark',
    };
  }
  return {
    border: 'border-blue-200 bg-blue-50/30',
    ring: 'focus:ring-blue-500/20 focus:border-blue-500',
    button: 'bg-blue-strong hover:bg-legacy-1d4ed8',
  };
}

export default function LoanApplicationModal({ isOpen, onClose, data, stages = [], onStatusChange }: LoanApplicationModalProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const { isLoading, fullProfile: rawProfile } = useLoanApplicationModal(isOpen, data);
  const fullProfile = rawProfile as LoanApplicationFull | null;

  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // A ref as well as state: two clicks can land before the disabled button renders.
  const submittingRef = useRef(false);

  const endRef = useRef<HTMLDivElement>(null);
  const stageSelectRef = useRef<HTMLSelectElement>(null);
  const stageFieldId = useId();
  const reasonFieldId = useId();
  // Closing mid-request would hide whether the change went through.
  const handleClose = () => {
    if (!submittingRef.current) onClose();
  };
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, handleClose);

  useEffect(() => {
    // This modal stays mounted while closed (isOpen just gates the render via
    // the early return below), so its form state must be reset here on
    // reopen rather than relying on unmount/remount to clear stale values.
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsChangingStatus(false);
      setSelectedStageId('');
      setReason('');
    }
  }, [isOpen]);

  if (!isOpen || !data) return null;

  // The stage the application is on now, matched against the bank's pipeline so
  // its archetype can be read. Falls back to no match when a label was renamed
  // between the two requests, which leaves the picker open rather than locked.
  const currentStage = stages.find(
    (stage) =>
      stage.label.toLowerCase() === (data.status || '').toLowerCase() ||
      stage.stage_id.toLowerCase() === (data.status || '').toLowerCase()
  );
  const isTerminal = currentStage ? TERMINAL_ARCHETYPES.has(currentStage.archetype_state) : false;
  // An application only moves forward: a later stage (higher `sequence`, skipping
  // allowed) or Rejected, which is open from any stage that is not final. The API
  // refuses anything else, so offering it would only lead to an error. Moving a
  // stage to itself is not a transition either, and would still write an audit entry.
  // With no match for the current stage there is nothing to compare against, so
  // every other stage is offered and the API decides.
  const availableStages = stages.filter((stage) => {
    if (!currentStage) return true;
    if (stage.stage_id === currentStage.stage_id) return false;
    return stage.sequence > currentStage.sequence || stage.archetype_state === REJECTED_ARCHETYPE;
  });
  const canChangeStatus = Boolean(onStatusChange) && !isTerminal && availableStages.length > 0;

  // Keyed on the archetype, not on the label: 'Approved' and 'Rejected' were the
  // only two labels this recognised, so every stage of a bank that names its
  // pipeline anything else rendered in the same amber "pending" badge.
  const statusBadgeColor =
    currentStage?.archetype_state === 'Completed'
      ? 'bg-emerald-50 text-brand-green-dark border-brand-green-dark/25'
      : currentStage?.archetype_state === 'Rejected' || currentStage?.archetype_state === 'Cancelled'
        ? 'bg-red-50 text-icon-red border-icon-red/25'
        : 'bg-amber-50 text-icon-gold border-icon-gold/25';

  const selectedStage = stages.find((stage) => stage.stage_id === selectedStageId);
  const tone = toneForArchetype(selectedStage?.archetype_state ?? 'In Transition');

  const handleConfirmStatusChange = async () => {
    if (!selectedStage) {
      toast.error(known('Select a status to move this application to'));
      return;
    }
    if (!onStatusChange || submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      // The stage ID, not the label: the endpoint accepts either, and an ID
      // survives a bank renaming its own stage between load and submit.
      await onStatusChange(data.id, selectedStage.stage_id, reason.trim() || undefined);
      toast.success(tx('applicationMoved', { id: String(data.external_id || rawProfile?.external_id || data.id), stage: known(selectedStage.label) }));
      setIsChangingStatus(false);
      onClose();
    } catch (error: unknown) {
      // A thunk's `unwrap` rejects with the message string, a service call with an Error.
      let message = '';
      if (error instanceof Error) message = error.message;
      else if (typeof error === 'string') message = error;
      toast.error(known(message || 'Failed to update loan status'));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleOpenStatusChange = () => {
    setIsChangingStatus(true);
    setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      stageSelectRef.current?.focus();
    }, 100);
  };

  // Extract dynamic values safely from data & fullProfile
  const farmerName = data.applicant || (fullProfile?.first_name || fullProfile?.last_name ? `${fullProfile.first_name || ''} ${fullProfile.last_name || ''}`.trim() : '—');
  const phone = fullProfile?.phone_number || data.phone || '—';
  const externalId = fullProfile?.external_id || data.external_id;
  const loanProduct = fullProfile?.loan_product_name || '—';
  const amount = data.amount || (data.loanAmount && data.loanAmount !== '—' ? `ETB ${data.loanAmount}` : null) || (fullProfile?.loan_amount ? `ETB ${fullProfile.loan_amount.toLocaleString()}` : ('—'));
  const appliedDate = data.updated || data.creation || '—';
  const purpose = fullProfile?.loan_reason || null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="loan-application-modal-title"
        tabIndex={-1}
        className="relative flex flex-col w-full max-w-[620px] bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-brand-green-dark" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="loan-application-modal-title" className="text-lg font-bold text-gray-900 truncate">{tx('applicationDetails')}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 mt-1">
                <span className="font-semibold text-gray-700 break-all">#{externalId || data.id}</span>
                <span className="hidden sm:inline text-gray-400">&bull;</span>
                <span className={`inline-flex max-w-full items-center px-2 py-0.5 rounded-full font-semibold border truncate ${statusBadgeColor}`} title={data.status || tx('pending')}>
                  <span className="mr-1 sm:hidden">&bull;</span>
                  {data.status || tx('pending')}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label={tx('close')}
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="px-6 py-6 overflow-y-auto max-h-[70vh] space-y-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-xs font-medium text-gray-500">{tx('loadingApplicationDetails')}</p>
            </div>
          ) : (
            <>
              {/* Section 1: LOAN DETAILS */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{tx('loanDetails')}</h3>
                <div className="bg-surface-soft rounded-2xl p-5 border border-gray-100 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('applicationIdAlt')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">
                        <ApplicationIdValue internalId={String(data.id)} externalId={externalId} />
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('loanProductAltAlt')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{loanProduct}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('requestedAmount')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{amount}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('submissionDate')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{appliedDate}</p>
                    </div>
                  </div>
                  {purpose && (
                    <div className="pt-2 border-t border-gray-200/60 min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('purposeOfLoan')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{purpose}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: FARMER DETAILS */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{tx('farmerDetails')}</h3>
                <div className="bg-surface-soft rounded-2xl p-5 border border-gray-100 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('fullName')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{farmerName}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{tx('phoneNumberAlt')}</p>
                      <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">{phone}</p>
                    </div>

                    {fullProfile && Object.entries(fullProfile)
                      .filter(([key, value]) =>
                        !PINNED_OR_META_KEYS.has(key) && value != null && value !== '' && typeof value !== 'object'
                      )
                      .map(([key, value]) => {
                        // Some values like source_of_income might be long, so we handle them below or let them span 2 cols if needed.
                        // Here we just render them normally. If we want them to look good, we can just use normal div.
                        return (
                          <div key={key} className={String(value).length > 40 ? "col-span-2 pt-2 border-t border-gray-200/60 min-w-0" : "min-w-0"}>
                            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                              {key.replace(/_/g, ' ')}
                            </p>
                            <p className="text-sm font-bold text-gray-900 mt-0.5 break-words [overflow-wrap:anywhere]">
                              {String(value)}
                            </p>
                          </div>
                        );
                      })
                    }
                  </div>
                </div>
              </div>

              {/* Everything the farmer registries returned (nested, so not in the flat list above) */}
              {!isLoading && fullProfile?.registry_view?.registries?.length ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{tx('detailed')}</h3>
                  <RegistryDataView view={fullProfile.registry_view} bare />
                </div>
              ) : null}

              {/* Section 3: INTERNAL NOTES (Conditional) */}
              {fullProfile?.internal_notes && fullProfile.internal_notes.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{tx('internalNotes')}</h3>
                  <div className="space-y-2">
                    {fullProfile.internal_notes.map((note, idx: number) => (
                      <div key={idx} className="bg-surface-soft rounded-2xl p-4 border border-gray-100 flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {note.author?.[0]?.toUpperCase() || 'N'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 text-sm font-bold text-gray-900 break-words [overflow-wrap:anywhere]">{note.author || tx('officer')}</p>
                            <span className="shrink-0 text-xs text-gray-400">{note.timestamp || ''}</span>
                          </div>
                          <p className="text-sm text-gray-600 mt-1 break-words [overflow-wrap:anywhere]">{known(note.message)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Change Form */}
              {isChangingStatus && (
                <div className={`border-2 rounded-2xl p-5 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200 ${tone.border}`}>
                  <h4 className="text-sm font-bold text-gray-900">{tx('updateStatus')}</h4>

                  <div>
                    <label htmlFor={stageFieldId} className="block text-xs font-bold text-gray-700 mb-1.5">
                      {tx('moveToStage')}
                    </label>
                    <div className="relative">
                      <select
                        id={stageFieldId}
                        ref={stageSelectRef}
                        value={selectedStageId}
                        onChange={(e) => setSelectedStageId(e.target.value)}
                        className={`w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 appearance-none ${tone.ring}`}
                      >
                        <option value="">{tx('selectAStage')}</option>
                        {availableStages.map((stage) => (
                          <option key={stage.stage_id} value={stage.stage_id}>
                            {known(stage.label)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {selectedStage?.description && (
                      <p className="mt-1.5 text-xs text-gray-500">{known(selectedStage.description)}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor={reasonFieldId} className="block text-xs font-bold text-gray-700 mb-1.5">
                      {tx('reasonOptional')}
                    </label>
                    <textarea
                      id={reasonFieldId}
                      rows={3}
                      value={reason}
                      maxLength={REASON_MAX_LENGTH}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={tx('recordedOnTheApplicationSAuditTimeline')}
                      className={`w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 ${tone.ring}`}
                    />
                    <p className="mt-1 text-right text-xs text-gray-400">
                      {reason.length} / {REASON_MAX_LENGTH}
                    </p>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setIsChangingStatus(false);
                        setSelectedStageId('');
                        setReason('');
                      }}
                      className="w-full sm:w-auto px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-xl text-sm transition-colors flex justify-center"
                    >
                      {tx('cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmStatusChange}
                      disabled={!selectedStage || isSubmitting}
                      aria-busy={isSubmitting}
                      className={`w-full sm:w-auto px-5 py-2 text-white font-bold rounded-xl text-sm transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-50 flex justify-center ${tone.button}`}
                    >
                      {isSubmitting ? tx('updating') : tx('updateStatus')}
                    </button>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center sm:justify-between gap-4 bg-white">
          <div className="w-full sm:w-auto text-center sm:text-left">
            {/* Terminal applications accept no further transitions — the endpoint
                rejects them outright, so say why the control is absent rather than
                offering a button that can only fail. */}
            {!isChangingStatus && isTerminal && (
              <p className="text-sm font-medium text-gray-500">
                {tx('cannotMove', { stage: known(String(currentStage?.label ?? data.status)) })}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-lg text-sm transition-colors flex justify-center"
            >
              <span className='font-semibold'>{tx('close')}</span>
            </button>

            {!isChangingStatus && canChangeStatus && (
              <button
                type="button"
                onClick={handleOpenStatusChange}
                className="w-full sm:w-auto px-6 py-2.5 bg-brand-green hover:bg-brand-green-dark text-white font-bold rounded-lg text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="font-semibold">{tx('updateStatus')}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );

  return <Portal>{modalContent}</Portal>;
}
