import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LoanStage } from '@/lib/api/api.schemas';
import LoanApplicationModal from './LoanApplicationModal';
import type { LoanTableRow } from '../LoanTable';

vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('./useLoanApplicationModal', () => ({
  PINNED_OR_META_KEYS: new Set<string>(),
  useLoanApplicationModal: () => ({ isLoading: false, fullProfile: null, error: null }),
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
  it('offers only later stages and Rejected', () => {
    const select = openPicker('Processed');
    expect(optionLabels(select)).toEqual(['Approved', 'Rejected']);
  });

  it('never lists an earlier stage or the current one', () => {
    const labels = optionLabels(openPicker('Under Review'));
    expect(labels).not.toContain('Received');
    expect(labels).not.toContain('Under Review');
    expect(labels).toEqual(['Processed', 'Approved', 'Rejected']);
  });

  it('lets a stage skip forward and be rejected from the first stage', () => {
    expect(optionLabels(openPicker('Received'))).toEqual(['Under Review', 'Processed', 'Approved', 'Rejected']);
  });

  it('offers nothing for a Completed application', () => {
    render(
      <LoanApplicationModal isOpen onClose={() => {}} data={row('Approved')} stages={STAGES} onStatusChange={() => Promise.resolve()} />
    );
    expect(screen.queryByRole('button', { name: /update status/i })).toBeNull();
    expect(screen.getByText(/can no longer be moved/i)).toBeTruthy();
  });

  it('offers nothing for a Rejected application', () => {
    render(
      <LoanApplicationModal isOpen onClose={() => {}} data={row('Rejected')} stages={STAGES} onStatusChange={() => Promise.resolve()} />
    );
    expect(screen.queryByRole('button', { name: /update status/i })).toBeNull();
  });
});
