import { authReducer, getMeThunk } from '@/features/auth/store/authSlice';
import { loanService } from '@/features/loans/api/loan.service';
import { loanStagesService } from '@/features/loans/api/loanStages.service';
import { bankApplicationsReducer } from '@/features/loans/store/bankApplicationsSlice';
import { loanDashboardReducer } from '@/features/loans/store/loanDashboardSlice';
import type { LoanStagesData } from '@/lib/api/api.schemas';
import { toast } from '@/lib/toast';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AgentApplicationListClient from './AgentApplicationListClient';

vi.mock('@/features/loans/api/loan.service', () => ({
  loanService: {
    getLoans: vi.fn(),
    getLoanSummary: vi.fn(),
    getLoanMetadata: vi.fn(),
    getFullProfile: vi.fn(),
    updateLoanStatus: vi.fn(),
  },
}));
vi.mock('@/features/loans/api/loanStages.service', () => ({ loanStagesService: { getStages: vi.fn() } }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/header/NotificationRecordTarget', () => ({ NotificationRecordTarget: () => null }));
vi.mock('./KPICards', () => ({ default: () => null }));

const row = vi.hoisted(() => ({ status: 'Under Review' }));
vi.mock('./AgentApplicationTable', () => ({
  default: ({ onView }: { onView: (value: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onView({ id: 'APP-1', application_id: 'APP-1', applicant: 'Abebe Kebede', status: row.status })}
    >
      View
    </button>
  ),
}));

const stages = [
  { stage_id: 'review', label: 'Under Review', sequence: 1, archetype_state: 'In Transition', application_count: 0 },
  { stage_id: 'approved', label: 'Approved', sequence: 2, archetype_state: 'Completed', application_count: 0 },
];

function showList(kind: 'bank_admin' | 'bank_agent' | 'dev_agent') {
  const store = configureStore({
    reducer: { auth: authReducer, bankApplications: bankApplicationsReducer, loanDashboard: loanDashboardReducer },
  });
  store.dispatch({
    type: getMeThunk.fulfilled.type,
    payload: {
      kind,
      email: 'user@bank.test',
      name: 'User',
      permissions:
        kind === 'dev_agent' ? [] : ['A2C Participating Bank:read', 'A2C Loan Application:report'],
    },
  });
  return render(
    <Provider store={store}>
      <AgentApplicationListClient />
    </Provider>
  );
}

// The modal is a lazy-loaded chunk, which can be slow on a busy test worker.
const SLOW = { timeout: 5000 };

async function chooseApproved() {
  fireEvent.click(screen.getByRole('button', { name: 'View' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Update Status' }, SLOW));
  fireEvent.change(screen.getByLabelText('Move to stage'), { target: { value: 'approved' } });
}

describe('changing status from the Application List', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    row.status = 'Under Review';
    // jsdom has no layout, so it does not implement scrolling.
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(loanService.getLoans).mockResolvedValue({ status: 'success', message: '', data: [] } as never);
    vi.mocked(loanService.getLoanSummary).mockResolvedValue({ status: 'success', message: '', data: null } as never);
    vi.mocked(loanService.getLoanMetadata).mockResolvedValue({ status: 'success', message: '', data: { statuses: [] } } as never);
    vi.mocked(loanService.getFullProfile).mockResolvedValue({
      status: 'success',
      message: '',
      data: {
        application_id: 'APP-1',
        status: 'Under Review',
        is_terminal: false,
        allowed_stages: [
          { stage_id: 'approved', label: 'Approved', sequence: 2, archetype_state: 'Completed' },
        ],
      },
    } as never);
    vi.mocked(loanStagesService.getStages).mockResolvedValue({ status: 'success', message: '', data: { stages } } as never);
  });

  it.each(['bank_admin', 'bank_agent'] as const)('lets a %s change the status, then refreshes', async (kind) => {
    vi.mocked(loanService.updateLoanStatus).mockResolvedValue({ status: 'success', message: '', data: null });
    showList(kind);
    await chooseApproved();
    const listCalls = vi.mocked(loanService.getLoans).mock.calls.length;
    const summaryCalls = vi.mocked(loanService.getLoanSummary).mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Application #APP-1 moved to Approved'));
    expect(loanService.updateLoanStatus).toHaveBeenCalledWith('APP-1', 'approved', undefined);
    expect(loanService.getLoans).toHaveBeenCalledTimes(listCalls + 1);
    expect(loanService.getLoanSummary).toHaveBeenCalledTimes(summaryCalls + 1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the server error and keeps the pop-up open when the change fails, and reloads the list', async () => {
    vi.mocked(loanService.updateLoanStatus).mockRejectedValue(new Error('Application was already moved'));
    showList('bank_admin');
    await chooseApproved();
    const listCalls = vi.mocked(loanService.getLoans).mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Application was already moved'));
    expect(toast.success).not.toHaveBeenCalled();
    // Another user may have moved it meanwhile, so the row is shown as it really is.
    await waitFor(() => expect(loanService.getLoans).toHaveBeenCalledTimes(listCalls + 1));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update Status' })).toBeEnabled();
  });

  it('sends one request however often the button is clicked, and waits before saying it worked', async () => {
    vi.mocked(loanService.updateLoanStatus).mockReturnValue(new Promise(() => {}));
    showList('bank_admin');
    await chooseApproved();

    const submit = screen.getByRole('button', { name: 'Update Status' });
    fireEvent.click(submit);
    fireEvent.click(submit);

    expect(loanService.updateLoanStatus).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Updating...' })).toBeDisabled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('renders the backend allowed_stages list unchanged, including earlier stages', async () => {
    const pipeline: LoanStagesData = {
      stages: [
        { stage_id: 'received', label: 'Received', sequence: 1, archetype_state: 'In Transition', application_count: 0 },
        { stage_id: 'review', label: 'Under Review', sequence: 2, archetype_state: 'In Transition', application_count: 0 },
        { stage_id: 'visit', label: 'Field Visit', sequence: 3, archetype_state: 'In Transition', application_count: 0 },
        { stage_id: 'approved', label: 'Approved', sequence: 4, archetype_state: 'Completed', application_count: 0 },
        { stage_id: 'declined', label: 'Declined', sequence: 5, archetype_state: 'Rejected', application_count: 0 },
      ],
    };
    vi.mocked(loanStagesService.getStages).mockResolvedValue({ status: 'success', message: '', data: pipeline });
    vi.mocked(loanService.getFullProfile).mockResolvedValue({
      status: 'success',
      message: '',
      data: {
        application_id: 'APP-1',
        status: 'Under Review',
        is_terminal: false,
        allowed_stages: [
          { stage_id: 'received', label: 'Received', sequence: 1, archetype_state: 'In Transition' },
          { stage_id: 'visit', label: 'Field Visit', sequence: 3, archetype_state: 'In Transition' },
          { stage_id: 'approved', label: 'Approved', sequence: 4, archetype_state: 'Completed' },
          { stage_id: 'declined', label: 'Declined', sequence: 5, archetype_state: 'Rejected' },
        ],
      },
    } as never);
    showList('bank_admin');
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Update Status' }, SLOW));

    const options = within(screen.getByLabelText('Move to stage')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Select a stage...', 'Received', 'Field Visit', 'Approved', 'Declined']);
  });

  it('offers no status change on a completed application', async () => {
    row.status = 'Approved';
    vi.mocked(loanService.getFullProfile).mockResolvedValue({
      status: 'success',
      message: '',
      data: {
        application_id: 'APP-1',
        status: 'Approved',
        is_terminal: true,
        allowed_stages: [],
      },
    } as never);
    showList('bank_admin');
    fireEvent.click(screen.getByRole('button', { name: 'View' }));

    expect(await screen.findByText(/can no longer be moved/, {}, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update Status' })).not.toBeInTheDocument();
  });

  it('stays read-only for a Development Agent', async () => {
    showList('dev_agent');
    fireEvent.click(screen.getByRole('button', { name: 'View' }));

    expect(await screen.findByRole('dialog', {}, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update Status' })).not.toBeInTheDocument();
    expect(loanStagesService.getStages).not.toHaveBeenCalled();
  });
});
