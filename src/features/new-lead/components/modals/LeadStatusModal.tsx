"use client";

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Portal } from '@/components/Portal';
import { AlertTriangle, Ban, Lock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useModalA11y } from '@/hooks/useModalA11y';

export type LeadStatusOutcome = 'Rejected' | null;

interface LeadStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (outcome: LeadStatusOutcome, notes: string) => void;
  variant: 'update' | 'finalize';
  currentStatus: string;
  leadId: string;
  initialOutcome?: LeadStatusOutcome;
}

export default function LeadStatusModal({
  isOpen,
  onClose,
  onConfirm,
  variant,
  currentStatus,
  leadId,
  initialOutcome = 'Rejected',
}: LeadStatusModalProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, onClose);

  useEffect(() => {
    // This modal stays mounted while closed (isOpen just gates the render via
    // the early return below), so its form state must be reset here on
    // reopen rather than relying on unmount/remount to clear stale values.
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotes('');
      setError(null);
    }
  }, [isOpen, initialOutcome]);

  if (!isOpen) return null;

  const isFinalize = variant === 'finalize';
  const normalizedStatus = currentStatus?.toLowerCase() || '';
  const isRejectedDisabled =
    ['rejected', 'processed', 'granted'].includes(normalizedStatus) ||
    normalizedStatus.startsWith('loan ');

  const isFormValid = Boolean(notes.trim()) && !isRejectedDisabled;

  const handleConfirm = () => {
    if (isRejectedDisabled) {
      setError('This lead is already rejected or processed.');
      return;
    }
    if (!notes.trim()) {
      setError('A valid reason/note is required when rejecting a lead.');
      return;
    }
    onConfirm('Rejected', notes.trim());
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-sm p-4">
      {/* Modal Container */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-status-modal-title"
        tabIndex={-1}
        className="relative flex flex-col bg-white border border-[#EDEFF1] shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),_0px_10px_10px_-5px_rgba(0,0,0,0.04)] rounded-xl w-full max-w-[600px] overflow-hidden"
        style={{ maxHeight: '90vh' }}
      >
        {/* Modal Header */}
        <div className="flex flex-row justify-between items-start sm:items-center px-6 py-5 border-b border-[#F1F3F4] min-h-[93px] gap-4 shrink-0">
          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <h2 id="lead-status-modal-title" className="font-inter font-bold text-2xl leading-8 text-[#232F34] m-0">
              {tx('rejectLead')}
            </h2>
            <p className="font-inter font-normal text-base leading-6 text-[#414141] m-0 break-words [overflow-wrap:anywhere]">
              {tx('leadIdCurrent', { leadId: String(leadId) })} {isFinalize && tx('currentStatus', { status: known(currentStatus).toUpperCase() })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-[#F1F3F4] hover:bg-[#E2E8F0] transition-colors shrink-0"
          >
            <X size={20} className="text-[#64748B]" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex flex-col px-6 py-6 gap-8 overflow-y-auto">

          {/* Rejection Summary */}
          <div className="flex items-start gap-4 p-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2]">
            <div className="flex items-center justify-center w-11 h-11 rounded-full bg-[#EF4444] shrink-0">
              <Ban size={22} className="text-white" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-inter font-bold text-base leading-6 text-[#232F34] m-0">
                {tx('markLeadAsRejected')}
              </h3>
              <p className="font-inter font-normal text-sm leading-5 text-[#414141] m-0">
                {isRejectedDisabled
                  ? tx('leadIsAlreadyFinalized')
                  : tx('thisActionIsFinalAndWillLock')}
              </p>
            </div>
          </div>

          {/* Internal Notes */}
          <div className="flex flex-col gap-2">
            <label htmlFor="modal-notes" className="font-inter font-semibold text-base leading-6 text-[#232F34]">
              {tx('rejectionReason')} <span className="text-red-500 ml-1">*</span>
            </label>
            <div className={`flex flex-col border rounded-lg bg-white overflow-hidden transition-all ${
              error ? 'border-red-500 focus-within:ring-1 focus-within:ring-red-500' : 'border-[#E5E7EB] focus-within:border-[#EF4444] focus-within:ring-1 focus-within:ring-[#EF4444]'
            }`}>
              <textarea
                id="modal-notes"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value.substring(0, 500));
                  if (error) setError(null);
                }}
                placeholder={tx('pleaseEnterReasonNotesForMarkingAs')}
                className="w-full h-[104px] p-4 text-base leading-6 text-[#414141] placeholder:text-[#bababa] resize-none outline-none"
              />
            </div>
            {error && (
              <p className="text-red-500 text-xs font-medium m-0 mt-0.5">{known(error)}</p>
            )}
            <div className="flex flex-row justify-between items-center w-full mt-1">
              <span className="font-inter font-normal text-sm leading-4 text-[#9CA3AF]">
                {isFinalize ? tx('thisNoteWillBeAddedToThe') : tx('thisNoteWillBeAddedToTheAlt')}
              </span>
              <span className="font-inter font-normal text-xs leading-4 text-[#D1DACE]">
                {notes.length}/500
              </span>
            </div>
          </div>

          {/* Warning Alert (Only for Finalize) */}
          {isFinalize && (
            <div className="flex flex-row items-start p-4 bg-[#F6F8FA] border-l-4 border-[#F59E0B] rounded-r-lg gap-3">
              <AlertTriangle size={20} className="text-[#F59E0B] shrink-0 mt-[2px]" />
              <div className="flex flex-col gap-1">
                <h5 className="font-inter font-semibold text-base leading-6 text-[#232F34] m-0">{tx('confirmAction')}</h5>
                <p className="font-inter font-normal text-sm leading-5 text-[#9CA3AF] m-0">
                  {tx('onceMarkedAsRejectedThisLeadS')}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col-reverse sm:flex-row justify-end items-center px-6 py-5 bg-[#F6F8FA] border-t border-[#F1F3F4] gap-3 sm:gap-4 font-semibold shrink-0">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-[12px] bg-white border border-[#E5E7EB] rounded-lg font-inter font-semibold text-base leading-6 text-[#3A474E] hover:bg-slate-50 transition-colors"
          >
            {tx('cancel')}
          </button>
          <button
            onClick={handleConfirm}
            disabled={!isFormValid}
            className={`w-full sm:w-auto flex flex-row items-center justify-center gap-2 px-6 py-[12px] rounded-lg font-inter font-semibold text-base leading-6 text-white shadow-[0px_1px_2px_rgba(0,0,0,0.05)] transition-colors ${
              isFormValid ? 'bg-[#EF4444] hover:bg-[#DC2626] cursor-pointer' : 'bg-[#FCA5A5] cursor-not-allowed'
            }`}
          >
            {isFinalize && <Lock size={16} className="text-white font-semibold" />}
            {tx('rejectLead')}
          </button>
        </div>

      </div>
    </div>
  );

  return <Portal>{modalContent}</Portal>;
}
