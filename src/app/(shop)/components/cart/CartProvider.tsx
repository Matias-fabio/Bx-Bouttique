'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useTransition,
} from 'react';
import type { CartView } from '@/modules/cart/contracts';
import type { ShippingSelection } from '@/modules/shipping/contracts';
import {
  addToCartAction,
  refreshCartAction,
  updateCartItemAction,
  type CartActionResult,
} from '../../actions';

interface CartContextValue {
  view: CartView;
  selection: ShippingSelection | null;
  isOpen: boolean;
  isPending: boolean;
  error: string | null;
  setOpen: (isOpen: boolean) => void;
  addItem: (variantId: string, quantity: number) => Promise<boolean>;
  updateQuantity: (variantId: string, quantity: number) => void;
  chooseShipping: (selection: ShippingSelection | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return context;
}

/**
 * Estado del carrito en el navegador. Solo guarda lo que respondió el servidor: cada cambio
 * llama a una Server Action que devuelve el carrito recalculado.
 */
export function CartProvider({
  initialView,
  children,
}: {
  initialView: CartView;
  children: React.ReactNode;
}) {
  const [view, setView] = useState(initialView);
  const [selection, setSelection] = useState<ShippingSelection | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const apply = useCallback((result: CartActionResult) => {
    if (result.success) {
      setView(result.view);
      setError(result.view.notice ?? null);
    } else {
      setError(result.error);
    }
    return result.success;
  }, []);

  const setOpen = (open: boolean) => {
    setIsOpen(open);
    // Al abrir se releen precios y stock: pudieron cambiar mientras se navegaba
    if (open) startTransition(async () => void apply(await refreshCartAction(selection)));
  };

  const addItem = async (variantId: string, quantity: number) => {
    const added = apply(await addToCartAction({ variantId, quantity }, selection));
    if (added) setIsOpen(true);
    return added;
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    startTransition(async () => {
      apply(await updateCartItemAction({ variantId, quantity }, selection));
    });
  };

  const chooseShipping = (next: ShippingSelection | null) => {
    setSelection(next);
    startTransition(async () => void apply(await refreshCartAction(next)));
  };

  return (
    <CartContext.Provider
      value={{
        view,
        selection,
        isOpen,
        isPending,
        error,
        setOpen,
        addItem,
        updateQuantity,
        chooseShipping,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
