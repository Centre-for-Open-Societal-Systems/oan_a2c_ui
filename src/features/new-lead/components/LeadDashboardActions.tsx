'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Button } from '@/components/ui/Button';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { ASSIGNED_LEAD_STATUSES } from '@/features/leads/constants/leads.constants';
import { loanService } from '@/features/loans/api/loan.service';
import LeadStatusModal, { LeadStatusOutcome } from '@/features/new-lead/components/modals/LeadStatusModal';
import { selectIsLeadTerminal, updateLeadStatusThunk } from '@/features/new-lead/store/newLeadSlice';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { createAndVerifyLoanApplicationThunk, setApplicationId } from '@/features/new-loan/store/newLoanFormSlice';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { ApiError } from '@/lib/api/fetchApi';
import { isBankCatalogHidden } from '@/lib/featureFlags';
import { logger } from '@/lib/logger';
import { normalizeLeadId } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface LeadDashboardActionsProps {
    leadId: string;
    status: string;
}

export function LeadDashboardActions({ leadId, status }: LeadDashboardActionsProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
    const [modalAction, setModalAction] = useState<'reject' | null>(null);
    const [isCreatingApp, setIsCreatingApp] = useState(false);
    const [createAppError, setCreateAppError] = useState<string | null>(null);
    const [statusError, setStatusError] = useState<string | null>(null);
    const [existingAppId, setExistingAppId] = useState<string | null>(null);
    const [checkingExisting, setCheckingExisting] = useState(false);
    const canCreateApp = usePermission('loan_applications.create');
    const canReadApp = usePermission('loan_applications.view');
    const canReject = usePermission('leads.reject');
    const isLeadTerminal = useAppSelector(selectIsLeadTerminal);
    const dispatch = useAppDispatch();
    const router = useRouter();

    useEffect(() => {
        if (isBankCatalogHidden()) return;
        const controller = new AbortController();
        const checkExistingApp = async () => {
            const cleanLeadId = normalizeLeadId(leadId);
            if (!cleanLeadId) return;
            setCheckingExisting(true);
            try {
                const appId = await loanService.findApplicationIdByLeadId(cleanLeadId, { signal: controller.signal });
                if (!controller.signal.aborted) {
                    setExistingAppId(appId);
                }
            } catch (err) {
                if (!(err instanceof Error) || err.name !== 'AbortError') {
                    logger.error('Failed to check existing application:', err);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setCheckingExisting(false);
                }
            }
        };
        checkExistingApp();
        return () => {
            controller.abort();
        };
    }, [leadId]);

    const handleNewLoanApplication = async () => {
        setIsCreatingApp(true);
        setCreateAppError(null);
        try {
            await dispatch(createAndVerifyLoanApplicationThunk(leadId)).unwrap();
            router.push(`/leads/${normalizeLeadId(leadId)}/new-loan-application`);
        } catch (e) {
            logger.warn('Failed to create loan application:', e);
            const errorMessage = typeof e === 'string' ? e : (e instanceof Error && e.message) || 'Failed to create loan application';
            setCreateAppError(errorMessage);
        } finally {
            setIsCreatingApp(false);
        }
    };

    const handleModalConfirm = async (outcome: LeadStatusOutcome, notes: string) => {
        try {
            await dispatch(updateLeadStatusThunk({
                leadId,
                status: outcome as string,
                reason: notes.trim()
            })).unwrap();
            if (outcome === 'Rejected') {
                router.push('/leads');
            }
            setModalAction(null);
        } catch (e) {
            const errorMessage = typeof e === 'string' ? e : (e instanceof Error && e.message) || 'Failed to update lead status. Please try again.';
            // Business-rule rejections (e.g. missing credit info/consent) come back as a 4xx and are
            // already shown to the user via the modal + section highlights, so they don't warrant a
            // log. Only genuinely unexpected failures (5xx, network, non-ApiError throws) are logged.
            const status = e instanceof ApiError ? e.status : undefined;
            const isExpectedValidationError = status !== undefined && status >= 400 && status < 500;
            if (!isExpectedValidationError) {
                logger.warn('Failed to update lead status:', e);
            }
            setModalAction(null);
            setStatusError(errorMessage);
        }
    };

    const normalizedStatus = status?.toLowerCase() || '';
    const isFinalized =
        isLeadTerminal !== null
            ? isLeadTerminal
            : normalizedStatus === 'rejected' ||
              normalizedStatus.startsWith('loan ') ||
              ['processed', 'granted'].includes(normalizedStatus);
    const canHaveApplication =
        isFinalized ||
        ['Verified', ...ASSIGNED_LEAD_STATUSES].some((s) => s.toLowerCase() === normalizedStatus);
    const canShowApplicationButton =
        canHaveApplication && (existingAppId || isFinalized ? canReadApp : canCreateApp);

    const actions = [
        {
            key: 'reject',
            label: '✕ Reject',
            variant: 'outline' as const,
            size: 'default' as const,
            disabled: isFinalized,
            onClick: () => setModalAction('reject'),
            visible: canReject && !isFinalized,
        },
        {
            key: 'application',
            label: isCreatingApp ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (isFinalized || existingAppId) ? (
                'Open Application'
            ) : (
                '+ New Loan Application'
            ),
            variant: 'success' as const,
            size: 'wide' as const,
            disabled: !(isFinalized || existingAppId) && (isCreatingApp || checkingExisting),
            onClick: () => {
                if (isFinalized || existingAppId) {
                    if (existingAppId) {
                        dispatch(setApplicationId(existingAppId));
                    }
                    router.push(`/leads/${normalizeLeadId(leadId)}/new-loan-application`);
                } else {
                    handleNewLoanApplication();
                }
            },
            visible: canShowApplicationButton,
        }
    ];

    return (
        <>
            {actions
                .filter(action => action.visible)
                .map(action => (
                    <Button
                        key={action.key}
                        variant={action.variant}
                        size={action.size}
                        disabled={action.disabled}
                        onClick={action.onClick}
                    >
                        {known(action.label)}
                    </Button>
                ))}

            <FeedbackModal
                isOpen={!!createAppError}
                onClose={() => setCreateAppError(null)}
                type="error"
                title={tx('applicationFailed')}
                message={createAppError || ''}
            />

            <FeedbackModal
                isOpen={!!statusError}
                onClose={() => setStatusError(null)}
                type="error"
                title={tx('unableToUpdateStatus')}
                message={statusError || ''}
            />

            <LeadStatusModal
                isOpen={modalAction !== null}
                onClose={() => setModalAction(null)}
                onConfirm={handleModalConfirm}
                variant="finalize"
                currentStatus={status}
                leadId={leadId}
                initialOutcome={modalAction === 'reject' ? 'Rejected' : null}
            />
        </>
    );
}
