/**
 * Única fuente de los dominios de imagen permitidos: la usan next.config.ts y la validación
 * del alta de productos. Si divergieran, una URL aceptada en el alta rompería el listado.
 */
export const ALLOWED_IMAGE_HOSTS = ['*.supabase.co', 'images.unsplash.com'] as const;

export function isAllowedImageUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  if (protocol !== 'https:') return false;

  return ALLOWED_IMAGE_HOSTS.some((host) => {
    if (!host.startsWith('*.')) return hostname === host;
    // En next/image, '*' equivale a un único nivel de subdominio
    const suffix = host.slice(1);
    const subdomain = hostname.slice(0, -suffix.length);
    return hostname.endsWith(suffix) && subdomain !== '' && !subdomain.includes('.');
  });
}
