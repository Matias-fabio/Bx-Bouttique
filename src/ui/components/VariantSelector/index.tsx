    'use client';

    import React, { useState } from 'react';
    import { ShoppingBag, Check, Plus, Minus } from 'lucide-react';
    import { Money } from '@/lib/money';
    import { cn } from '@/lib/utils';
    import { Button } from '@/ui/components/Button';
    import {
      findMatchingVariant,
      type ProductVariant,
    } from '@/modules/catalog/domain/types';
    import { compareSizes } from '@/modules/catalog/domain/variant-order';

export interface VariantSelectorProps {
  variants: ProductVariant[];
  /** Unidades disponibles por variante. Si falta, se asume que hay stock. */
  stockByVariant?: Record<string, number>;
  maxQuantity?: number;
  /** Devuelve true si se agregó. Mientras resuelve, el botón queda deshabilitado. */
  onAddToCart?: (variant: ProductVariant, quantity: number) => Promise<boolean>;
  className?: string;
}

export const VariantSelector: React.FC<VariantSelectorProps> = ({
  variants,
  stockByVariant,
  maxQuantity = 10,
  onAddToCart,
  className,
}) => {
  // Obtener listas únicas de talles y colores disponibles
  const allSizes = Array.from(new Set(variants.map((v) => v.size))).sort(compareSizes);
  const allColors = Array.from(new Set(variants.map((v) => v.color)));

  const stockOf = (variant: ProductVariant) =>
    stockByVariant ? (stockByVariant[variant.id] ?? 0) : Number.POSITIVE_INFINITY;
  const hasStock = (size: string, color: string) => {
    const variant = findMatchingVariant(variants, size, color);
    return variant !== undefined && stockOf(variant) > 0;
  };

  // Variante inicial: la primera activa con stock
  const defaultVariant =
    variants.find((v) => v.isActive && stockOf(v) > 0) ??
    variants.find((v) => v.isActive) ??
    variants[0];

  const [selectedColor, setSelectedColor] = useState<string>(defaultVariant?.color ?? allColors[0] ?? '');
  const [selectedSize, setSelectedSize] = useState<string>(defaultVariant?.size ?? allSizes[0] ?? '');
  const [quantity, setQuantity] = useState<number>(1);
  const [isAdding, setIsAdding] = useState<boolean>(false);

  // Variante seleccionada actual
  const currentVariant = findMatchingVariant(variants, selectedSize, selectedColor);

  // Precios de la variante activa
  const price = currentVariant ? Money.fromCents(currentVariant.priceInCents).format() : null;
  const comparePrice =
    currentVariant?.compareAtPriceInCents && currentVariant.compareAtPriceInCents > currentVariant.priceInCents
      ? Money.fromCents(currentVariant.compareAtPriceInCents).format()
      : null;

  const available = currentVariant ? stockOf(currentVariant) : 0;
  const isPurchasable = currentVariant !== undefined && available > 0;
  const quantityLimit = Math.min(maxQuantity, available);

  const handleAddToCart = async () => {
    if (!currentVariant || !onAddToCart) return;
    setIsAdding(true);
    const added = await onAddToCart(currentVariant, quantity);
    setIsAdding(false);
    if (added) setQuantity(1);
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* 1. Visualización reactiva de Precio */}
      <div className="flex items-baseline gap-3">
        {price ? (
          <>
            <span className="text-2xl sm:text-3xl font-bold text-ink">
              {price}
            </span>
            {comparePrice && (
              <span className="text-base sm:text-lg text-ink/70 line-through">
                {comparePrice}
              </span>
            )}
            {currentVariant?.compareAtPriceInCents && (
              <span className="bg-olive text-white text-xs font-semibold px-2.5 py-0.5 rounded-pill shadow-xs">
                Ahorrás{' '}
                {Money.fromCents(
                  currentVariant.compareAtPriceInCents - currentVariant.priceInCents
                ).format()}
              </span>
            )}
          </>
        ) : (
          <span className="text-lg text-error font-medium">
            Combinación no disponible
          </span>
        )}
      </div>

      {/* 2. Selector de Color */}
      {allColors.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Color:</span>
            <span className="text-sm font-medium text-ink/70">{selectedColor}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {allColors.map((color) => {
              const isSelected = selectedColor.toLowerCase() === color.toLowerCase();
              const isAvailable = hasStock(selectedSize, color);

              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={cn(
                    'h-10 px-4 rounded-pill text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer border select-none flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink',
                    isSelected
                      ? 'bg-peach border-2 border-terracotta-deep text-ink font-semibold shadow-xs'
                      : isAvailable
                        ? 'bg-cream border-sand text-ink hover:border-ink hover:bg-cream/80'
                        : 'bg-sand/10 border-sand/40 text-ink/40 line-through'
                  )}
                  aria-pressed={isSelected}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 text-terracotta-deep" />}
                  <span>{color}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Selector de Talle */}
      {allSizes.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Talle:</span>
            <span className="text-sm font-medium text-ink/70">{selectedSize}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {allSizes.map((size) => {
              const isSelected = selectedSize.toLowerCase() === size.toLowerCase();
              const isAvailable = hasStock(size, selectedColor);

              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={cn(
                    'min-w-11 h-10 px-3.5 rounded-pill text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer border select-none flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink',
                    isSelected
                      ? 'bg-peach border-2 border-terracotta-deep text-ink font-semibold shadow-xs'
                      : isAvailable
                        ? 'bg-cream border-sand text-ink hover:border-ink hover:bg-cream/80'
                        : 'bg-sand/10 border-sand/40 text-ink/40 line-through cursor-not-allowed'
                  )}
                  aria-pressed={isSelected}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Selector de Cantidad y Botón de Compra */}
      <div className="pt-2 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        {/* Selector de Cantidad */}
        <div className="inline-flex items-center justify-between bg-cream border border-sand rounded-pill h-11 px-3 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || !isPurchasable}
            className="w-7 h-7 flex items-center justify-center text-ink/80 hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Disminuir cantidad"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="w-8 text-center font-semibold text-sm select-none">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => q + 1)}
            disabled={!isPurchasable || quantity >= quantityLimit}
            className="w-7 h-7 flex items-center justify-center text-ink/80 hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Aumentar cantidad"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Botón Principal */}
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!isPurchasable || isAdding || !onAddToCart}
          onClick={handleAddToCart}
          className="flex-1 w-full gap-2 text-sm sm:text-base"
        >
          <ShoppingBag className="w-5 h-5 text-white" />
          <span>
            {isAdding
              ? 'Agregando...'
              : !currentVariant
                ? 'No disponible'
                : available <= 0
                  ? 'Agotado'
                  : 'Agregar al Carrito'}
          </span>
        </Button>
      </div>

      {/* Información de SKU y Envíos */}
      <div className="pt-4 border-t border-sand/40 space-y-1.5 text-xs text-ink/70">
        {currentVariant && (
          <p>
            <span className="font-semibold text-ink">SKU:</span> {currentVariant.sku}
          </p>
        )}
        <p>
          <span className="font-semibold text-ink">Envío:</span> Entregas en CABA, GBA e Interior del país. Retiro gratis en local físico.
        </p>
      </div>
    </div>
  );
};
