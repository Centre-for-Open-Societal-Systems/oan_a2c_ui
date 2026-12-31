import { Suspense } from 'react';
import DiscoverLoansClient, { type DiscoverLoansPortal } from './components/DiscoverLoansClient';

export default function DiscoverLoansPage({ portal }: { portal?: DiscoverLoansPortal }) {
  return (
    <div className="p-0 h-full">
      <Suspense fallback={null}>
        <DiscoverLoansClient {...(portal ? { portal } : {})} />
      </Suspense>
    </div>
  );
}
