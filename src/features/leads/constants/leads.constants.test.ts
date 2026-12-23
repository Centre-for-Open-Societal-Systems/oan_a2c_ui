import { describe, expect, it } from 'vitest';
import { KPI_CARDS_LAYOUT, LEAD_STATUS_MAP, STATUS_OPTS, STATUS_STYLE_MAP, statusDisplayName, statusStyleFor } from './leads.constants';

describe('statusStyleFor', () => {
  it('matches a multi-word status ignoring case', () => {
    expect(statusStyleFor('assigned to bank agent')).toBe(STATUS_STYLE_MAP['Assigned to Bank Agent']);
    expect(statusStyleFor('ACTIVE')).toBe(STATUS_STYLE_MAP.Active);
  });

  it('returns undefined for an unknown or empty status', () => {
    expect(statusStyleFor('Processed')).toBeUndefined();
    expect(statusStyleFor(undefined)).toBeUndefined();
  });
});

describe('lead status constants', () => {
  it('give every status filter option a style', () => {
    for (const status of STATUS_OPTS.filter((s) => s !== 'All')) {
      expect(statusStyleFor(status), status).toBeDefined();
    }
  });

  it('map every status KPI card to a lead status', () => {
    for (const card of KPI_CARDS_LAYOUT.filter((c) => c.id !== 'total')) {
      expect(LEAD_STATUS_MAP[card.id], card.id).toEqual([card.label]);
    }
  });
});

describe('statusDisplayName', () => {
  it('spells a known status as the map has it, whatever the case', () => {
    expect(statusDisplayName('ACTIVE')).toBe('Active');
    expect(statusDisplayName(' assigned to bank agent ')).toBe('Assigned to Bank Agent');
  });
  it('leaves any other status as sent', () => {
    expect(statusDisplayName('Loan Submitted')).toBe('Loan Submitted');
    expect(statusDisplayName(undefined)).toBe('');
  });
});
