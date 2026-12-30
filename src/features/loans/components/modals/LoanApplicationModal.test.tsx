import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanApplicationFull, LoanStage } from '@/lib/api/api.schemas';
import LoanApplicationModal from './LoanApplicationModal';
import type { LoanTableRow } from '../LoanTable';

const mockFullProfile = vi.hoisted(() => ({ value: null as Partial<LoanApplicationFull> | null }));

vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('./useLoanApplicationModal', () => ({
  PINNED_OR_META_KEYS: new Set<string>(),
  useLoanApplicationModal: () => ({ isLoading: false, fullProfile: mockFullProfile.value, error: null }),
}));

const stage = (stage_id: string, label: string, sequence: number, archetype_state: string): LoanStage => ({
  stage_id,
  label,
  sequence,
  archetype_state,
  application_count: 0,
});

const STAGES: LoanStage[] = [
  stage('s1', 'Received', 1, 'In Transition'),
  stage('s2', 'Under Review', 2, 'In Transition'),
  stage('s3', 'Processed', 3, 'In Transition'),
  stage('s4', 'Approved', 4, 'Completed'),
  stage('s5', 'Rejected', 5, 'Rejected'),
];

const row = (status: string): LoanTableRow => ({
  id: 'APP-1',
  applicant: 'Abebe Kebede',
  phone: '0911223344',
  loanAmount: '1000',
  type: 'Loan',
  status,
  statusTone: 'neutral',
  updated: '2026-12-01',
  action: '',
  timestamp: null,
});

const openPicker = (status: string) => {
  render(
    <LoanApplicationModal
      isOpen
      onClose={() => {}}
      data={row(status)}
      stages={STAGES}
      onStatusChange={() => Promise.resolve()}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /update status/i }));
  return screen.getByRole('combobox', { name: /move to stage/i });
};

const optionLabels = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((option) => option.textContent)
    .filter((text) => text !== 'Select a stage...');

describe('LoanApplicationModal status picker', () => {
  beforeEach(() => {
    mockFullProfile.value = null;
  });

  it('renders the backend allowed_stages list unchanged, including earlier stages', () => {
    mockFullProfile.value = {
      is_terminal: false,
      allowed_stages: [
        { stage_id: 's1', label: 'Received', sequence: 1, archetype_state: 'In Transition' },
        { stage_id: 's3', label: 'Processed', sequence: 3, archetype_state: 'In Transition' },
        { stage_id: 's4', label: 'Approved', sequence: 4, archetype_state: 'Completed' },
        { stage_id: 's5', label: 'Rejected', sequence: 5, archetype_state: 'Rejected' },
      ],
    };
    const select = openPicker('Under Review');
    expect(optionLabels(select)).toEqual(['Received', 'Processed', 'Approved', 'Rejected']);
  });

  it('hides Update Status when allowed_stages is empty', () => {
    mockFullProfile.value = { is_terminal: false, allowed_stages: [] };
    render(
      <LoanApplicationModal isOpen onClose={() => {}} data={row('Under Review')} stages={STAGES} onStatusChange={() => Promise.resolve()} />
    );
    expect(screen.queryByRole('button', { name: /update status/i })).toBeNull();
  });

  it('offers nothing and shows terminal notice when backend marks is_terminal true', () => {
    mockFullProfile.value = { is_terminal: true, allowed_stages: [] };
    render(
      <LoanApplicationModal isOpen onClose={() => {}} data={row('Approved')} stages={STAGES} onStatusChange={() => Promise.resolve()} />
    );
    expect(screen.queryByRole('button', { name: /update status/i })).toBeNull();
    expect(screen.getByText(/can no longer be moved/i)).toBeTruthy();
  });

  it('offers nothing when backend marks a Rejected application terminal', () => {
    mockFullProfile.value = { is_terminal: true, allowed_stages: [] };
    render(
      <LoanApplicationModal isOpen onClose={() => {}} data={row('Rejected')} stages={STAGES} onStatusChange={() => Promise.resolve()} />
    );
    expect(screen.queryByRole('button', { name: /update status/i })).toBeNull();
  });
});
