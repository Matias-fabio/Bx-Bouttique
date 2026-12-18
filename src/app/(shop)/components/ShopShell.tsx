import React from 'react';
import { unstable_rethrow } from 'next/navigation';
import { getCartView, type CartView } from '@/modules/cart/contracts';
import { Header } from '@/ui/layout/Header';
import { Footer } from '@/ui/layout/Footer';
import { CartProvider } from './cart/CartProvider';
import { CartButton } from './cart/CartButton';
import { CartDrawer } from './cart/CartDrawer';

const EMPTY_VIEW: CartView = {
  summary: { lines: [], itemCount: 0, subtotalInCents: 0, canCheckout: false },
  shipping: null,
  shippingError: null,
  totalInCents: null,
};

/**
 * Marco de la tienda pública con el carrito. El panel de administración no lo usa.
 * Caché: dinámica (lee la cookie del carrito).
 */
export async function ShopShell({ children }: { children: React.ReactNode }) {
  const initialView = await loadCart();

  return (
    <CartProvider initialView={initialView}>
      <Header cartButton={<CartButton />} />
      <main className="flex-1 w-full">{children}</main>
      <Footer />
      <CartDrawer />
    </CartProvider>
  );
}

// Si la base falla, la página se muestra igual con el carrito vacío; al abrirlo se reintenta
async function loadCart(): Promise<CartView> {
  try {
    const result = await getCartView();
    return result.success ? result.data : EMPTY_VIEW;
  } catch (error: unknown) {
    // Next usa excepciones internas para detectar que la página lee cookies: hay que dejarlas pasar
    unstable_rethrow(error);
    console.error('[cart] No se pudo leer el carrito', error);
    return EMPTY_VIEW;
  }
}
