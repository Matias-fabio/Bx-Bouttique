'use server';

import { z } from 'zod';
import {
  addCartItem,
  getCartView,
  updateCartItem,
  type CartView,
} from '@/modules/cart/contracts';
import { shippingSelectionSchema } from '@/modules/shipping/contracts';

export type CartActionResult =
  { success: true; view: CartView } | { success: false; error: string };

const selectionSchema = shippingSelectionSchema.nullable();
const UNEXPECTED_ERROR = 'No pudimos actualizar el carrito. Intentá nuevamente.';

/**
 * Las tres acciones devuelven el carrito completo y recalculado en el servidor, así el
 * navegador nunca suma precios ni arma totales por su cuenta.
 */
async function runCartAction(
  selection: unknown,
  action: (selection: z.infer<typeof selectionSchema>) => ReturnType<typeof getCartView>
): Promise<CartActionResult> {
  const parsed = selectionSchema.safeParse(selection);
  if (!parsed.success) return { success: false, error: 'Opción de envío inválida.' };

  try {
    const result = await action(parsed.data);
    return result.success
      ? { success: true, view: result.data }
      : { success: false, error: result.error.message };
  } catch (error: unknown) {
    console.error('[cart] Error inesperado', error);
    return { success: false, error: UNEXPECTED_ERROR };
  }
}

export async function addToCartAction(item: unknown, selection: unknown) {
  return runCartAction(selection, (s) => addCartItem(item, s));
}

/** Cantidad 0 quita la prenda. */
export async function updateCartItemAction(item: unknown, selection: unknown) {
  return runCartAction(selection, (s) => updateCartItem(item, s));
}

/** Relee precios, stock y envío. Se llama al abrir el carrito y al cambiar el envío. */
export async function refreshCartAction(selection: unknown) {
  return runCartAction(selection, (s) => getCartView(s));
}
