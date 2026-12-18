'use client';

import React from 'react';
import type { ProductVariant } from '@/modules/catalog/domain/types';
import { VariantSelector } from '@/ui/components/VariantSelector';
import { useCart } from '../../components/cart/CartProvider';

interface AddToCartProps {
  variants: ProductVariant[];
  stockByVariant: Record<string, number>;
  maxQuantity: number;
}

/** Conecta el selector de la ficha (presentación pura) con el carrito. */
export function AddToCart(props: AddToCartProps) {
  const { addItem } = useCart();
  return (
    <VariantSelector
      {...props}
      onAddToCart={(variant, quantity) => addItem(variant.id, quantity)}
    />
  );
}
