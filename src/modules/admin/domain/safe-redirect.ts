const ADMIN_HOME = '/admin';
const INTERNAL_ORIGIN = 'http://interno.invalid';

/**
 * Destino después del login. `next` viene de la URL, así que cualquiera puede armar un enlace
 * que lleve a un sitio falso: solo se aceptan rutas propias del panel.
 * Se delega en URL porque los navegadores interpretan "//evil.com" y "/\evil.com" como externos.
 */
export function getSafeAdminPath(next: string | null): string {
  if (!next || !URL.canParse(next, INTERNAL_ORIGIN)) return ADMIN_HOME;

  const { origin, pathname, search } = new URL(next, INTERNAL_ORIGIN);
  const isAdminPath = pathname === ADMIN_HOME || pathname.startsWith(`${ADMIN_HOME}/`);
  if (origin !== INTERNAL_ORIGIN || !isAdminPath || pathname === '/admin/login') {
    return ADMIN_HOME;
  }
  return pathname + search;
}
