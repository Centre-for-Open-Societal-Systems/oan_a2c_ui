import { describe, expect, it } from 'vitest';
import { assignmentReducer, fetchAssignmentInfoThunk, setHeldAssignment } from './assignmentSlice';

const arg = { id: 'agent@oan.com', name: 'Abebe Kebede' };
const fulfilled = (payload: unknown[], a: { id: string; name?: string } = arg) =>
  ({ type: fetchAssignmentInfoThunk.fulfilled.type, payload, meta: { arg: a } }) as never;

describe('assignmentSlice', () => {
  it('setHeldAssignment shows the held assignee with no agent id', () => {
    const state = assignmentReducer(undefined, setHeldAssignment('Abebe Kebede'));
    expect(state.assignment).toEqual({ agentId: '', assigneeName: 'Abebe Kebede', region: '' });
  });

  it('uses the user found by the lookup', () => {
    const state = assignmentReducer(
      undefined,
      fulfilled([{ agent_id: 'A1', full_name: 'Abebe K.', region: 'Oromia' }]),
    );
    expect(state.assignment).toEqual({ agentId: 'A1', assigneeName: 'Abebe K.', region: 'Oromia' });
  });

  it('falls back to the passed name when the lookup returns an empty full_name', () => {
    const state = assignmentReducer(undefined, fulfilled([{ agent_id: 'A1', full_name: '', region: '' }]));
    expect(state.assignment?.assigneeName).toBe('Abebe Kebede');
  });

  it('falls back to the id when there is no name either', () => {
    const state = assignmentReducer(undefined, fulfilled([], { id: 'agent@oan.com' }));
    expect(state.assignment?.assigneeName).toBe('agent@oan.com');
  });
});
