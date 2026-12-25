import { notificationRoute } from '@/components/header/notification-route';
import {
  allowedRoutesFromPermissions,
  canAccess,
  canAccessFromRoutes,
  homeRouteFor,
  homeRouteFromPermissions,
} from '@/features/auth/rbac';
import {
  isBankCatalogHidden,
  isLoanPermissionHidden,
  isLoanRoutePath,
} from '@/lib/featureFlags';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ALL_LOAN_PATHS = [
  '/discover-loans',
  '/discover-loans/apply/LP-1',
  '/loan-discovery',
  '/loan-discovery/apply/LP-1',
  '/loan-application-dashboard',
  '/dev-application-lists',
  '/update-loan-application-status',
  '/loans',
  '/dashboard',
  '/loan-products',
  '/product-approvals',
  '/application-lists',
  '/agent-dashboard',
  '/agent-loan-products',
  '/agent-application-lists',
  '/leads/LD-1/new-loan-application',
];

describe('NEXT_PUBLIC_HIDE_BANK_CATALOG feature flag', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('when unset or false', () => {
    it('leaves loan visibility and routes unchanged', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'false');

      expect(isBankCatalogHidden()).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Application:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Product:create')).toBe(false);

      expect(homeRouteFor('bank_admin')).toBe('/dashboard');
      expect(homeRouteFor('bank_agent')).toBe('/agent-dashboard');
      expect(homeRouteFor('farmer')).toBe('/farmer-dashboard');
      expect(canAccess('farmer', '/discover-loans')).toBe(true);
      expect(canAccess('farmer', '/my-applications')).toBe(true);
      expect(canAccess('dev_agent', '/dev-application-lists')).toBe(true);
      expect(canAccess('bank_agent', '/agent-application-lists')).toBe(true);
      expect(canAccess('bank_admin', '/loan-products')).toBe(true);
      expect(
        allowedRoutesFromPermissions(['A2C Farmer Profile:read'], 'beneficiary')
      ).toEqual(['/farmer-dashboard', '/discover-loans', '/my-applications']);
      expect(
        notificationRoute(
          {
            id: 'N-1',
            name: 'N-1',
            document_type: 'A2C Loan Application',
            document_name: 'APP-1',
            subject: 'Updated',
            read: 0,
            creation: '2026-01-01T00:00:00Z',
          },
          ['A2C Participating Bank:read', 'A2C Loan Application:read']
        )
      ).toBe('/agent-application-lists?application=APP-1');
    });
  });

  describe('when true', () => {
    it('identifies loan doctype permissions and loan routes across all views', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');

      expect(isBankCatalogHidden()).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:read')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:create')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:write')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Product:read')).toBe(true);
      expect(isLoanPermissionHidden('A2C Lead:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Farmer Profile:read')).toBe(false);

      for (const path of ALL_LOAN_PATHS) {
        expect(isLoanRoutePath(path), path).toBe(true);
      }
      expect(isLoanRoutePath('/leads')).toBe(false);
      expect(isLoanRoutePath('/leads/LD-1')).toBe(false);
      expect(isLoanRoutePath('/farmer-dashboard')).toBe(false);
      expect(isLoanRoutePath('/kyc-compliance')).toBe(false);
      expect(isLoanRoutePath('/profile')).toBe(false);
    });

    it('blocks all loan routes in canAccess and canAccessFromRoutes for every role', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');

      for (const path of ALL_LOAN_PATHS) {
        expect(canAccess('farmer', path), `farmer ${path}`).toBe(false);
        expect(canAccess('dev_agent', path), `dev_agent ${path}`).toBe(false);
        expect(canAccess('bank_agent', path), `bank_agent ${path}`).toBe(false);
        expect(canAccess('bank_admin', path), `bank_admin ${path}`).toBe(false);
        expect(canAccessFromRoutes(ALL_LOAN_PATHS, path), `routes ${path}`).toBe(false);
      }

      expect(canAccess('farmer', '/farmer-dashboard')).toBe(true);
      expect(canAccess('farmer', '/my-applications')).toBe(true);
      expect(canAccess('dev_agent', '/leads')).toBe(true);
      expect(canAccess('bank_agent', '/leads')).toBe(true);
      expect(canAccess('bank_admin', '/kyc-compliance')).toBe(true);
    });

    it('strips loan routes and falls back home routes safely in RBAC helpers', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');

      expect(homeRouteFor('farmer')).toBe('/farmer-dashboard');
      expect(homeRouteFor('bank_admin')).toBe('/leads');
      expect(homeRouteFor('bank_agent')).toBe('/leads');

      expect(
        allowedRoutesFromPermissions(['A2C Farmer Profile:read'], 'beneficiary')
      ).toEqual(['/farmer-dashboard', '/my-applications']);
      expect(
        allowedRoutesFromPermissions(
          ['A2C Lead:read', 'A2C Loan Product:read', 'A2C Loan Application:read'],
          'agent'
        )
      ).toEqual(['/leads']);
      expect(
        allowedRoutesFromPermissions(
          [
            'A2C Participating Bank:write',
            'A2C Lead:read',
            'A2C Loan Product:read',
            'A2C Loan Application:read',
          ],
          'partner'
        )
      ).toEqual(['/kyc-compliance', '/leads']);
      expect(
        homeRouteFromPermissions(
          ['A2C Participating Bank:write', 'A2C Lead:read'],
          'partner'
        )
      ).toBe('/leads');
      expect(
        homeRouteFromPermissions(['A2C Participating Bank:write'], 'partner')
      ).toBe('/profile');
      expect(
        homeRouteFromPermissions(
          ['A2C Participating Bank:read', 'A2C Loan Application:read', 'A2C Lead:read'],
          'partner'
        )
      ).toBe('/leads');
    });

    it('suppresses loan product and application notification links', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');

      expect(
        notificationRoute(
          {
            id: 'N-1',
            name: 'N-1',
            document_type: 'A2C Loan Product',
            document_name: 'LP-1',
            subject: 'Approved',
            read: 0,
            creation: '2026-01-01T00:00:00Z',
          },
          ['A2C Participating Bank:write', 'A2C Loan Product:read']
        )
      ).toBeNull();
      expect(
        notificationRoute(
          {
            id: 'N-2',
            name: 'N-2',
            document_type: 'A2C Loan Application',
            document_name: 'APP-1',
            subject: 'Updated',
            read: 0,
            creation: '2026-01-01T00:00:00Z',
          },
          ['A2C Participating Bank:read', 'A2C Loan Application:read']
        )
      ).toBeNull();
      expect(
        notificationRoute(
          {
            id: 'N-3',
            name: 'N-3',
            document_type: 'A2C Lead',
            document_name: 'LD-1',
            subject: 'Assigned',
            read: 0,
            creation: '2026-01-01T00:00:00Z',
          },
          ['A2C Lead:read']
        )
      ).toBe('/leads/LD-1');
    });
  });
});
