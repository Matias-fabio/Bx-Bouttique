import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { client, db } from '@/lib/db';
import { inventory, products, productVariants, shippingZones } from '@/lib/db/schema';
import { SEED_SHIPPING_ZONES } from '@/lib/db/seed-data';
import { createVariantWithStock, resetDatabase } from '@/test/fixtures';
import { CartService, type CartStore } from './application/cart.service';
import type { CartLine } from './domain/cart';

/** Reemplaza la cookie: guarda el carrito en memoria. */
class MemoryCartStore implements CartStore {
  lines: CartLine[] = [];
  async read() {
    return this.lines;
  }
  async write(lines: CartLine[]) {
    this.lines = lines;
  }
}

const UNKNOWN_ID = 'f0000000-0000-4000-8000-000000000000';
const PICKUP = { method: 'pickup' } as const;

describe('CartService contra PostgreSQL', () => {
  let store: MemoryCartStore;
  let cart: CartService;
  let variantId: string;

  beforeEach(async () => {
    await resetDatabase();
    await db.insert(shippingZones).values(SEED_SHIPPING_ZONES);
    variantId = await createVariantWithStock(5, 1); // 4 disponibles
    store = new MemoryCartStore();
    cart = new CartService(store);
  });
  afterAll(() => client.end());

  it('agrega una prenda y toma el precio de la base', async () => {
    const view = await cart.addItem({ variantId, quantity: 2 }, null);
    expect(view).toMatchObject({
      success: true,
      data: {
        summary: { subtotalInCents: 200000, itemCount: 2, canCheckout: true },
        shipping: null,
        totalInCents: null,
      },
    });
    expect(store.lines).toEqual([{ variantId, quantity: 2 }]);
  });

  it('suma el envío según el código postal', async () => {
    await cart.addItem({ variantId, quantity: 1 }, null);
    const view = await cart.getView({ method: 'delivery', postalCode: 'C1425ABC' });
    expect(view).toMatchObject({
      success: true,
      data: {
        shipping: { zoneCode: 'caba', priceInCents: 450000 },
        totalInCents: 550000,
      },
    });
  });

  it('el retiro en el local no suma costo', async () => {
    await cart.addItem({ variantId, quantity: 1 }, null);
    expect(await cart.getView(PICKUP)).toMatchObject({
      success: true,
      data: { totalInCents: 100000 },
    });
  });

  it('con un código postal inválido devuelve el carrito y el error de envío', async () => {
    await cart.addItem({ variantId, quantity: 1 }, null);
    expect(await cart.getView({ method: 'delivery', postalCode: '12' })).toMatchObject({
      success: true,
      data: { shipping: null, shippingError: expect.stringContaining('código postal') },
    });
  });

  it('no agrega más unidades que las disponibles (descontando reservas)', async () => {
    const view = await cart.addItem({ variantId, quantity: 6 }, null);
    expect(view).toMatchObject({
      success: true,
      data: { notice: expect.stringContaining('4') },
    });
    expect(store.lines).toEqual([{ variantId, quantity: 4 }]);
  });

  it('rechaza prendas agotadas, pausadas o inexistentes', async () => {
    await db.update(inventory).set({ quantity: 1, reservedQuantity: 1 });
    expect(await cart.addItem({ variantId, quantity: 1 }, null)).toMatchObject({
      success: false,
      error: { code: 'OUT_OF_STOCK' },
    });

    await db.update(inventory).set({ quantity: 5, reservedQuantity: 0 });
    await db.update(products).set({ isActive: false });
    expect(await cart.addItem({ variantId, quantity: 1 }, null)).toMatchObject({
      success: false,
      error: { code: 'UNAVAILABLE' },
    });

    expect(
      await cart.addItem({ variantId: UNKNOWN_ID, quantity: 1 }, null)
    ).toMatchObject({
      success: false,
      error: { code: 'UNAVAILABLE' },
    });
    expect(store.lines).toEqual([]);
  });

  it('refleja cambios de precio y de stock hechos después de agregar', async () => {
    await cart.addItem({ variantId, quantity: 3 }, null);
    await db
      .update(productVariants)
      .set({ priceInCents: 150000 })
      .where(eq(productVariants.id, variantId));
    await db.update(inventory).set({ quantity: 2, reservedQuantity: 0 });

    const view = await cart.getView(null);
    expect(view).toMatchObject({
      success: true,
      data: {
        summary: {
          lines: [
            { priceInCents: 150000, status: 'insufficient_stock', availableQuantity: 2 },
          ],
          canCheckout: false,
        },
      },
    });
  });

  it('cambia cantidades y quita prendas', async () => {
    await cart.addItem({ variantId, quantity: 1 }, null);
    await cart.updateQuantity({ variantId, quantity: 3 }, null);
    expect(store.lines).toEqual([{ variantId, quantity: 3 }]);

    await cart.updateQuantity({ variantId, quantity: 0 }, null);
    expect(store.lines).toEqual([]);
  });

  it('ignora variantes que ya no existen y limpia la cookie al modificar', async () => {
    store.lines = [
      { variantId: UNKNOWN_ID, quantity: 1 },
      { variantId, quantity: 1 },
    ];
    const view = await cart.getView(null);
    expect(view).toMatchObject({ success: true, data: { summary: { itemCount: 1 } } });

    await cart.updateQuantity({ variantId, quantity: 2 }, null);
    expect(store.lines).toEqual([{ variantId, quantity: 2 }]);
  });

  it('con el carrito vacío no consulta la base', async () => {
    await client.end(); // Si intentara consultar, fallaría
    const view = await new CartService(new MemoryCartStore()).getView(PICKUP);
    expect(view).toMatchObject({
      success: true,
      data: { summary: { lines: [] }, totalInCents: null },
    });
  });
});
