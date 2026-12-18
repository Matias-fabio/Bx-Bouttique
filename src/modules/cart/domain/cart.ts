import { z } from 'zod';
import { Money } from '@/lib/money';
import { fail, ok, type DomainError, type Result } from '@/lib/result';

// Límites de un carrito de invitado. Una boutique no vende 50 prendas distintas por pedido
// y la cookie tiene que entrar en los 4 KB que admite el navegador.
export const MAX_CART_LINES = 20;
export const MAX_UNITS_PER_LINE = 10;

export interface CartLine {
  variantId: string;
  quantity: number;
}

/** Lo que el carrito necesita saber de una variante. Lo provee catalog. */
export interface CartVariant {
  variantId: string;
  productSlug: string;
  productTitle: string;
  sku: string;
  size: string;
  color: string;
  priceInCents: number;
  imageUrl: string | null;
  isPurchasable: boolean; // Variante y producto activos
}

export type CartLineStatus = 'ok' | 'unavailable' | 'insufficient_stock';

export interface PricedCartLine extends CartVariant {
  quantity: number;
  availableQuantity: number;
  lineTotalInCents: number;
  status: CartLineStatus;
}

export interface CartSummary {
  lines: PricedCartLine[];
  itemCount: number;
  subtotalInCents: number; // Solo las líneas que se pueden comprar
  canCheckout: boolean;
}

export type CartError = DomainError<
  'VALIDATION' | 'CART_FULL' | 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'SHIPPING' | 'UNEXPECTED'
>;

const quantitySchema = z.number().int().min(1).max(MAX_UNITS_PER_LINE);

// El cliente solo puede mandar qué variante y cuántas: el precio siempre sale de la base
export const cartItemInputSchema = z
  .object({ variantId: z.string().uuid('Prenda inválida'), quantity: quantitySchema })
  .strict();

export const cartQuantityInputSchema = z
  .object({
    variantId: z.string().uuid('Prenda inválida'),
    quantity: z.number().int().min(0).max(MAX_UNITS_PER_LINE),
  })
  .strict();

export function addLine(
  lines: CartLine[],
  item: CartLine
): Result<CartLine[], CartError> {
  const existing = lines.find((line) => line.variantId === item.variantId);
  if (existing) {
    const quantity = Math.min(existing.quantity + item.quantity, MAX_UNITS_PER_LINE);
    return ok(setLineQuantity(lines, item.variantId, quantity));
  }
  if (lines.length >= MAX_CART_LINES) {
    return fail(
      'CART_FULL',
      `El carrito admite hasta ${MAX_CART_LINES} prendas distintas.`
    );
  }
  return ok([...lines, item]);
}

/** Con cantidad 0 quita la línea. */
export function setLineQuantity(
  lines: CartLine[],
  variantId: string,
  quantity: number
): CartLine[] {
  if (quantity <= 0) return lines.filter((line) => line.variantId !== variantId);
  return lines.map((line) =>
    line.variantId === variantId ? { ...line, quantity } : line
  );
}

// Formato de la cookie: "variantId:cantidad,variantId:cantidad". Más corto y legible que JSON.
export function serializeCartCookie(lines: CartLine[]): string {
  return lines.map((line) => `${line.variantId}:${line.quantity}`).join(',');
}

const cookieLineSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().pipe(quantitySchema),
});

/** Ante cualquier dato inválido devuelve el carrito vacío: la cookie la puede editar cualquiera. */
export function parseCartCookie(value: string | undefined): CartLine[] {
  if (!value) return [];

  let lines: CartLine[] = [];
  for (const part of value.split(',').slice(0, MAX_CART_LINES)) {
    const [variantId, quantity] = part.split(':');
    const line = cookieLineSchema.safeParse({ variantId, quantity });
    if (!line.success) return [];
    const added = addLine(lines, line.data);
    if (added.success) lines = added.data;
  }
  return lines;
}

/**
 * Arma el resumen con precios y stock leídos de la base. Las variantes inexistentes se omiten;
 * las pausadas o sin stock suficiente se muestran marcadas y no suman al subtotal.
 */
export function priceCart(
  lines: CartLine[],
  variants: CartVariant[],
  availableStock: Map<string, number>
): CartSummary {
  const variantsById = new Map(variants.map((v) => [v.variantId, v]));
  const priced: PricedCartLine[] = [];

  for (const line of lines) {
    const variant = variantsById.get(line.variantId);
    if (!variant) continue;

    const availableQuantity = availableStock.get(line.variantId) ?? 0;
    const status: CartLineStatus = !variant.isPurchasable
      ? 'unavailable'
      : line.quantity > availableQuantity
        ? 'insufficient_stock'
        : 'ok';

    priced.push({
      ...variant,
      quantity: line.quantity,
      availableQuantity,
      lineTotalInCents: Money.fromCents(variant.priceInCents).multiply(line.quantity)
        .cents,
      status,
    });
  }

  const purchasable = priced.filter((line) => line.status === 'ok');
  return {
    lines: priced,
    itemCount: priced.reduce((sum, line) => sum + line.quantity, 0),
    subtotalInCents: purchasable.reduce(
      (total, line) => total.add(Money.fromCents(line.lineTotalInCents)),
      Money.zero()
    ).cents,
    canCheckout: priced.length > 0 && purchasable.length === priced.length,
  };
}

/** Lo que ve el cliente: resumen, envío elegido y total. Todo calculado en el servidor. */
export interface CartView {
  summary: CartSummary;
  shipping: ShippingQuoteView | null;
  shippingError: string | null;
  totalInCents: number | null; // null hasta que se elige un envío válido
  notice?: string;
}

// Copia de la forma pública de shipping: domain no importa otros módulos
export interface ShippingQuoteView {
  method: 'delivery' | 'pickup';
  zoneCode: string | null;
  label: string;
  priceInCents: number;
  deliveryEstimate: string;
  postalCode: number | null;
}
