import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { FormCard } from './FormCard';

interface RegisterFooterCardProps {
  isLoading: boolean;
  isAgreed: boolean;
  onBack: () => void;
}

export function RegisterFooterCard({ isLoading, isAgreed, onBack }: RegisterFooterCardProps) {
  const tx = useTranslations('app');
  return (
    <FormCard bodyClassName="flex items-center justify-between">
      <button
        type="button"
        onClick={onBack}
        className="px-6 py-2.5 border border-line-strong text-ink-mid rounded-lg font-bold text-[14px] hover:bg-gray-50 transition-colors flex items-center space-x-2"
      >
        <ArrowLeft size={16} />
        <span>{tx('back')}</span>
      </button>

      <button
        type="submit"
        disabled={isLoading || !isAgreed}
        className="px-6 py-2.5 bg-brand-green hover:bg-brand-green-dark text-white rounded-lg font-bold text-[14px] transition-all duration-300 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-green shadow-sm"
      >
        {isLoading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>{tx('registering')}</span>
          </>
        ) : (
          <>
            <span>{tx('registerOrganization')}</span>
            <ArrowRight size={16} />
          </>
        )}
      </button>
    </FormCard>
  );
}
