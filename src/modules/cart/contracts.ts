import 'server-only';
import type { ShippingSelection } from '@/modules/shipping/contracts';
import { CartService } from './application/cart.service';
import { CartCookieStore } from './infrastructure/cart-cookie.store';

export type {
  CartError,
  CartLineStatus,
  CartSummary,
  CartView,
  PricedCartLine,
} from './domain/cart';
export { MAX_UNITS_PER_LINE } from './domain/cart';

const cartService = new CartService(new CartCookieStore());

export async function getCartView(selection: ShippingSelection | null = null) {
  return cartService.getView(selection);
}

export async function addCartItem(input: unknown, selection: ShippingSelection | null) {
  return cartService.addItem(input, selection);
}

/** Cantidad 0 quita la prenda. */
export async function updateCartItem(
  input: unknown,
  selection: ShippingSelection | null
) {
  return cartService.updateQuantity(input, selection);
}
