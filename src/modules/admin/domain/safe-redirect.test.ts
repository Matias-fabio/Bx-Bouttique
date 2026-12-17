import { describe, expect, it } from 'vitest';
import { getSafeAdminPath } from './safe-redirect';

describe('getSafeAdminPath', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/productos', '/admin/productos'],
    ['/admin/productos?estado=active', '/admin/productos?estado=active'],
  ])('conserva %s', (next, expected) => expect(getSafeAdminPath(next)).toBe(expected));

  it.each([
    null,
    '',
    'https://evil.com/admin',
    '//evil.com/admin',
    '/\\evil.com/admin',
    'javascript:alert(1)',
    '/administrador-falso',
    '/admin/../producto/x',
    '/admin/login',
    'http://[',
  ])('reemplaza %s por el inicio del panel', (next) =>
    expect(getSafeAdminPath(next)).toBe('/admin')
  );
});
