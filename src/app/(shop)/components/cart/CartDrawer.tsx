'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { Button } from '@/ui/components/Button';
// Import directo a domain: contracts.ts es server-only (ver ADR 0003)
import { MAX_UNITS_PER_LINE, type PricedCartLine } from '@/modules/cart/domain/cart';
import { CART_BUTTON_ID } from './CartButton';
import { useCart } from './CartProvider';

const format = (cents: number) => Money.fromCents(cents).format();

export function CartDrawer() {
  const { view, isOpen, setOpen, error, isPending } = useCart();
  const { summary } = view;

  return (
    <Dialog.Root open={isOpen} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          // Al cerrar, el foco vuelve al botón del carrito aunque se haya abierto desde la ficha
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById(CART_BUTTON_ID)?.focus();
          }}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-cream shadow-xl flex flex-col focus:outline-none"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-sand/60">
            <Dialog.Title className="text-lg font-bold text-ink">
              Tu carrito{summary.itemCount > 0 && ` (${summary.itemCount})`}
            </Dialog.Title>
            <Dialog.Close
              className="p-2 rounded-pill text-ink hover:bg-peach focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              aria-label="Cerrar carrito"
            >
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          {summary.lines.length === 0 ? (
            <EmptyCart />
          ) : (
            <>
              <ul
                aria-busy={isPending}
                className="flex-1 overflow-y-auto divide-y divide-sand/40 px-5"
              >
                {summary.lines.map((line) => (
                  <CartLineItem key={line.variantId} line={line} />
                ))}
              </ul>
              <CartFooter />
            </>
          )}

          {error && (
            <p role="alert" className="px-5 py-3 text-xs text-error bg-error-soft">
              {error}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EmptyCart() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="w-14 h-14 rounded-pill bg-peach flex items-center justify-center">
        <ShoppingBag className="w-7 h-7 text-terracotta-deep" />
      </div>
      <p className="text-sm text-ink/70">Tu carrito está vacío.</p>
      <Dialog.Close asChild>
        <Button variant="secondary" size="sm">
          Seguir comprando
        </Button>
      </Dialog.Close>
    </div>
  );
}

function CartLineItem({ line }: { line: PricedCartLine }) {
  const { updateQuantity, setOpen, isPending } = useCart();
  const maxQuantity = Math.min(MAX_UNITS_PER_LINE, line.availableQuantity);
  const description = `${line.productTitle}, talle ${line.size}, color ${line.color}`;

  return (
    <li data-testid="cart-line" className="py-4 flex gap-3">
      <div className="relative w-20 h-24 shrink-0 rounded-img overflow-hidden bg-peach">
        {line.imageUrl ? (
          <Image src={line.imageUrl} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <ShoppingBag className="w-6 h-6 m-auto mt-9 text-terracotta-deep" />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex justify-between gap-2">
          <Link
            href={`/producto/${line.productSlug}`}
            onClick={() => setOpen(false)}
            className="text-sm font-semibold text-ink hover:underline truncate"
          >
            {line.productTitle}
          </Link>
          <span className="text-sm font-bold text-ink shrink-0">
            {format(line.lineTotalInCents)}
          </span>
        </div>
        <p className="text-xs text-ink/70">
          Talle {line.size} · {line.color} · {format(line.priceInCents)} c/u
        </p>

        <LineStatus line={line} />

        <div className="flex items-center justify-between pt-1">
          <div className="inline-flex items-center border border-sand rounded-pill h-9 px-1 bg-white">
            <button
              type="button"
              onClick={() => updateQuantity(line.variantId, line.quantity - 1)}
              disabled={isPending || line.quantity <= 1}
              className="w-7 h-7 flex items-center justify-center text-ink disabled:opacity-30"
              aria-label={`Quitar una unidad de ${description}`}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-7 text-center text-sm font-semibold" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              onClick={() => updateQuantity(line.variantId, line.quantity + 1)}
              disabled={isPending || line.quantity >= maxQuantity}
              className="w-7 h-7 flex items-center justify-center text-ink disabled:opacity-30"
              aria-label={`Agregar una unidad de ${description}`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => updateQuantity(line.variantId, 0)}
            disabled={isPending}
            className="p-2 rounded-pill text-ink/70 hover:text-error hover:bg-error-soft disabled:opacity-30"
            aria-label={`Quitar ${description} del carrito`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

function LineStatus({ line }: { line: PricedCartLine }) {
  const { updateQuantity, isPending } = useCart();
  if (line.status === 'ok') return null;

  if (line.status === 'unavailable' || line.availableQuantity === 0) {
    return (
      <p className="text-xs font-medium text-error">
        {line.status === 'unavailable' ? 'Ya no está disponible.' : 'Se agotó.'} Quitala
        para continuar.
      </p>
    );
  }
  return (
    <p className="text-xs font-medium text-warning">
      Solo quedan {line.availableQuantity}.{' '}
      <button
        type="button"
        disabled={isPending}
        onClick={() => updateQuantity(line.variantId, line.availableQuantity)}
        className="underline font-semibold"
      >
        Dejar {line.availableQuantity}
      </button>
    </p>
  );
}

function CartFooter() {
  const { view } = useCart();

  return (
    <div className="border-t border-sand/60 px-5 py-4 space-y-4 bg-white">
      <div className="flex justify-between text-sm">
        <span className="text-ink/70">Subtotal</span>
        <span className="font-semibold text-ink">
          {format(view.summary.subtotalInCents)}
        </span>
      </div>

      <ShippingPicker />

      {view.totalInCents !== null && (
        <div className="flex justify-between text-base font-bold text-ink border-t border-sand/40 pt-3">
          <span>Total estimado</span>
          <span data-testid="cart-total">{format(view.totalInCents)}</span>
        </div>
      )}

      <div className="space-y-1.5">
        {/* El checkout con Mercado Pago llega en el Corte 5 */}
        <Button variant="primary" size="md" className="w-full" disabled>
          Finalizar compra
        </Button>
        <p className="text-2xs text-center text-ink/70">
          {view.summary.canCheckout
            ? 'El pago con Mercado Pago estará disponible muy pronto.'
            : 'Revisá las prendas marcadas para poder continuar.'}
        </p>
      </div>
    </div>
  );
}

function ShippingPicker() {
  const { view, selection, chooseShipping, isPending } = useCart();
  const [postalCode, setPostalCode] = useState(
    selection?.method === 'delivery' ? selection.postalCode : ''
  );
  const [method, setMethod] = useState<'delivery' | 'pickup'>(
    selection?.method ?? 'delivery'
  );

  const submitPostalCode = (event: React.FormEvent) => {
    event.preventDefault();
    chooseShipping({ method: 'delivery', postalCode });
  };

  return (
    <fieldset className="space-y-2.5">
      <legend className="text-sm font-semibold text-ink mb-2">Envío</legend>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['delivery', 'A domicilio'],
            ['pickup', 'Retiro en local'],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={cn(
              'h-10 rounded-pill border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer focus-within:ring-2 focus-within:ring-ink',
              method === value
                ? 'border-terracotta-deep bg-peach text-ink'
                : 'border-sand text-ink hover:bg-cream'
            )}
          >
            <input
              type="radio"
              name="shipping-method"
              value={value}
              checked={method === value}
              onChange={() => {
                setMethod(value);
                // Al volver a domicilio se descarta el envío anterior hasta ingresar un CP
                chooseShipping(value === 'pickup' ? { method: 'pickup' } : null);
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>

      {method === 'delivery' && (
        <form onSubmit={submitPostalCode} className="flex gap-2">
          <label htmlFor="cart-postal-code" className="sr-only">
            Código postal
          </label>
          <input
            id="cart-postal-code"
            type="text"
            inputMode="text"
            autoComplete="postal-code"
            maxLength={10}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder="Código postal (ej: 1425)"
            className="flex-1 h-10 px-4 text-sm bg-white border border-sand rounded-pill text-ink placeholder:text-ink/70 focus:outline-none focus:ring-2 focus:ring-ink"
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="h-10"
            disabled={isPending}
          >
            Calcular
          </Button>
        </form>
      )}

      {view.shippingError && method === selection?.method && (
        <p role="alert" className="text-xs text-error">
          {view.shippingError}
        </p>
      )}
      {view.shipping && view.shipping.method === method && (
        <div data-testid="shipping-quote" className="flex justify-between gap-3 text-sm">
          <div>
            <p className="font-medium text-ink">{view.shipping.label}</p>
            <p className="text-xs text-ink/70">{view.shipping.deliveryEstimate}</p>
          </div>
          <span className="font-semibold text-ink shrink-0">
            {view.shipping.priceInCents === 0
              ? 'Gratis'
              : format(view.shipping.priceInCents)}
          </span>
        </div>
      )}
    </fieldset>
  );
}
