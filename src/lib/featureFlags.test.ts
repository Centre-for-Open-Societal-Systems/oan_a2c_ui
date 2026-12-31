import { notificationRoute } from '@/components/header/notification-route';
import {
  allowedRoutesFromPermissions,
  canAccessFromRoutes,
  homeRouteFromPermissions,
} from '@/features/auth/rbac';
import { canOpen, openPages, ROLE_GRANTS } from '@/features/auth/roleGrants.fixture';
import {
  isBankCatalogHidden,
  isLoanApplicationRoutePath,
  isLoanApplicationsHidden,
  isLoanPermissionHidden,
  isLoanProductRoutePath,
  isLoanRouteHidden,
  isLoanRoutePath,
  isSharedLoanDashboardPath,
} from '@/lib/featureFlags';
import { afterEach, describe, expect, it, vi } from 'vitest';

const PRODUCT_PATHS = [
  '/discover-loans',
  '/loan-discovery',
  '/loan-products',
  '/product-approvals',
  '/agent-loan-products',
];

const APPLICATION_PATHS = [
  '/discover-loans/apply/LP-1',
  '/loan-discovery/apply/LP-1',
  '/loan-application-dashboard',
  '/dev-application-lists',
  '/update-loan-application-status',
  '/loans',
  '/application-lists',
  '/agent-application-lists',
  '/leads/LD-1/new-loan-application',
];

const SHARED_DASHBOARD_PATHS = ['/dashboard', '/agent-dashboard'];

const ALL_LOAN_PATHS = [...PRODUCT_PATHS, ...APPLICATION_PATHS, ...SHARED_DASHBOARD_PATHS];

describe('NEXT_PUBLIC_HIDE_BANK_CATALOG and NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS feature flags', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('when both are unset or false', () => {
    it('leaves loan visibility and routes unchanged', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'false');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'false');

      expect(isBankCatalogHidden()).toBe(false);
      expect(isLoanApplicationsHidden()).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Application:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Product:create')).toBe(false);

      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_admin)).toBe('/dashboard');
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_agent)).toBe('/agent-dashboard');
      expect(homeRouteFromPermissions(ROLE_GRANTS.farmer)).toBe('/farmer-dashboard');
      expect(canOpen('farmer', '/discover-loans')).toBe(true);
      expect(canOpen('farmer', '/my-applications')).toBe(true);
      expect(canOpen('dev_agent', '/dev-application-lists')).toBe(true);
      expect(canOpen('bank_agent', '/agent-application-lists')).toBe(true);
      expect(canOpen('bank_admin', '/loan-products')).toBe(true);
      expect(
        openPages(allowedRoutesFromPermissions(ROLE_GRANTS.farmer, 'beneficiary'))
      ).toEqual(['/farmer-dashboard', '/my-applications', '/discover-loans']);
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

  describe('route classification', () => {
    it('partitions product, application, and shared dashboard routes cleanly', () => {
      for (const path of PRODUCT_PATHS) {
        expect(isLoanProductRoutePath(path), path).toBe(true);
        expect(isLoanApplicationRoutePath(path), path).toBe(false);
        expect(isSharedLoanDashboardPath(path), path).toBe(false);
        expect(isLoanRoutePath(path), path).toBe(true);
      }
      for (const path of APPLICATION_PATHS) {
        expect(isLoanApplicationRoutePath(path), path).toBe(true);
        expect(isLoanProductRoutePath(path), path).toBe(false);
        expect(isSharedLoanDashboardPath(path), path).toBe(false);
        expect(isLoanRoutePath(path), path).toBe(true);
      }
      for (const path of SHARED_DASHBOARD_PATHS) {
        expect(isSharedLoanDashboardPath(path), path).toBe(true);
        expect(isLoanProductRoutePath(path), path).toBe(false);
        expect(isLoanApplicationRoutePath(path), path).toBe(false);
        expect(isLoanRoutePath(path), path).toBe(true);
      }
      expect(isLoanRoutePath('/leads')).toBe(false);
      expect(isLoanRoutePath('/leads/LD-1')).toBe(false);
      expect(isLoanRoutePath('/farmer-dashboard')).toBe(false);
      expect(isLoanRoutePath('/my-applications')).toBe(false);
      expect(isLoanRoutePath('/kyc-compliance')).toBe(false);
      expect(isLoanRoutePath('/profile')).toBe(false);
    });
  });

  describe('when only NEXT_PUBLIC_HIDE_BANK_CATALOG is true', () => {
    it('hides only loan product permissions, routes, and notifications', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'false');

      expect(isBankCatalogHidden()).toBe(true);
      expect(isLoanApplicationsHidden()).toBe(false);

      expect(isLoanPermissionHidden('A2C Loan Product:read')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Product:create')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Application:create')).toBe(false);
      expect(isLoanPermissionHidden('A2C Loan Application:write')).toBe(false);
      expect(isLoanPermissionHidden('A2C Lead:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Farmer Profile:read')).toBe(false);

      for (const path of PRODUCT_PATHS) {
        expect(isLoanRouteHidden(path), path).toBe(true);
        expect(canAccessFromRoutes(ALL_LOAN_PATHS, path), `routes ${path}`).toBe(false);
      }
      for (const path of [...APPLICATION_PATHS, ...SHARED_DASHBOARD_PATHS]) {
        expect(isLoanRouteHidden(path), path).toBe(false);
      }

      // Bank dashboards stay open (applications section only)
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_admin)).toBe('/dashboard');
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_agent)).toBe('/agent-dashboard');
      expect(canOpen('bank_admin', '/dashboard')).toBe(true);
      expect(canOpen('bank_agent', '/agent-dashboard')).toBe(true);
      expect(canOpen('bank_admin', '/application-lists')).toBe(true);
      expect(canOpen('bank_agent', '/agent-application-lists')).toBe(true);
      expect(canOpen('dev_agent', '/dev-application-lists')).toBe(true);
      expect(canOpen('bank_admin', '/loan-products')).toBe(false);
      expect(canOpen('bank_admin', '/product-approvals')).toBe(false);
      expect(canOpen('bank_agent', '/agent-loan-products')).toBe(false);
      expect(canOpen('farmer', '/discover-loans')).toBe(false);
      expect(canOpen('farmer', '/my-applications')).toBe(true);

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
      ).toBe('/agent-application-lists?application=APP-1');
    });
  });

  describe('when only NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS is true', () => {
    it('hides only loan application permissions, routes, apply flows, and notifications', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'false');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');

      expect(isBankCatalogHidden()).toBe(false);
      expect(isLoanApplicationsHidden()).toBe(true);

      expect(isLoanPermissionHidden('A2C Loan Application:read')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:create')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Application:write')).toBe(true);
      expect(isLoanPermissionHidden('A2C Loan Product:read')).toBe(false);
      expect(isLoanPermissionHidden('A2C Lead:read')).toBe(false);

      for (const path of APPLICATION_PATHS) {
        expect(isLoanRouteHidden(path), path).toBe(true);
        expect(canAccessFromRoutes(ALL_LOAN_PATHS, path), `routes ${path}`).toBe(false);
      }
      for (const path of [...PRODUCT_PATHS, ...SHARED_DASHBOARD_PATHS]) {
        expect(isLoanRouteHidden(path), path).toBe(false);
      }

      // Product catalogue and shared bank dashboards stay open; apply and application pages are blocked
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_admin)).toBe('/dashboard');
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_agent)).toBe('/agent-dashboard');
      expect(canOpen('bank_admin', '/dashboard')).toBe(true);
      expect(canOpen('bank_agent', '/agent-dashboard')).toBe(true);
      expect(canOpen('bank_admin', '/loan-products')).toBe(true);
      expect(canOpen('bank_admin', '/product-approvals')).toBe(true);
      expect(canOpen('bank_agent', '/agent-loan-products')).toBe(true);
      expect(canOpen('bank_admin', '/application-lists')).toBe(false);
      expect(canOpen('bank_agent', '/agent-application-lists')).toBe(false);
      expect(canOpen('dev_agent', '/dev-application-lists')).toBe(false);
      expect(canOpen('dev_agent', '/loan-discovery')).toBe(true);
      expect(canOpen('dev_agent', '/loan-discovery/apply/LP-1')).toBe(false);
      expect(canOpen('farmer', '/discover-loans')).toBe(true);
      expect(canOpen('farmer', '/discover-loans/apply/LP-1')).toBe(false);
      expect(canOpen('farmer', '/my-applications')).toBe(true);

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
      ).toBe('/loan-products?product=LP-1');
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
    });
  });

  describe('when both flags are true', () => {
    it('blocks all loan routes including shared dashboards, keeping farmer /my-applications visible', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');

      for (const path of ALL_LOAN_PATHS) {
        expect(isLoanRouteHidden(path), path).toBe(true);
        expect(canOpen('farmer', path), `farmer ${path}`).toBe(false);
        expect(canOpen('dev_agent', path), `dev_agent ${path}`).toBe(false);
        expect(canOpen('bank_agent', path), `bank_agent ${path}`).toBe(false);
        expect(canOpen('bank_admin', path), `bank_admin ${path}`).toBe(false);
        expect(canAccessFromRoutes(ALL_LOAN_PATHS, path), `routes ${path}`).toBe(false);
      }

      expect(canOpen('farmer', '/farmer-dashboard')).toBe(true);
      expect(canOpen('farmer', '/my-applications')).toBe(true);
      expect(canOpen('dev_agent', '/leads')).toBe(true);
      expect(canOpen('bank_agent', '/leads')).toBe(true);
      expect(canOpen('bank_admin', '/kyc-compliance')).toBe(true);
    });

    it('strips loan routes and falls back home routes safely in RBAC helpers', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');

      expect(homeRouteFromPermissions(ROLE_GRANTS.farmer)).toBe('/farmer-dashboard');
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_admin)).toBe('/leads');
      expect(homeRouteFromPermissions(ROLE_GRANTS.bank_agent)).toBe('/leads');

      expect(
        openPages(allowedRoutesFromPermissions(ROLE_GRANTS.farmer, 'beneficiary'))
      ).toEqual(['/farmer-dashboard', '/my-applications']);
      expect(
        openPages(allowedRoutesFromPermissions(
          ['A2C Lead:read', 'A2C Loan Product:read', 'A2C Loan Application:read'],
          'agent'
        ))
      ).toEqual(['/leads']);
      expect(
        openPages(allowedRoutesFromPermissions(
          [
            'A2C Participating Bank:write',
            'A2C Lead:read',
            'A2C Loan Product:read',
            'A2C Loan Application:read',
          ],
          'partner'
        ))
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

    it('suppresses both loan product and application notification links', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');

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
