// eslint-disable-next-line boundaries/dependencies -- same cross-feature import LeadAssignmentCard already has; usePermission denies by default
import { usePermission } from '@/features/auth/hooks/usePermission';

/** Whether the user may act on a lead, not only read it (the `A2C Lead:work` permission). */
export function useCanWorkLead(): boolean {
  return usePermission('leads.work');
}
