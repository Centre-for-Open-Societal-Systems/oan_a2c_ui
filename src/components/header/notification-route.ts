import { can, type UserType } from '@/features/auth/permissions';
import type { NotificationItem } from '@/features/notifications/api/notification.service';
import { isBankCatalogHidden } from '@/lib/featureFlags';

/** Only link to record views the user holds DocPerm grants to open. */
export function notificationRoute(
  item: NotificationItem,
  permissions: ReadonlyArray<string>,
  userType?: UserType
): string | null {
  const id = item.document_name;
  if (!id?.trim() || permissions.length === 0) return null;

  const has = (grant: string) => permissions.includes(grant);

  switch (item.document_type) {
    case 'A2C Lead':
      return has('A2C Lead:read') ? `/leads/${encodeURIComponent(id)}` : null;
    case 'A2C Loan Product': {
      if (isBankCatalogHidden()) return null;
      const path = can(permissions, 'bank.admin', userType)
        ? '/loan-products'
        : can(permissions, 'bank_products.view', userType)
          ? '/agent-loan-products'
          : null;
      return path ? `${path}?${new URLSearchParams({ product: id })}` : null;
    }
    case 'A2C Loan Application': {
      if (isBankCatalogHidden()) return null;
      const path = can(permissions, 'bank.admin', userType)
        ? '/application-lists'
        : can(permissions, 'bank_staff.portal', userType)
          ? '/agent-application-lists'
          : can(permissions, 'field_applications.view', userType)
            ? '/dev-application-lists'
            : null;
      return path ? `${path}?${new URLSearchParams({ application: id })}` : null;
    }
    default:
      return null;
  }
}
