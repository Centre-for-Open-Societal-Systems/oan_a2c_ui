import { Suspense } from 'react';
import DevAgentApplyLoanClient from './DevAgentApplyLoanClient';

export default async function DevAgentApplyLoanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <DevAgentApplyLoanClient productId={id} />
    </Suspense>
  );
}
