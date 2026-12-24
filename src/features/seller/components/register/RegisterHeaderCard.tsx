import { useTranslations } from 'next-intl';
import { FormCard } from './FormCard';

export function RegisterHeaderCard() {
  const tx = useTranslations('app');
  return (
    <FormCard>
      <p className="text-[12px] font-bold text-[#6B7280] mb-1">{tx('organisationOnboarding')}</p>
      <h1 className="text-[24px] font-bold text-[#1F2937] mb-2">{tx('registerYourOrganisation')}</h1>
      <p className="text-[#6B7280] text-[14px]">
        {tx('aFewDetailsToConfirmYourOrganisation')}
      </p>
    </FormCard>
  );
}
