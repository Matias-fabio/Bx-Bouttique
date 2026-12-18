'use client';

import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useCart } from './CartProvider';

export const CART_BUTTON_ID = 'cart-button';

export function CartButton() {
  const { view, setOpen } = useCart();
  const count = view.summary.itemCount;

  return (
    <button
      id={CART_BUTTON_ID}
      type="button"
      onClick={() => setOpen(true)}
      className="relative p-2.5 rounded-pill text-ink hover:bg-peach transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      aria-label={
        count > 0
          ? `Abrir carrito: ${count} ${count === 1 ? 'prenda' : 'prendas'}`
          : 'Abrir carrito'
      }
    >
      <ShoppingBag className="w-5 h-5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 min-w-5 h-5 px-1 rounded-pill bg-terracotta-deep text-white text-2xs font-bold flex items-center justify-center"
        >
          {count}
        </span>
      )}
    </button>
  );
}
