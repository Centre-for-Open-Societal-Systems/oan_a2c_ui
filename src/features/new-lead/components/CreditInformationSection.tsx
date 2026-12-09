import { useAppDispatch, useAppSelector } from '@/store/hooks';
// eslint-disable-next-line boundaries/dependencies -- Credit information shows the product and bank names, which only the marketplace catalog has
import { getCatalog } from '@/features/(farmer-application)/api/farmerApi';
import { AlertCircle, CreditCard, Pencil } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { type CreditInfoFormData } from '../schemas/credit.schema';
import { addCreditInfoThunk, fetchCreditInfoThunk, selectCreditInfo, selectIsLeadFinalized, selectIsLeadVerifiedOrLater, selectVerificationBlocked, updateCreditInfoThunk, type CreditInfo } from '../store/newLeadSlice';
import { CreditInformationModal } from './modals/CreditInformationModal';

export function CreditInformationSection() {
  const dispatch = useAppDispatch();
  const creditInfo = useAppSelector(selectCreditInfo);
  const isFinalized = useAppSelector(selectIsLeadFinalized);
  const verificationBlocked = useAppSelector(selectVerificationBlocked);
  const params = useParams();
  const leadId = params?.id as string;
  const isVerifiedOrLater = useAppSelector(selectIsLeadVerifiedOrLater);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // The entry being edited; null means the modal adds a new one.
  const [editing, setEditing] = useState<CreditInfo | null>(null);
  // Product id → "Name — Bank". The credit entry carries only the product id.
  const [productLabels, setProductLabels] = useState<Record<string, string>>({});

  // A lead has one credit entry (A2C-561): add only while there is none and the lead
  // is not yet verified; edit until the lead is finalized. The backend also refuses
  // an edit once a loan application exists, and says so in the modal.
  const canAdd = creditInfo.length === 0 && !isVerifiedOrLater;
  const canEdit = !isFinalized;

  // Highlight as a verification blocker only if a verify attempt failed and no credit info exists yet.
  const isMissingForVerification = verificationBlocked && creditInfo.length === 0;

  useEffect(() => {
    if (leadId) {
      dispatch(fetchCreditInfoThunk(leadId));
    }
  }, [dispatch, leadId]);

  useEffect(() => {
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
  }, []);

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
  };

  const handleSubmit = async (data: CreditInfoFormData & { productId?: string }) => {
    if (!leadId) return;

    const fields = {
      ...(data.productId ? { loan_product: data.productId } : { loan_type: data.loanType }),
      loan_amount: data.loanAmount.toString(),
      purpose_message: data.purposeMessage,
    };
    if (editing) {
      await dispatch(updateCreditInfoThunk({ leadId, creditInfoId: editing.id, ...fields })).unwrap();
    } else {
      await dispatch(addCreditInfoThunk({ leadId, ...fields })).unwrap();
    }
    closeModal();
  };

  return (
    <section className={`flex flex-col items-center pb-6 gap-6 w-full bg-white border shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl ${isMissingForVerification ? 'border-[#EF4444] border-l-4' : 'border-[#F1F3F4]'}`}>
      <div className="flex flex-row justify-between items-center p-5 pt-4 pb-4 w-full border-b border-[#F1F3F4] font-semibold">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-[#232F34]">
          <CreditCard size={20} className="text-[#6B7280]" />
          Credit Information
          {isMissingForVerification && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-[#DC2626] text-xs font-medium">
              <AlertCircle size={12} />
              Required for verification
            </span>
          )}
        </h2>
        {canAdd && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setIsModalOpen(true);
            }}
            className="flex flex-row justify-center items-center px-4 py-5 gap-2 h-8 bg-white border border-[#16A34A] rounded-lg text-[#16A34A] font-roboto font-bold text-base leading-6 hover:bg-[#F0FDFA] transition-colors"
          >
            + Add
          </button>
        )}
      </div>

      <div className="flex flex-col items-start px-4 sm:px-6 w-full overflow-hidden">
        <div className="w-full overflow-x-auto">
          <div className="w-full min-w-max sm:min-w-0">
            <div className="w-full bg-[#EEF4FB]/50 border-b border-[#D4D4D4] flex flex-row">
              <div className="p-3 px-4 w-[140px] sm:w-[177px] shrink-0">
                <span className="font-inter font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">Loan Product</span>
              </div>
              <div className="p-3 px-4 w-[140px] sm:w-[177px] shrink-0">
                <span className="font-roboto font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">Loan Amount</span>
              </div>
              <div className="p-3 px-4 flex-1 min-w-[150px]">
                <span className="font-roboto font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">Purpose Message</span>
              </div>
              {canEdit && creditInfo.length > 0 && <div className="p-3 px-4 w-[72px] shrink-0" aria-hidden="true" />}
            </div>

            <div className="flex flex-col w-full">
              {creditInfo.map((info) => (
                <div key={info.id} className="flex flex-row w-full border-b border-[#D4D4D4]/50 hover:bg-slate-50 transition-colors">
                  <div className="p-2 px-4 w-[140px] sm:w-[177px] shrink-0 flex flex-col justify-center">
                    <div className="inline-flex items-center px-2.5 py-1 gap-1.5 bg-[#F0FDFA] border border-[#CCFBF1] rounded-md w-fit">
                      <span className="font-inter text-xs leading-4 text-[#1E6865]">
                        {(info.productId && productLabels[info.productId]) || info.type}
                      </span>
                    </div>
                  </div>
                  <div className="p-2 px-4 w-[140px] sm:w-[177px] shrink-0 flex flex-col justify-center">
                    <span className="font-inter text-sm leading-5 text-[#232F34]">
                      {info.amount}
                    </span>
                  </div>
                  <div className="p-2 px-4 flex-1 min-w-[150px] flex flex-col justify-center">
                    <span className="font-roboto font-light text-sm leading-5 text-[#232F34]">
                      {info.purpose}
                    </span>
                  </div>
                  {canEdit && (
                    <div className="p-2 px-4 w-[72px] shrink-0 flex flex-col justify-center items-end">
                      <button
                        type="button"
                        aria-label="Edit credit information"
                        title="Edit"
                        onClick={() => {
                          setEditing(info);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 rounded-md text-[#6B7280] hover:text-[#16A34A] hover:bg-[#F0FDFA] transition-colors"
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {creditInfo.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 w-full animate-in fade-in zoom-in duration-500">
                  <div className="bg-[#F0FDFA] rounded-full p-4 mb-3 border border-[#CCFBF1] shadow-sm">
                    <CreditCard size={32} className="text-[#16A34A] animate-pulse" />
                  </div>
                  <h3 className="text-[#232F34] font-semibold text-[15px]">No credit information added yet</h3>
                  {canAdd && <p className="text-[#6B7280] text-[13px] mt-1">Click the + Add button to record the credit details.</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <CreditInformationModal
        isOpen={isModalOpen}
        onClose={closeModal}
        onSubmit={handleSubmit}
        {...(editing
          ? { initial: { ...(editing.productId ? { productId: editing.productId } : {}), loanType: editing.type, amount: editing.amount, purpose: editing.purpose } }
          : {})}
      />
    </section>
  );
}
