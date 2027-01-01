import { useTranslations } from 'next-intl';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
// eslint-disable-next-line boundaries/dependencies -- Credit information shows the product and bank names, which only the marketplace catalog has
import { getCatalog } from '@/features/(farmer-application)/api/farmerApi';
import { isBankCatalogHidden } from '@/lib/featureFlags';
import { AlertCircle, CreditCard, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCreditInfoThunk, selectCreditInfo, selectIsLeadFinalized, selectVerificationBlocked } from '../store/newLeadSlice';

export function CreditInformationSection({ canWorkLead = true }: { canWorkLead?: boolean }) {
  const tx = useTranslations('app');
  const dispatch = useAppDispatch();
  const creditInfo = useAppSelector(selectCreditInfo);
  const isFinalized = useAppSelector(selectIsLeadFinalized);
  const verificationBlocked = useAppSelector(selectVerificationBlocked);
  const params = useParams();
  const leadId = params?.id as string;
  // Product id → "Name — Bank". The credit entry carries only the product id.
  const [productLabels, setProductLabels] = useState<Record<string, string>>({});

  // A lead has one credit entry: add and edit remain allowed until the lead is rejected
  // or its loan application is Disbursed/Rejected.
  const hideLoanCatalog = isBankCatalogHidden();
  const canAdd = creditInfo.length === 0 && !isFinalized && canWorkLead;
  const canEdit = !isFinalized && canWorkLead;

  // Highlight as a verification blocker only if a verify attempt failed and no credit info exists yet.
  const isMissingForVerification = verificationBlocked && creditInfo.length === 0;

  useEffect(() => {
    if (hideLoanCatalog) return;
    if (leadId) {
      dispatch(fetchCreditInfoThunk(leadId));
    }
  }, [dispatch, hideLoanCatalog, leadId]);

  useEffect(() => {
    if (hideLoanCatalog) return;
    let cancelled = false;
    getCatalog({ limit: 100 })
      .then((res) => {
        if (cancelled) return;
        const labels: Record<string, string> = {};
        for (const p of res?.data?.products || []) {
          labels[p.name] = `${p.product_name} — ${p.bank_name || p.bank}`;
        }
        setProductLabels(labels);
      })
      .catch(() => {
        // Without the catalog the rows fall back to the loan type.
      });
    return () => {
      cancelled = true;
    };
  }, [hideLoanCatalog]);

  const addHref = leadId ? `/loan-discovery?leadId=${encodeURIComponent(leadId)}` : '/loan-discovery';

  if (hideLoanCatalog) return null;

  return (
    <section className={`flex flex-col items-center pb-6 gap-6 w-full bg-white border shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl ${isMissingForVerification ? 'border-danger border-l-4' : 'border-line-soft'}`}>
      <div className="flex flex-row justify-between items-center p-5 pt-4 pb-4 w-full border-b border-line-soft font-semibold">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-ink">
          <CreditCard size={20} className="text-muted" />
          {tx('creditInformation')}
          {isMissingForVerification && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-danger-wash border border-icon-red/25 rounded-md text-icon-red text-xs font-medium">
              <AlertCircle size={12} />
              {tx('requiredForVerification')}
            </span>
          )}
        </h2>
        {canAdd && (
          <Link
            href={addHref}
            className="flex flex-row justify-center items-center px-4 py-5 gap-2 h-8 bg-white border border-brand-green rounded-lg text-brand-green font-roboto font-bold text-base leading-6 hover:bg-brand-wash transition-colors"
          >
            {tx('add')}
          </Link>
        )}
      </div>

      <div className="flex flex-col items-start px-4 sm:px-6 w-full overflow-hidden">
        <div className="@container w-full overflow-x-auto">
          <div className="w-full min-w-max sm:min-w-0">
            <div className="w-full bg-legacy-eef4fb/50 border-b border-legacy-d4d4d4 flex flex-row">
              <div className="p-3 px-4 w-[140px] sm:w-[177px] shrink-0">
                <span className="font-inter font-semibold text-sm leading-4 tracking-wide text-legacy-4f4f58">{tx('loanProduct')}</span>
              </div>
              <div className="p-3 px-4 w-[140px] sm:w-[177px] shrink-0">
                <span className="font-roboto font-semibold text-sm leading-4 tracking-wide text-legacy-4f4f58">{tx('loanAmount')}</span>
              </div>
              <div className="p-3 px-4 flex-1 min-w-[150px]">
                <span className="font-roboto font-semibold text-sm leading-4 tracking-wide text-legacy-4f4f58">{tx('purposeMessage')}</span>
              </div>
              {canEdit && creditInfo.length > 0 && <div className="p-3 px-4 w-[72px] shrink-0" aria-hidden="true" />}
            </div>

            <div className="flex flex-col w-full">
              {creditInfo.map((info) => (
                <div key={info.id} className="flex flex-row w-full border-b border-legacy-d4d4d4/50 hover:bg-slate-50 transition-colors">
                  <div className="p-2 px-4 w-[140px] sm:w-[177px] shrink-0 min-w-0 flex flex-col justify-center">
                    <div className="inline-flex items-center px-2.5 py-1 gap-1.5 bg-brand-wash border border-legacy-ccfbf1 rounded-md w-fit max-w-full">
                      <span className="font-inter text-xs leading-4 text-brand-green min-w-0 break-words [overflow-wrap:anywhere]">
                        {(info.productId && productLabels[info.productId]) || info.type}
                      </span>
                    </div>
                  </div>
                  <div className="p-2 px-4 w-[140px] sm:w-[177px] shrink-0 min-w-0 flex flex-col justify-center">
                    <span className="font-inter text-sm leading-5 text-ink break-words [overflow-wrap:anywhere]">
                      {info.amount}
                    </span>
                  </div>
                  <div className="p-2 px-4 flex-1 min-w-[150px] flex flex-col justify-center">
                    <span className="font-roboto font-light text-sm leading-5 text-ink break-words [overflow-wrap:anywhere]">
                      {info.purpose}
                    </span>
                  </div>
                  {canEdit && (
                    <div className="p-2 px-4 w-[72px] shrink-0 flex flex-col justify-center items-end">
                      <Link
                        href={
                          leadId
                            ? `/loan-discovery?leadId=${encodeURIComponent(leadId)}&creditInfoId=${encodeURIComponent(info.id)}`
                            : '/loan-discovery'
                        }
                        aria-label={tx('editCreditInformation')}
                        title={tx('edit')}
                        className="p-1.5 rounded-md text-muted hover:text-brand-green hover:bg-brand-wash transition-colors"
                      >
                        <Pencil size={16} />
                      </Link>
                    </div>
                  )}
                </div>
              ))}
              {creditInfo.length === 0 && (
                <div className="sticky left-0 flex w-[100cqw] flex-col items-center justify-center px-4 py-12 text-center animate-in fade-in zoom-in duration-500">
                  <div className="bg-brand-wash rounded-full p-4 mb-3 border border-legacy-ccfbf1 shadow-sm">
                    <CreditCard size={32} className="text-brand-green animate-pulse" />
                  </div>
                  <h3 className="text-ink font-semibold text-[15px]">{tx('noCreditInformationAddedYet')}</h3>
                  {canAdd && <p className="text-muted text-[13px] mt-1">{tx('clickTheAddButtonToRecordThe')}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
