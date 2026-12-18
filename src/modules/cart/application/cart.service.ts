import 'server-only';
import { getVariantsForCart } from '@/modules/catalog/contracts';
import { getStockByVariantIds } from '@/modules/inventory/contracts';
import { quoteShipping, type ShippingSelection } from '@/modules/shipping/contracts';
import { fail, ok, type Result } from '@/lib/result';
import {
  addLine,
  cartItemInputSchema,
  cartQuantityInputSchema,
  priceCart,
  setLineQuantity,
  type CartError,
  type CartLine,
  type CartView,
} from '../domain/cart';

/** Dónde se guarda el carrito. En la app es una cookie; en los tests, memoria. */
export interface CartStore {
  read(): Promise<CartLine[]>;
  write(lines: CartLine[]): Promise<void>;
}

// Caché: dinámica en todos los casos. Precio, stock y tarifa se leen en cada pedido.
export class CartService {
  constructor(private readonly store: CartStore) {}

  async getView(
    selection: ShippingSelection | null
  ): Promise<Result<CartView, CartError>> {
    return ok(await this.buildView(await this.store.read(), selection));
  }

  async addItem(
    input: unknown,
    selection: ShippingSelection | null
  ): Promise<Result<CartView, CartError>> {
    const item = cartItemInputSchema.safeParse(input);
    if (!item.success) return fail('VALIDATION', 'Datos de la prenda inválidos.');
    const { variantId } = item.data;

    const [variant] = await getVariantsForCart([variantId]);
    if (!variant?.isPurchasable) {
      return fail('UNAVAILABLE', 'Esta prenda ya no está disponible.');
    }
    const available = (await getStockByVariantIds([variantId])).get(variantId);
    const availableQuantity = available?.availableQuantity ?? 0;
    if (availableQuantity <= 0)
      return fail('OUT_OF_STOCK', 'Esta combinación está agotada.');

    const lines = await this.store.read();
    const added = addLine(lines, item.data);
    if (!added.success) return added;

    // Se recorta al stock disponible en lugar de rechazar: el cliente ve cuántas quedan
    const inCart = added.data.find((line) => line.variantId === variantId)?.quantity ?? 0;
    const capped = Math.min(inCart, availableQuantity);
    const next = setLineQuantity(added.data, variantId, capped);
    await this.store.write(next);

    const view = await this.buildView(next, selection);
    return ok(
      capped < inCart
        ? {
            ...view,
            notice: `Solo quedan ${availableQuantity} unidades de esta combinación.`,
          }
        : view
    );
  }

  async updateQuantity(
    input: unknown,
    selection: ShippingSelection | null
  ): Promise<Result<CartView, CartError>> {
    const item = cartQuantityInputSchema.safeParse(input);
    if (!item.success) return fail('VALIDATION', 'Cantidad inválida.');

    const lines = setLineQuantity(
      await this.store.read(),
      item.data.variantId,
      item.data.quantity
    );
    const view = await this.buildView(lines, selection);
    // Se guarda solo lo que sigue existiendo: así se limpian variantes borradas
    await this.store.write(
      view.summary.lines.map(({ variantId, quantity }) => ({ variantId, quantity }))
    );
    return ok(view);
  }

  private async buildView(
    lines: CartLine[],
    selection: ShippingSelection | null
  ): Promise<CartView> {
    if (lines.length === 0) {
      return {
        summary: priceCart([], [], new Map()),
        shipping: null,
        shippingError: null,
        totalInCents: null,
      };
    }

    const ids = lines.map((line) => line.variantId);
    const [variants, stock] = await Promise.all([
      getVariantsForCart(ids),
      getStockByVariantIds(ids),
    ]);
    const available = new Map(
      [...stock].map(([id, item]) => [id, item.availableQuantity])
    );
    const summary = priceCart(lines, variants, available);

    if (!selection || summary.lines.length === 0) {
      return { summary, shipping: null, shippingError: null, totalInCents: null };
    }

    const quote = await quoteShipping(selection);
    if (!quote.success) {
      return {
        summary,
        shipping: null,
        shippingError: quote.error.message,
        totalInCents: null,
      };
    }
    return {
      summary,
      shipping: quote.data,
      shippingError: null,
      totalInCents: summary.subtotalInCents + quote.data.priceInCents,
    };
  }
}
