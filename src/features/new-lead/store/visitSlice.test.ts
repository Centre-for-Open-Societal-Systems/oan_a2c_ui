import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newLeadService } from '../api/newLead.service';
import {
  fetchVisitSchedulesThunk,
  scheduleVisitThunk,
  updateVisitScheduleStatusThunk,
  VISIT_CANNOT_BE_RESCHEDULED_ERROR,
  visitReducer,
} from './visitSlice';

describe('visitReducer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('records an empty authoritative schedule load for the requested lead', () => {
    const state = visitReducer(
      undefined,
      fetchVisitSchedulesThunk.fulfilled([], 'request-1', '#LEAD-1'),
    );

    expect(state.schedulesLoadedForLeadId).toBe('LEAD-1');
    expect(state.visitSchedule).toBeNull();
  });

  it('uses the selected backend action category in visit history', () => {
    const initialState = visitReducer(undefined, { type: 'init' });
    const stateWithHistory = {
      ...initialState,
      visitHistory: [{
        name: 'VISIT-1',
        visit_date: '2027-01-01',
        visit_time: '09:00:00',
        status: 'Scheduled',
        status_category: 'scheduled' as const,
        is_terminal: false,
      }],
    };

    const state = visitReducer(
      stateWithHistory,
      updateVisitScheduleStatusThunk.fulfilled(
        {
          response: { schedule_id: 'VISIT-1', new_status: 'Outcome Recorded' },
          payload: {
            leadId: 'LEAD-1',
            scheduleId: 'VISIT-1',
            status: 'Outcome Recorded',
            category: 'completed',
          },
        },
        'request-2',
        {
          leadId: 'LEAD-1',
          scheduleId: 'VISIT-1',
          status: 'Outcome Recorded',
          category: 'completed',
        },
      ),
    );

    expect(state.visitHistory[0]).toMatchObject({
      status: 'Outcome Recorded',
      status_category: 'completed',
      is_terminal: true,
      can_reschedule: false,
    });
  });

  it('does not create another visit when an existing nonterminal visit cannot be rescheduled', async () => {
    const scheduleVisit = vi.spyOn(newLeadService, 'scheduleVisit');
    const rescheduleVisit = vi.spyOn(newLeadService, 'rescheduleVisit');
    const store = configureStore({
      reducer: { visit: visitReducer },
      preloadedState: {
        visit: {
          visitSchedule: {
            id: 'VISIT-1',
            leadId: 'LEAD-1',
            status: 'Scheduled',
            isTerminal: false,
            canReschedule: false,
            date: '2027-01-01',
          },
          visitHistory: [],
          schedulesLoadedForLeadId: 'LEAD-1',
        },
      },
    });

    const result = await store.dispatch(scheduleVisitThunk({
      leadId: 'LEAD-1',
      date: '2027-01-02',
      time: '09:00 AM',
      location: '',
      agenda: '',
      region: '',
      zone: '',
      woreda: 'Test Woreda',
      kebele: '',
      administrativeArea: 'AREA-1',
    }));

    expect(scheduleVisit).not.toHaveBeenCalled();
    expect(rescheduleVisit).not.toHaveBeenCalled();
    expect(scheduleVisitThunk.rejected.match(result)).toBe(true);
    if (scheduleVisitThunk.rejected.match(result)) {
      expect(result.payload).toBe(VISIT_CANNOT_BE_RESCHEDULED_ERROR);
    }
  });
});
