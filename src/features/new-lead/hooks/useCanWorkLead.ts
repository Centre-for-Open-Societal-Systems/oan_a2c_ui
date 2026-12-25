// eslint-disable-next-line boundaries/dependencies -- same cross-feature import LeadAssignmentCard already has; useCan denies by default
import { useCan } from '@/features/auth/hooks/useCan';

/**
 * False for a Bank Admin, who views leads without working them. Mirrors the backend's rule:
 * someone who manages a bank and may not write leads. Agents manage no bank, so they keep
 * their controls, including while the permissions are still loading.
 */
export function useCanWorkLead(): boolean {
  const canWriteLead = useCan('A2C Lead', 'write');
  const managesBank = useCan('A2C Participating Bank', 'write');
  return canWriteLead || !managesBank;
}
