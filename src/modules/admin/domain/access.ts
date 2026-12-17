/**
 * Regla de acceso al panel. Función pura y sin dependencias porque también la usa el
 * middleware, que corre en Edge y no puede cargar contracts.ts (arrastra el driver de DB).
 */
export type AdminAccess = 'granted' | 'login_required' | 'forbidden' | 'mfa_required';

// app_metadata solo se modifica con la service role key. user_metadata NO sirve para esto:
// cualquier usuario puede editar la suya.
export interface AccessUser {
  app_metadata?: { [key: string]: unknown };
}

export function hasAdminRole(user: AccessUser): boolean {
  return user.app_metadata?.role === 'admin';
}

export function evaluateAdminAccess(
  user: AccessUser | null,
  currentLevel: string | null | undefined
): AdminAccess {
  if (!user) return 'login_required';
  if (!hasAdminRole(user)) return 'forbidden';
  if (currentLevel !== 'aal2') return 'mfa_required';
  return 'granted';
}
