import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { middleware } from './middleware';

vi.mock('@/lib/supabase/middleware', () => ({ updateSession: vi.fn() }));

const admin = { app_metadata: { role: 'admin' } };
const stranger = { app_metadata: {}, user_metadata: { role: 'admin' } };

async function visit(path: string, user: object | null, level: 'aal1' | 'aal2' | null) {
  vi.mocked(updateSession).mockResolvedValue({
    supabaseResponse: NextResponse.next(),
    user,
    aal: level && { currentLevel: level },
  } as never);
  const response = await middleware(new NextRequest(`http://localhost:3000${path}`));
  const location = response.headers.get('location');
  return location && new URL(location).pathname + new URL(location).search;
}

describe('middleware de /admin', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirige al login a un visitante anónimo', async () => {
    expect(await visit('/admin/productos', null, null)).toBe(
      '/admin/login?next=%2Fadmin%2Fproductos'
    );
  });

  it('rechaza a un usuario sin rol admin aunque haya completado MFA', async () => {
    expect(await visit('/admin/productos', stranger, 'aal2')).toMatch(/^\/admin\/login/);
  });

  it('no entra en bucle: un usuario sin rol puede ver la pantalla de login', async () => {
    expect(await visit('/admin/login', stranger, 'aal2')).toBeNull();
  });

  it('exige el segundo factor a un admin con sesión AAL1', async () => {
    expect(await visit('/admin', admin, 'aal1')).toBe('/admin/login?step=mfa');
  });

  it('deja pasar a un admin con AAL2', async () => {
    expect(await visit('/admin/productos', admin, 'aal2')).toBeNull();
    expect(await visit('/admin/login', admin, 'aal2')).toBe('/admin');
  });

  it('no interfiere con la tienda pública', async () => {
    expect(await visit('/producto/remera', null, null)).toBeNull();
  });
});
