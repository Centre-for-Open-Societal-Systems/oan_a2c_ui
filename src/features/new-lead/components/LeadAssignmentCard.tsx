import { useTranslations } from 'next-intl';
// eslint-disable-next-line boundaries/dependencies -- same cross-feature import BankCatalogCard already has; useCan denies by default
import { usePermission } from '@/features/auth/hooks/usePermission';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { Edit } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { assignLeadThunk, fetchLeadProfileThunk, selectAssignmentState, selectIsLeadFinalized } from '..';
import type { AssignableUser } from './modals/AssignOwnerModal';

const AssignOwnerModal = dynamic(() => import('./modals/AssignOwnerModal'), {
  ssr: false,
});
const FeedbackModal = dynamic(() => import('@/components/ui/FeedbackModal').then(mod => mod.FeedbackModal), {
  ssr: false,
});
export function LeadAssignmentCard() {
  const tx = useTranslations('app');
  const { assignment } = useAppSelector(selectAssignmentState);
  const isFinalized = useAppSelector(selectIsLeadFinalized);
  const canWrite = usePermission('leads.assign');
  const dispatch = useAppDispatch();
  const params = useParams();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);

  const handleAssign = async (user: AssignableUser) => {
    const activeLeadId = params?.id as string;
    if (!activeLeadId) {
      setErrorFeedback("Missing Lead ID");
      return;
    }
    const result = await dispatch(assignLeadThunk({
      leadId: activeLeadId,
      assigneeName: user.name,
      assigneeId: user.id,
      email: user.email,
      region: user.region,
      agentKind: user.kind
    }));
    if (assignLeadThunk.rejected.match(result)) {
      setIsModalOpen(false);
      // fetchApi turns every 403 into the bare code FORBIDDEN and drops the backend message.
      setErrorFeedback(
        result.payload === 'FORBIDDEN'
          ? "You can't assign this lead. It may already be assigned to someone else."
          : typeof result.payload === 'string'
            ? result.payload
            : result.error?.message || 'Failed to assign lead'
      );
      return;
    }
    setIsModalOpen(false);
    // Assigning moves the lead's status on the backend; reload it so the page shows the new one.
    dispatch(fetchLeadProfileThunk(activeLeadId));
  };
  const hasAssignment = !!assignment?.assigneeName;
  const canAssignOrReassign = canWrite;

  return (
    <section className="flex flex-col items-start pb-6 w-full bg-white border border-[#F1F3F4] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl">
      <div className="flex flex-row items-center p-5 px-6 w-full border-b border-[#F1F3F4]">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-[#232F34]">
          <Edit size={18} className="text-[#16335A]" />
          {tx('leadAssignment')}
        </h2>
      </div>

      <div className="flex flex-col items-start px-6 pt-6 gap-6 w-full">
        <div className="flex flex-row items-center pb-1 w-full min-w-0 border-b border-[#F1F3F4]">
          <h4 className="font-roboto font-bold text-[16px] leading-8 text-[#16335A] min-w-0 w-full break-words [overflow-wrap:anywhere]">
            {assignment?.assigneeName || tx('unassigned')}
          </h4>
        </div>

        {hasAssignment && (
          <div className="flex flex-col items-start gap-4 w-full">
            {assignment.agentId && (
              <div className="flex flex-row justify-between items-start gap-4 w-full">
                <span className="font-roboto font-normal text-base leading-6 text-[#4B5563] shrink-0 whitespace-nowrap">
                  {tx('agentId')}
                </span>
                <span className="font-roboto font-bold text-base leading-6 text-[#16335A] min-w-0 text-right break-words [overflow-wrap:anywhere]">
                  {assignment.agentId}
                </span>
              </div>
            )}
            {assignment.region && (
              <div className="flex flex-row justify-between items-start gap-4 w-full">
                <span className="font-roboto font-normal text-base leading-6 text-[#4B5563] shrink-0 whitespace-nowrap">
                  {tx('region')}
                </span>
                <span className="font-roboto font-bold text-base leading-6 text-[#16335A] min-w-0 text-right break-words [overflow-wrap:anywhere]">
                  {assignment.region}
                </span>
              </div>
            )}

          </div>
        )}

        {canAssignOrReassign && (
          <button
            type="button"
            disabled={isFinalized}
            onClick={() => setIsModalOpen(true)}
            className={`flex flex-row justify-center items-center px-4 py-3 gap-2 w-full rounded-lg font-roboto font-bold text-base transition-colors mt-2 ${isFinalized
              ? 'bg-[#E5E7EB] border border-[#D1D5DB] text-[#9CA3AF] cursor-not-allowed'
              : 'bg-[#16A34A] text-white hover:bg-[#15803d]'
              }`}
          >
            {hasAssignment ? tx('changeAssignee') : tx('assignOwner')}
          </button>
        )}
      </div>

      {isModalOpen && (
        <AssignOwnerModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          leadId={params?.id as string}
          currentOwnerName={assignment?.assigneeName || ''}
          onAssign={handleAssign}
        />
      )}

      <FeedbackModal
        isOpen={!!errorFeedback}
        onClose={() => setErrorFeedback(null)}
        type="error"
        title="Error"
        message={errorFeedback ?? ''}
      />
    </section>
  );
}
