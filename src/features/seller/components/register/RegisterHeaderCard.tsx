import { useTranslations } from 'next-intl';
import { FormCard } from './FormCard';

export function RegisterHeaderCard() {
  const tx = useTranslations('app');
  return (
    <FormCard>
      <p className="text-[12px] font-bold text-muted mb-1">{tx('organisationOnboarding')}</p>
      <h1 className="text-[24px] font-bold text-ink mb-2">{tx('registerYourOrganisation')}</h1>
      <p className="text-muted text-[14px]">
        {tx('aFewDetailsToConfirmYourOrganisation')}
      </p>
    </FormCard>
  );
}
