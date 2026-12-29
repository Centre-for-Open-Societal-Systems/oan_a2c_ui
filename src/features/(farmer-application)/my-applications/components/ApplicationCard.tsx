"use client";
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { archetypeOf } from '@/features/loans';
import { Award, CheckCircle2, Clock, FileText, XCircle, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { isDraftApplication, type FarmerLoanApplication } from '../../types';
import ApplicationActionModal from './ApplicationActionModal';

export interface CardTheme {
  wrapper: string;
  iconBg: string;
  icon: LucideIcon;
  subtitle: string;
  statValue: string;
  button: string;
  buttonText: string;
}

/**
 * How a card looks, and what its button offers.
 *
 * Keyed by archetype, not by status text. The four themes this replaced were
 * keyed by `'Draft' | 'Under Review' | 'Disbursed' | 'Rejected'` — labels no
 * bank is obliged to use and the API does not return — so in practice every real
 * application fell through to the grey fallback.
 */
export function themeForApplication(application: FarmerLoanApplication): CardTheme {
  switch (archetypeOf(application)) {
    case 'Active':
      return {
        wrapper: 'bg-warning border-warning',
        iconBg: 'bg-gold-wash text-icon-gold',
        icon: Clock,
        subtitle: 'text-ink',
        statValue: 'text-ink',
        button: 'bg-warning hover:brightness-95 text-ink border-2 border-ink',
        buttonText: 'Resume Draft',
      };
    case 'Completed':
      return {
        wrapper: 'bg-green-50 border-green-200',
        iconBg: 'bg-green-100 text-green-600',
        icon: Award,
        subtitle: 'text-green-600',
        statValue: 'text-green-700',
        button: 'bg-brand-green hover:bg-green-700 text-white',
        buttonText: 'Track Application',
      };
    case 'Rejected':
      return {
        wrapper: 'bg-red-50/50 border-red-200',
        iconBg: 'bg-red-100 text-red-600',
        icon: XCircle,
        subtitle: 'text-red-500',
        statValue: 'text-red-600',
        button: 'bg-red-600 hover:brightness-90 text-white',
        buttonText: 'Appeal Decision',
      };
    default:
      return {
        wrapper: 'bg-legacy-f0fafa border-info',
        iconBg: 'bg-info-wash text-icon-cyan',
        icon: FileText,
        subtitle: 'text-ink',
        statValue: 'text-ink',
        button: 'bg-info hover:brightness-95 text-ink',
        buttonText: 'Track Application',
      };
  }
}

export interface ApplicationCardProps {
  applicationId?: string | undefined;
  application: FarmerLoanApplication;
  title: string;
  subtitle: string;
  maxAmount: string;
  interest: string;
  tenure: string;
  repayment: string;
  onApplicationUpdated?: (() => void) | undefined;
}

export default function ApplicationCard({
  applicationId,
  application,
  title,
  subtitle,
  maxAmount,
  interest,
  tenure,
  repayment,
  onApplicationUpdated,
}: ApplicationCardProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const theme = themeForApplication(application);
  const Icon = theme.icon;
  const statusLabel = application.status;
  const isDraft = isDraftApplication(application);

  return (
    <div className={`rounded-xl p-5 flex flex-col justify-between border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 h-full ${theme.wrapper}`}>
      <div>
        <div className="flex items-start gap-3 mb-6">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${theme.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900 text-sm break-words [overflow-wrap:anywhere]">{known(title)}</h3>
            <p className={`text-xs font-medium break-words [overflow-wrap:anywhere] ${theme.subtitle}`}>{known(subtitle)}</p>
          </div>
          {/* The bank's own wording for where this stands — shown as sent, since
              no client-side mapping could be right for every bank. */}
          <span className={`ml-auto shrink-0 max-w-[120px] truncate text-[11px] font-bold px-2 py-0.5 rounded-full border ${theme.wrapper} ${theme.statValue}`} title={known(isDraft ? 'Draft' : statusLabel)}>
            {known(isDraft ? 'Draft' : statusLabel)}
          </span>
        </div>

        <div className="@container mb-6">
          <div className="grid grid-cols-2 @min-[24rem]:grid-cols-4 gap-2">
            <div className="min-w-0 bg-white rounded-lg p-2.5 text-center shadow-sm border border-gray-100">
              <h4 className={`text-md font-bold mb-0.5 truncate ${theme.statValue}`} title={maxAmount}>{maxAmount}</h4>
              <p className="text-[12px] text-gray-500 font-medium leading-tight">{tf('maxAmount')}</p>
            </div>
            <div className="min-w-0 bg-white rounded-lg p-2.5 text-center shadow-sm border border-gray-100">
              <h4 className={`text-md font-bold mb-0.5 truncate ${theme.statValue}`} title={interest}>{interest}</h4>
              <p className="text-[12px] text-gray-500 font-medium leading-tight">{tf('interestPA')}</p>
            </div>
            <div className="min-w-0 bg-white rounded-lg p-2.5 text-center shadow-sm border border-gray-100">
              <h4 className={`text-md font-bold mb-0.5 truncate ${theme.statValue}`} title={tenure}>{tenure}</h4>
              <p className="text-[12px] text-gray-500 font-medium leading-tight">{tf('tenure')}</p>
            </div>
            <div className="min-w-0 bg-white rounded-lg p-2.5 text-center shadow-sm border border-gray-100">
              <h4 className={`text-md font-bold mb-0.5 truncate ${theme.statValue}`} title={repayment}>{repayment}</h4>
              <p className="text-[12px] text-gray-500 font-medium leading-tight">{tf('repaymentSchedule')}</p>
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={() => setIsModalOpen(true)}
        className={`w-full py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors ${theme.button}`}
      >
        <CheckCircle2 className="w-4 h-4" />
        {known(theme.buttonText)}
      </button>

      <ApplicationActionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        applicationId={applicationId}
        application={application}
        title={title}
        subtitle={subtitle}
        maxAmount={maxAmount}
        interest={interest}
        tenure={tenure}
        repayment={repayment}
        modalTitle={known(theme.buttonText)}
        onApplicationUpdated={onApplicationUpdated}
      />
    </div>
  );
}
