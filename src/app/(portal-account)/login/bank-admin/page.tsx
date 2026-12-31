import { PortalShell } from '@/app/(portal-account)/components/PortalShell';
import { PortalSignIn } from '@/app/(portal-account)/login/components/PortalSignIn';
import { PORTALS } from '@/app/(portal-account)/login/portals';
import { listLoginProviders } from '@/lib/iamSession';

export default async function BankAdminLoginPage() {
  const providers = await listLoginProviders();

  return (
    <PortalShell badge={PORTALS['bank-admin'].badge} backHref="/login">
      <PortalSignIn portal="bank-admin" providers={providers} />
    </PortalShell>
  );
}
