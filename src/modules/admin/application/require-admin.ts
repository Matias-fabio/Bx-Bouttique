import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { fail, ok, type DomainError, type Result } from '@/lib/result';
import { evaluateAdminAccess } from '../domain/access';
import type { AdminUser } from '../domain/types';

/**
 * Autoriza una operación del panel. Toda página y Server Action de /admin debe llamarla:
 * el middleware es la primera barrera, pero una Server Action es un endpoint público.
 */
export async function requireAdmin(): Promise<
  Result<AdminUser, DomainError<'UNAUTHORIZED'>>
> {
  const supabase = await createClient();
  // getUser() valida el token contra Supabase; recién después es confiable su nivel AAL
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (!user || evaluateAdminAccess(user, aal?.currentLevel) !== 'granted') {
    return fail(
      'UNAUTHORIZED',
      'Tu sesión venció o no tenés permisos. Volvé a ingresar.'
    );
  }
  return ok({ id: user.id, email: user.email ?? '' });
}
