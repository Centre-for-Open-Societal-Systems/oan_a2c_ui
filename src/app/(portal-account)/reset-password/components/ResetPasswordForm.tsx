'use client';

import { forgotPassword, resetPassword } from '@/features/auth/api/authApi';
import { toast } from '@/lib/toast';
import { strongPasswordSchema } from '@/lib/api/api.schemas';
import { Loader, Spinner } from '@/components/ui/Loader';
import { PasswordRequirements } from '@/components/ui/PasswordRequirements';
import { Eye, EyeOff, KeyRound, Mail, Lock } from 'lucide-react';
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect } from 'react';

const RESEND_COOLDOWN_SECONDS = 60;

function ResetPasswordFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('reset');
  const tForgot = useTranslations('forgot');
  const tSet = useTranslations('setPassword');
  const known = useKnownText();
  
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpIsLinkKey, setOtpIsLinkKey] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    // Seeds form fields from the URL's query params, which can only be read
    // client-side via useSearchParams — can't be computed during render.
    const emailParam = searchParams.get('email');
    const keyParam = searchParams.get('key');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (emailParam) setEmail(emailParam);
    // Arriving from the forgot-password modal means a code was just sent.
    if (emailParam && !keyParam) setResendIn(RESEND_COOLDOWN_SECONDS);
    if (keyParam) {
      setOtp(keyParam);
      setOtpIsLinkKey(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const handleResend = async () => {
    if (!email || resendIn > 0 || isResending) return;
    setIsResending(true);
    try {
      await forgotPassword(email);
      toast.success(known(t('codeSent')));
      setResendIn(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      toast.error(known((error instanceof Error && error.message) || 'Failed to resend code'));
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !otp || !newPassword || !confirmPassword) return;

    if (newPassword !== confirmPassword) {
      toast.error(known(t('mismatch')));
      return;
    }

    const parsed = strongPasswordSchema.safeParse(newPassword);
    if (!parsed.success) {
      toast.error(known(parsed.error.issues[0]?.message ?? 'That password is not strong enough.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword(email, otp, newPassword, otpIsLinkKey);
      toast.success(known(t('success')));
      router.push('/login');
    } catch (error) {
      toast.error(known((error instanceof Error && error.message) || 'Failed to reset password'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center max-w-md w-full mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-10 text-center md:text-left">
        <h1 className="text-[32px] md:text-[40px] font-extrabold text-ink mb-3 tracking-tight">
          {t('title')}
        </h1>
        <p className="text-[16px] text-ink-soft font-medium leading-relaxed">
          {t('intro')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="text-[14px] font-bold text-ink-mid">{tForgot('emailLabel')}</label>
          <div className="relative group">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 group-focus-within:text-brand-green transition-colors" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tForgot('emailPlaceholder')}
              className="w-full pl-12 pr-4 py-3.5 bg-surface-soft border border-line rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green focus:bg-white text-[15px] font-medium transition-all"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[14px] font-bold text-ink-mid">{t('otpLabel')}</label>
          <div className="relative group">
            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 group-focus-within:text-brand-green transition-colors" />
            <input
              type="text"
              required
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value);
                setOtpIsLinkKey(false);
              }}
              placeholder={t('otpPlaceholder')}
              className="w-full pl-12 pr-4 py-3.5 bg-surface-soft border border-line rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green focus:bg-white text-[15px] font-medium transition-all uppercase"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleResend}
              disabled={!email || resendIn > 0 || isResending}
              className="text-[13px] font-semibold text-brand-green disabled:text-gray-400 disabled:cursor-not-allowed hover:underline"
            >
              {resendIn > 0 ? t('resendIn', { seconds: resendIn }) : t('resend')}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[14px] font-bold text-ink-mid">{tSet('newPassword')}</label>
          <div className="relative group">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 group-focus-within:text-brand-green transition-colors" />
            <input
              type={showNewPassword ? 'text' : 'password'}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('newPasswordPlaceholder')}
              className="w-full pl-12 pr-12 py-3.5 bg-surface-soft border border-line rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green focus:bg-white text-[15px] font-medium transition-all"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors"
            >
              {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
            <label className="text-[14px] font-semibold text-ink-mid">{tSet('confirmPassword')}</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                <Lock className="w-5 h-5" />
              </span>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-11 pr-12 py-3 bg-white border border-line-strong rounded-xl text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
        </div>

        <PasswordRequirements password={newPassword} />

        <button
          type="submit"
          disabled={isSubmitting || !email || !otp || !newPassword || !confirmPassword}
          className="w-full bg-brand-green hover:bg-brand-green-dark text-white py-4 rounded-2xl font-extrabold text-[15px] transition-all transform active:scale-[0.98] disabled:opacity-70 disabled:active:scale-100 flex justify-center items-center mt-4 shadow-sm"
        >
          {isSubmitting ? <Spinner size="sm" /> : t('title')}
        </button>
      </form>
    </div>
  );
}

export function ResetPasswordForm() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center">
        <Loader label={null} />
      </div>
    }>
      <ResetPasswordFormContent />
    </Suspense>
  );
}
