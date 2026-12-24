import type { NotificationItem } from '@/features/notifications/api/notification.service';
import { isBankCatalogHidden } from '@/lib/featureFlags';

/** Only link to record views the user holds DocPerm grants to open. */
export function notificationRoute(item: NotificationItem, permissions: ReadonlyArray<string>): string | null {
  const id = item.document_name;
  if (!id?.trim() || permissions.length === 0) return null;

  const has = (grant: string) => permissions.includes(grant);
  const isAdmin =
    has('A2C Participating Bank:write') ||
    has('A2C Participating Bank:create') ||
    has('A2C Participating Bank:delete');
  const isBankUser = has('A2C Participating Bank:read');

  switch (item.document_type) {
    case 'A2C Lead':
      return has('A2C Lead:read') ? `/leads/${encodeURIComponent(id)}` : null;
    case 'A2C Loan Product': {
      if (isBankCatalogHidden()) return null;
      const path = isAdmin
        ? '/loan-products'
        : isBankUser && has('A2C Loan Product:read')
          ? '/agent-loan-products'
          : null;
      return path ? `${path}?${new URLSearchParams({ product: id })}` : null;
    }
    case 'A2C Loan Application': {
      if (isBankCatalogHidden()) return null;
      const path = isAdmin
        ? '/application-lists'
        : isBankUser && has('A2C Loan Application:read')
          ? '/agent-application-lists'
          : has('A2C Loan Application:read') && !has('A2C Farmer Profile:read')
            ? '/dev-application-lists'
            : null;
      return path ? `${path}?${new URLSearchParams({ application: id })}` : null;
    }
    default:
      return null;
  }
}
