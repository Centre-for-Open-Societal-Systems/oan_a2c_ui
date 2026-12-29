import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Portal } from '@/components/Portal';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { ConsentEvidence } from '../ConsentRequestOptions';
// Imported from the slice directly, not the feature barrel: the barrel now also
// exports the consent sections, and one of those renders this modal — going
// through it would close an import cycle for no benefit.
import { selectConsentState, verifyOtpThunk, type ConsentAudience } from '../../store/consentSlice';
// eslint-disable-next-line boundaries/dependencies -- refresh lead status when backend rejects lead after OTP exhaustion
import { fetchLeadDetailsThunk } from '@/features/new-lead/store/farmerSlice';

// Seconds the farmer must wait before a code can be resent.
const RESEND_COOLDOWN_SECONDS = 60;

interface OTPVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  farmerId: string;
  maskedPhone?: string;
  /** Re-requests an OTP. Resolves to true when a new code was sent. */
  onResend?: () => Promise<boolean>;
  /**
   * The lead the consent is anchored on. Optional so the Development Agent's
   * `/leads/[id]` route keeps working off the route param; the farmer's apply
   * page has no such param and passes the lead it created explicitly.
   */
  leadId?: string | undefined;
  audience?: ConsentAudience | undefined;
  evidence?: ConsentEvidence | undefined;
  onVerified?: () => void;
}

export function OTPVerificationModal({ isOpen, onClose, farmerId: _farmerId, maskedPhone, onResend, leadId: leadIdProp, audience = 'agent', evidence, onVerified }: OTPVerificationModalProps) {
  const tc = useTranslations('consent');
  const known = useKnownText();
  const dispatch = useAppDispatch();
  const { isVerifyingOtp, otpAttemptsLeft, otpSendsLeft, isOtpLocked, leadRejectedOnOtp } = useAppSelector(selectConsentState);
  const params = useParams();
  const leadId = leadIdProp || (audience === 'agent' ? (params?.id as string) : undefined) || '';

  const [otp, setOtp] = useState<string[]>(Array(6).fill(''));
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    // This modal stays mounted while closed (isOpen just gates the render via
    // the early return below), so its form state must be reset here on
    // reopen rather than relying on unmount/remount to clear stale values.
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOtp(Array(6).fill(''));
      setError(null);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      // Auto-focus first input when opened
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [isOpen]);

  // Tick down the resend cooldown while the modal is open.
  useEffect(() => {
    if (!isOpen || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, resendCooldown]);

  if (!isOpen) return null;

  const handleResend = async () => {
    if (!onResend || resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError(null);
    try {
      const sent = await onResend();
      if (sent) {
        setOtp(Array(6).fill(''));
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        inputRefs.current[0]?.focus();
      } else {
        setError('Failed to resend code. Please try again.');
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;

    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);

    // Auto-advance to next input
    if (value !== '' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text/plain').slice(0, 6).split('');
    if (pastedData.some((char: string) => isNaN(Number(char)))) return;

    const newOtp = [...otp];
    pastedData.forEach((char: string, index: number) => {
      if (index < 6) newOtp[index] = char;
    });
    setOtp(newOtp);

    // Focus last filled input
    const focusIndex = Math.min(pastedData.length, 5);
    inputRefs.current[focusIndex]?.focus();
  };

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length < 6) {
      setError('Please enter all 6 digits.');
      return;
    }

    setError(null);
    if (audience === 'agent' && !leadId) {
      setError("Missing Lead ID. Please try again.");
      return;
    }

    const result = await dispatch(verifyOtpThunk({ otp_code: code, leadId: leadId || undefined, evidence }));
    if (verifyOtpThunk.fulfilled.match(result)) {
      onVerified?.();
      onClose(); // Verification successful, close modal
    } else {
      const payload = result.payload;
      setError(payload?.message || 'Verification failed. Please try again.');
      if (payload?.leadRejected && leadId) {
        void dispatch(fetchLeadDetailsThunk({ leadId }));
      }
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-sm p-4">
      <div className="relative flex flex-col bg-white rounded-[10px] w-full max-w-[605px] overflow-hidden shadow-2xl">

        {/* Header */}
        <div className="flex flex-row justify-between items-center px-6 h-[77px] border-b border-[#E5E7EB]">
          <h2 className="font-roboto font-bold text-[18px] leading-7 text-[#111827] m-0">
            {tc('otpTitle')}
          </h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-7 h-7 rounded border border-[#0A0A0A] hover:bg-gray-100 transition-colors"
          >
            <X size={16} className="text-[#0A0A0A]" />
          </button>
        </div>

        {/* Body Container */}
        <div className="flex flex-col px-6 pt-6 gap-4 pb-6">

          {/* Consent Summary */}
          <div className="flex flex-col items-start p-4 bg-[#EFF6FF] border border-[#DBEAFE] rounded-lg">
            <div className="flex flex-row items-start gap-3">
              <div className="mt-[2px] shrink-0 text-[#3B82F6]">
                <ShieldCheck size={16} className="fill-[#3B82F6] text-white" />
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="font-inter font-medium text-[14px] leading-5 text-[#1E3A8A] m-0">
                  {tc('authorization')}
                </h4>
                <p className="font-inter font-normal text-[12px] leading-5 text-[#1E40AF] m-0">
                  {audience === 'farmer'
                    ? tc('otpMeaningFarmer')
                    : tc('otpMeaningAgent')}
                </p>
              </div>
            </div>
          </div>

          {/* OTP Verification Area */}
          <div className="flex flex-col justify-center items-center p-6 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl h-[387.5px]">
            <div className="flex flex-col items-center gap-2 max-w-[384px] w-full">

              {/* Icon Circle */}
              <div className="flex justify-center items-center w-16 h-16 bg-white border border-[#F3F4F6] rounded-full shadow-[0px_1px_2px_rgba(0,0,0,0.05)] mb-2">
                <Check size={24} className="text-[#22C55E]" strokeWidth={3} />
              </div>

              {/* Text */}
              <h3 className="font-inter font-bold text-[18px] leading-7 text-center text-[#111827] m-0">
                {tc('enterCode')}
              </h3>
              <p className="font-inter font-normal text-[14px] leading-5 text-center text-[#6B7280] m-0">
                {tc(audience === 'farmer' ? 'codeSentFarmer' : 'codeSentAgent', {
                  phone: maskedPhone && /\d/.test(maskedPhone) ? ` ${maskedPhone}` : '',
                })}
              </p>

              {/* Inputs */}
              <div className="flex flex-row justify-center items-center py-4 gap-1 sm:gap-2 w-full">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    disabled={isOtpLocked || isVerifyingOtp}
                    className="flex flex-col items-center justify-center w-10 sm:w-12 h-12 sm:h-14 bg-white border border-[#D1D5DB] rounded-lg font-inter font-bold text-[16px] sm:text-[20px] leading-6 text-center text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:border-[#16A34A] transition-all disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                  />
                ))}
              </div>

              {otpAttemptsLeft !== null && !isOtpLocked && !(error && /attempt/i.test(error)) && (
                <p className="text-xs font-medium text-[#6B7280] -mt-2 mb-1">
                  Attempts remaining: {otpAttemptsLeft}
                </p>
              )}

              {error && (
                <p className="text-red-500 text-sm font-medium text-center -mt-1 mb-2">{known(error)}</p>
              )}

              {leadRejectedOnOtp && (
                <p className="text-red-600 text-xs font-medium text-center -mt-1 mb-2">
                  This lead has been rejected due to OTP verification failure.
                </p>
              )}

              {/* Verify Button */}
              <button
                onClick={handleVerify}
                disabled={isVerifyingOtp || isOtpLocked}
                className="flex flex-row justify-center items-center px-4 py-[10px] w-full h-[42px] bg-[#16A34A] hover:bg-[#15803D] shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md font-inter font-medium text-[14px] leading-5 text-white transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                <span className='font-semibold'>{isVerifyingOtp ? tc('verifying') : tc('verify')}</span>
              </button>

              {/* Resend */}
              {!isOtpLocked && otpSendsLeft !== 0 && (
              <div className="flex flex-row items-center justify-center gap-1 mt-2">
                <span className="font-inter font-normal text-[14px] leading-5 text-[#6B7280]">
                  {tc('noCode')}
                </span>
                {resendCooldown > 0 ? (
                  <span className="font-inter font-medium text-[14px] leading-5 text-[#9CA3AF]">
                    {tc('resendIn', { seconds: resendCooldown })}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={isResending || !onResend}
                    className="font-inter font-medium text-[14px] leading-5 text-[#16A34A] hover:text-[#15803D] transition-colors disabled:text-[#9CA3AF] disabled:cursor-not-allowed"
                  >
                    {isResending ? tc('resending') : tc('resend')}
                  </button>
                )}
              </div>
              )}

            </div>
          </div>
        </div>

      </div>
    </div>
  );

  return <Portal>{modalContent}</Portal>;
}
