import ApplyLoanClient from './components/ApplyLoanClient';

interface ApplyLoanPageProps {
  id: string; // The product slug
  draft?: string | undefined; // A draft application to resume
}

export default function ApplyLoanPage({ id, draft }: ApplyLoanPageProps) {
  return <ApplyLoanClient productId={id} draftId={draft} />;
}
