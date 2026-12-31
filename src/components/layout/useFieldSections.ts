import type { NavItem, NavSection } from '@/components/Sidebar';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { FileText, Search, Users } from 'lucide-react';
import { useMemo } from 'react';

/** The sidebar of a user outside a bank (Development Agent, ATI Helpdesk). */
export function useFieldSections(): NavSection[] {
  const canReadLeads = usePermission('leads.view');
  const canDiscoverLoans = usePermission('loan_discovery.view');
  const canReadApplications = usePermission('field_applications.view');

  return useMemo(() => {
    const items: NavItem[] = [];
    if (canReadLeads) {
      items.push({
        path: '/leads',
        activePaths: ['/leads', '/leads/new'],
        label: 'Leads Dashboard',
        icon: Users,
      });
    }
    if (canDiscoverLoans) {
      items.push({
        path: '/loan-discovery',
        activePaths: ['/loan-discovery'],
        // Same page, same name as the farmer's at /discover-loans. The routes have
        // to differ -- two route groups cannot both own /discover-loans -- but the
        // label is what people read, and one surface should have one name.
        label: 'Discover Loans',
        icon: Search,
      });
    }
    if (canReadApplications) {
      items.push({
        path: '/dev-application-lists',
        activePaths: ['/dev-application-lists'],
        label: 'Application List',
        icon: FileText,
      });
    }
    return [{ title: 'DASHBOARDS', items }];
  }, [canReadLeads, canDiscoverLoans, canReadApplications]);
}
