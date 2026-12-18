import 'server-only';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import type { CartStore } from '../application/cart.service';
import { parseCartCookie, serializeCartCookie, type CartLine } from '../domain/cart';

const CART_COOKIE = 'bx_cart';
const THIRTY_DAYS_IN_SECONDS = 60 * 60 * 24 * 30;

export class CartCookieStore implements CartStore {
  async read(): Promise<CartLine[]> {
    return parseCartCookie((await cookies()).get(CART_COOKIE)?.value);
  }

  /** Solo funciona dentro de una Server Action: Next no permite escribir cookies al renderizar. */
  async write(lines: CartLine[]): Promise<void> {
    const store = await cookies();
    if (lines.length === 0) {
      store.delete(CART_COOKIE);
      return;
    }
    store.set(CART_COOKIE, serializeCartCookie(lines), {
      httpOnly: true, // Solo el servidor la toca: el navegador no necesita leerla
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: THIRTY_DAYS_IN_SECONDS,
    });
  }
}
