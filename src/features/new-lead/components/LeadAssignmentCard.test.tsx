import { authReducer } from '@/features/auth/store/authSlice';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import { assignmentReducer } from '../store/assignmentSlice';
import { newLeadReducer } from '../store/newLeadSlice';
import { LeadAssignmentCard } from './LeadAssignmentCard';

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'LD-1' }) }));

function renderCard({
  kind,
  permissions,
  assigneeName = '',
}: {
  kind: 'marketplace' | 'dev_agent';
  permissions: string[];
  assigneeName?: string;
}) {
  const rootReducer = combineReducers({
    auth: authReducer,
    assignment: assignmentReducer,
    newLead: newLeadReducer,
  });

  const preloadedState = {
    auth: {
      user: {
        kind,
        email: `${kind}@test.com`,
        name: kind,
        permissions,
      },
      status: 'authenticated',
      error: null,
    },
    assignment: {
      assignment: assigneeName ? { agentId: 'AG-1', assigneeName, region: 'Oromia' } : null,
    },
  } as unknown as ReturnType<typeof rootReducer>;

  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
  });

  return render(
    <Provider store={store}>
      <LeadAssignmentCard />
    </Provider>
  );
}

describe('LeadAssignmentCard permissions', () => {
  it('allows platform admin (marketplace) to assign unassigned leads and reassign assigned leads', () => {
    const { unmount } = renderCard({ kind: 'marketplace', permissions: ['A2C Lead:write'] });
    expect(screen.getByRole('button', { name: 'Assign Owner' })).toBeTruthy();
    unmount();

    renderCard({ kind: 'marketplace', permissions: ['A2C Lead:write'], assigneeName: 'Agent One' });
    expect(screen.getByRole('button', { name: 'Change Assignee' })).toBeTruthy();
  });

  it('allows dev_agent to self-assign unassigned leads but hides Change Assignee when already assigned', () => {
    const { unmount } = renderCard({ kind: 'dev_agent', permissions: ['A2C Lead:write'] });
    expect(screen.getByRole('button', { name: 'Assign Owner' })).toBeTruthy();
    unmount();

    renderCard({ kind: 'dev_agent', permissions: ['A2C Lead:write'], assigneeName: 'Agent One' });
    expect(screen.queryByRole('button', { name: 'Change Assignee' })).toBeNull();
  });

  it('hides assignment button when user lacks A2C Lead:write permission', () => {
    renderCard({ kind: 'dev_agent', permissions: ['A2C Lead:read'] });
    expect(screen.queryByRole('button', { name: 'Assign Owner' })).toBeNull();
  });

  it('hides the assignment button when the user has no permissions at all', () => {
    renderCard({ kind: 'dev_agent', permissions: [] });
    expect(screen.queryByRole('button', { name: 'Assign Owner' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change Assignee' })).toBeNull();
  });
});
