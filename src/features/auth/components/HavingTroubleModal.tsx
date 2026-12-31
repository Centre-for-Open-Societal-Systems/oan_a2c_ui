'use client';

import { useTranslations } from 'next-intl';
import { useModalA11y } from '@/hooks/useModalA11y';
import { Check, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

interface HavingTroubleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HavingTroubleModal({ isOpen, onClose }: HavingTroubleModalProps) {
  const tx = useTranslations('app');
  const [inputValue, setInputValue] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, onClose);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        setInputValue('');
        setIsSuccess(false);
        setIsSubmitting(false);
      }, 300); // Wait for modal fade out animation
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    setIsSubmitting(true);
    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200">
      <div
        ref={dialogRef}
        className="relative w-full max-w-[448px] rounded-[16px] bg-white p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 sm:right-6 sm:top-6 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          aria-label={tx('closeModal')}
        >
          <X size={20} strokeWidth={2.5} />
        </button>

        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-4 sm:py-8 text-center animate-in fade-in zoom-in-95 duration-300">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-green/10 mb-5">
              <Check className="h-8 w-8 text-brand-green" strokeWidth={3} />
            </div>
            <h3 className="mb-2 text-[20px] sm:text-[24px] font-bold text-ink">{tx('checkYourInbox')}</h3>
            <p className="mb-8 text-muted text-[14px] sm:text-[16px] leading-relaxed">
              {tx('weVeSentARecoveryLinkTo')} <span className="font-semibold text-gray-900 break-all">{inputValue}</span>{tx('pleaseCheckYourMessages')}
            </p>
            <button
              onClick={onClose}
              className="w-full h-[46px] rounded-lg bg-brand-green text-white font-bold text-[14px] transition-colors hover:bg-brand-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green shadow-[0px_1px_2px_rgba(0,0,0,0.05)]"
            >
              {tx('backToLogin')}
            </button>
          </div>
        ) : (
          <>
            <h2 id="modal-title" className="text-[24px] sm:text-[28px] font-bold text-ink leading-tight mb-2">
              {tx('accountRecovery')}
            </h2>
            <p className="text-muted text-[14px] sm:text-[16px] leading-relaxed mb-6">
              {tx('enterYourRegisteredPhoneNumberOrEmail')}
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label htmlFor="recovery-input" className="sr-only">{tx('phoneNumberOrEmail')}</label>
                <input
                  id="recovery-input"
                  type="text"
                  placeholder={tx('enterPhoneNumberOrEmail')}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className="w-full h-[48px] rounded-lg bg-page border-0 px-4 text-[14px] text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-green transition-shadow"
                  required
                />
              </div>

              <div className="flex flex-col sm:flex-row-reverse gap-3 mt-4">
                <button
                  type="submit"
                  disabled={isSubmitting || !inputValue.trim()}
                  className="w-full sm:w-auto sm:min-w-[140px] h-[40px] rounded-lg bg-brand-green text-white font-medium text-[14px] transition-colors hover:bg-brand-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? tx('sending') : tx('sendRecoveryLink')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto sm:min-w-[100px] h-[40px] rounded-lg border border-line-strong bg-white text-ink-mid font-medium text-[14px] transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-mid"
                >
                  {tx('cancel')}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
