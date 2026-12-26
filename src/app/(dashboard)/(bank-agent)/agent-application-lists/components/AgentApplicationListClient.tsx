'use client';

import { useTranslations } from 'next-intl';
import { AccessDenied } from '@/components/AccessDenied';
import { NotificationRecordTarget } from '@/components/header/NotificationRecordTarget';
import { ConnectionError } from '@/components/ConnectionError';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { loanService } from '@/features/loans/api/loan.service';
import {
  BankApplicationRow,
  fetchBankApplicationSummary,
  fetchBankApplications,
  fetchBankStages,
  selectBankApplicationsError,
  selectBankApplicationsLoading,
  selectBankQueryParams,
  selectBankTotalCount,
} from '@/features/loans/store/bankApplicationsSlice';
import {
  fetchBankPipelineStages,
  selectOrderedBankPipelineStages,
} from '@/features/loans/store/loanDashboardSlice';
import { ApiErrorCode, classifyError } from '@/lib/api/apiErrors';
import { logger } from '@/lib/logger';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import AgentApplicationTable from './AgentApplicationTable';
import StatCards from './KPICards';

// A bank user can move an application to another stage from here.
const BankApplicationModal = dynamic(
  () => import('@/features/loans/components/modals/LoanApplicationModal'),
  { ssr: false }
);

// Read-only summary, for the Development Agent.
const ReadOnlyApplicationModal = dynamic(
  () => import('@/features/loans/components/modals/LoanApplicationModalLegacy'),
  { ssr: false }
);

export default function AgentApplicationListClient() {
  return (
    <>
      <NotificationRecordTarget type="application" />
      <ApplicationList />
    </>
  );
}

function ApplicationList() {
  const tx = useTranslations('app');
  const dispatch = useAppDispatch();
  const queryParams = useAppSelector(selectBankQueryParams);
  const error = useAppSelector(selectBankApplicationsError);
  const isLoading = useAppSelector(selectBankApplicationsLoading);
  const totalCount = useAppSelector(selectBankTotalCount);
  const isBankUser = usePermission('bank.view');
  const canChangeStage = usePermission('loan_applications.stage');
  const pipelineStages = useAppSelector(selectOrderedBankPipelineStages);

  const [selectedRow, setSelectedRow] = useState<BankApplicationRow | null>(null);

  const loadApplications = useCallback(
    () => dispatch(fetchBankApplications(queryParams)),
    [dispatch, queryParams]
  );

  useEffect(() => {
    // Abort the in-flight request when the query changes (or on unmount) so a
    // slower earlier response can't overwrite the results for a newer query.
    const promise = loadApplications();
    return () => {
      promise.abort();
    };
  }, [loadApplications]);

  useEffect(() => {
    dispatch(fetchBankApplicationSummary());
    dispatch(fetchBankStages());
  }, [dispatch]);

  // `get_stages` is a bank API: it answers 403 for a Development Agent.
  useEffect(() => {
    if (isBankUser) dispatch(fetchBankPipelineStages());
  }, [dispatch, isBankUser]);

  const refreshList = async () => {
    const results = await Promise.allSettled([loadApplications(), dispatch(fetchBankApplicationSummary())]);
    for (const result of results) {
      if (result.status === 'rejected') logger.error('Refreshing the application list failed', { reason: result.reason });
    }
  };

  const handleStatusChange = async (id: string, status: string, reason?: string) => {
    try {
      await loanService.updateLoanStatus(id, status, reason);
    } catch (error) {
      // A refused change leaves the application as it was; another user may have moved
      // it in the meantime, so show the row as it really is. Not awaited: the error
      // reaches the person at once, and the list catches up behind it.
      void refreshList();
      throw error;
    }
    // The status is already saved at this point, so a failed refresh must not make the
    // change look like it failed; wait for both so the list is current when the modal closes.
    await refreshList();
  };

  const handleView = useCallback((row: BankApplicationRow) => {
    setSelectedRow(row);
  }, []);

  // Same error taxonomy as the loan dashboard: 403 → Access Denied, 5xx /
  // unreachable → retryable connection error. 401 is handled globally by the
  // store middleware (logs out). The connection error only replaces the page
  // when there is nothing already on screen — a failed background refresh keeps
  // the stale table rather than blanking it.
  if (classifyError(error) === ApiErrorCode.Forbidden) {
    return <AccessDenied message={tx('youDonTHavePermissionToView')} />;
  }

  if (error && totalCount === 0 && !isLoading) {
    return <ConnectionError onRetry={loadApplications} />;
  }

  return (
    <div className="mx-auto w-full space-y-4">
      {/* Stat Cards Row */}
      <StatCards />

      <div className="bg-white border border-[#F1F3F4] rounded-2xl shadow-sm flex flex-col">
        {/* Table */}
        <AgentApplicationTable onView={handleView} />
      </div>

      {canChangeStage ? (
        <BankApplicationModal
          isOpen={!!selectedRow}
          onClose={() => setSelectedRow(null)}
          data={selectedRow}
          stages={pipelineStages}
          onStatusChange={handleStatusChange}
        />
      ) : (
        <ReadOnlyApplicationModal
          isOpen={!!selectedRow}
          onClose={() => setSelectedRow(null)}
          data={selectedRow}
        />
      )}
    </div>
  );
}
