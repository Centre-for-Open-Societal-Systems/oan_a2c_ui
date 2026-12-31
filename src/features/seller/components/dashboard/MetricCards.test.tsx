import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MetricCards } from './MetricCards';

describe('MetricCards (A2C-608)', () => {
  it('shows the four product and application tiles, with no Total Applicants tile', () => {
    render(
      <MetricCards
        totalProducts={7}
        activeProducts={5}
        totalApplications={12}
        pendingLabel="Pending Approvals"
        pendingValue="3"
      />,
    );

    for (const label of ['Active Products', 'Total Products', 'Total Applications', 'Pending Approvals']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByText('Total Applicants')).not.toBeInTheDocument();
  });
});
