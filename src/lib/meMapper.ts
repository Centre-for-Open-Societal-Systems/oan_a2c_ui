// Maps the `GET /v1/auth/me` payload (served by oan_auth_service) onto the flat
// shape the rest of the app was written against: identity at the top level, and
// the a2c-specific bank binding lifted out of `profiles.a2c`.
//
// Shared by the login route (server) and `getMe` (browser), so it must stay free
// of browser-only and server-only imports.

interface MePayload {
  user?: string;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  login_email?: string | null;
  /** The portal of the login option named by `?portal=`. */
  user_type?: string | null;
  permissions?: string[] | null;
  profiles?: {
    a2c?: {
      permissions?: string[] | null;
      bank?: string | null;
      bank_id?: string | null;
      bank_code?: string | null;
      bank_name?: string | null;
      bank_status?: string | null;
      // A farmer's own Fayda ID (A2C-563); null until their first registry lookup.
      fayda_id?: string | null;
    };
  };
}

/** `?portal=` for `/v1/auth/me`: the login card that was pressed, whose user type it answers. */
export function portalQuery(portal: string | undefined): string {
  return portal ? `?${new URLSearchParams({ portal })}` : '';
}

/**
 * The user's `"<DocType>:<right>"` grants. A service that still sends its own list under
 * `profiles.a2c` has no `work` permission type yet, so its rule is applied here: whoever
 * reads leads may work them, except a bank admin who may not write them.
 */
export function permissionsFromMe(me: Pick<MePayload, 'permissions' | 'profiles'>): string[] {
  const legacy = me.profiles?.a2c?.permissions;
  if (!Array.isArray(legacy)) return me.permissions ?? [];
  const viewsOnly =
    legacy.includes('A2C Participating Bank:write') && !legacy.includes('A2C Lead:write');
  return viewsOnly || !legacy.includes('A2C Lead:read') ? legacy : [...legacy, 'A2C Lead:work'];
}

export function flattenMe(me: MePayload | null | undefined): Record<string, unknown> | null {
  if (!me || !me.user) return null;

  const a2c = me.profiles?.a2c ?? {};

  const computedFullName =
    typeof me.full_name === 'string' && me.full_name.trim()
      ? me.full_name.trim()
      : [me.first_name, me.last_name]
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .join(' ') ||
        me.login_email ||
        me.user ||
        '';

  return {
    // Accounts made by an admin keep their email as the user id; self-registered
    // ones have a synthetic id and carry the real address as `login_email`.
    email: me.login_email ?? me.user,
    full_name: computedFullName,
    user_type: me.user_type ?? null,
    permissions: permissionsFromMe(me),
    bank: a2c.bank ?? null,
    bank_id: a2c.bank_id ?? null,
    bank_code: a2c.bank_code ?? null,
    bank_name: a2c.bank_name ?? null,
    bank_status: a2c.bank_status ?? null,
    fayda_id: a2c.fayda_id ?? null,
  };
}
