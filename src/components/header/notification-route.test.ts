import type { NotificationItem } from '@/features/notifications/api/notification.service';
import { describe, expect, it } from 'vitest';
import { notificationRoute } from './notification-route';

const item: NotificationItem = { id: 'notification-1', subject: 'Updated', read: false, document_name: 'REC/1 ?#&' };

const DEV_AGENT_PERMS = ['A2C Lead:read', 'A2C Loan Application:read'];
const BANK_ADMIN_PERMS = ['A2C Participating Bank:write', 'A2C Loan Product:read', 'A2C Loan Application:read'];
const BANK_AGENT_PERMS = ['A2C Participating Bank:read', 'A2C Loan Product:read', 'A2C Loan Application:read', 'A2C Lead:read'];
const MARKETPLACE_PERMS = ['A2C Participating Bank:delete', 'A2C Loan Product:read', 'A2C Loan Application:read'];
const FARMER_PERMS = ['A2C Farmer Profile:read', 'A2C Loan Application:read'];

describe('notification record routes', () => {
  it('encodes the lead ID as one route segment', () => {
    expect(notificationRoute({ ...item, document_type: 'A2C Lead' }, DEV_AGENT_PERMS))
      .toBe('/leads/REC%2F1%20%3F%23%26');
  });

  it.each<[string, ReadonlyArray<string>, string, string, string]>([
    ['bank_admin', BANK_ADMIN_PERMS, 'A2C Loan Product', '/loan-products', 'product'],
    ['bank_agent', BANK_AGENT_PERMS, 'A2C Loan Product', '/agent-loan-products', 'product'],
    ['marketplace', MARKETPLACE_PERMS, 'A2C Loan Product', '/loan-products', 'product'],
    ['bank_admin', BANK_ADMIN_PERMS, 'A2C Loan Application', '/application-lists', 'application'],
    ['bank_agent', BANK_AGENT_PERMS, 'A2C Loan Application', '/agent-application-lists', 'application'],
    ['marketplace', MARKETPLACE_PERMS, 'A2C Loan Application', '/application-lists', 'application'],
    ['dev_agent', DEV_AGENT_PERMS, 'A2C Loan Application', '/dev-application-lists', 'application'],
  ])('opens the referenced record for %s / %s', (_label, perms, document_type, path, param) => {
    const href = notificationRoute({ ...item, document_type }, perms);
    expect(href).not.toBeNull();
    const url = new URL(href ?? '', 'https://a2c.test');
    expect(url.pathname).toBe(path);
    expect(url.searchParams.get(param)).toBe(item.document_name);
  });

  it.each<[string, string, ReadonlyArray<string>]>([
    ['A2C Lead', 'bank_admin', BANK_ADMIN_PERMS],
    ['A2C Loan Product', 'dev_agent', DEV_AGENT_PERMS],
    ['A2C Loan Application', 'farmer', FARMER_PERMS],
    ['User', 'bank_admin', BANK_ADMIN_PERMS],
    ['A2C Lead', 'none', []],
  ])('does not invent a destination for %s / %s', (document_type, _label, perms) => {
    expect(notificationRoute({ ...item, document_type }, perms)).toBeNull();
  });

  it.each([null, '', '   '])('does not link a missing record ID (%s)', (document_name) => {
    expect(notificationRoute({ ...item, document_type: 'A2C Lead', document_name }, DEV_AGENT_PERMS)).toBeNull();
  });
  it('does not link a notification without record metadata', () => {
    expect(notificationRoute({ id: 'n1', subject: 'Welcome', read: false }, DEV_AGENT_PERMS)).toBeNull();
  });
});
