import { resolveUserType, type UserType } from '../permissions';
import type { RawUserResponse } from '@/features/auth/api/authApi';

export interface User {
  email: string;
  name: string;
  /** `"<DocType>:<action>"` strings the backend grants through DocPerm; what the UI gates controls on. */
  permissions: string[];
  /** The portal the login card picked (see `features/auth/permissions.ts`). */
  userType?: UserType;
  bankId?: string | null;
  bankCode?: string | null;
  bankName?: string | null;
  bankStatus?: 'In Review' | 'Active' | 'Suspended' | null;
  faydaId?: string | null;
  userImage?: string | null;
}

/**
 * The two ways a correct username/password pair can end.
 *
 * `password_change_required` carries no `user` on purpose: the backend issued no
 * token, so there is no session and nothing to classify. The only thing the UI
 * needs is the login id to hand back to `set_initial_password`.
 */
export type LoginOutcome =
  | { outcome: 'authenticated'; user: User }
  | { outcome: 'password_change_required'; usr: string };

export type AuthStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export interface AuthState {
  user: User | null;
  status: AuthStatus;
  error: string | null;
}

export function classifyUser(raw: RawUserResponse): User {
  return {
    email: raw.email,
    name: raw.full_name,
    permissions: raw.permissions ?? [],
    userType: resolveUserType(raw.user_type, raw.permissions ?? []),
    bankId: raw.bank_id ?? null,
    bankCode: raw.bank_code ?? null,
    bankName: raw.bank_name ?? raw.bank ?? null,
    bankStatus: raw.bank_status ?? null,
    faydaId: raw.fayda_id ?? null,
  };
}
