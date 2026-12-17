import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { client, db } from '@/lib/db';
import { inventory, stockMovements } from '@/lib/db/schema';
import { createVariantWithStock, resetDatabase } from '@/test/fixtures';
import { adjustStock } from './contracts';

async function readState(variantId: string) {
  const [stock] = await db
    .select()
    .from(inventory)
    .where(eq(inventory.variantId, variantId));
  const movements = await db
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.variantId, variantId));
  return { quantity: stock?.quantity, movements };
}

describe('adjustStock contra PostgreSQL', () => {
  beforeEach(resetDatabase);
  afterAll(() => client.end());

  it('actualiza el stock y asienta el movimiento', async () => {
    const variantId = await createVariantWithStock(10);
    const result = await adjustStock({
      variantId,
      delta: -3,
      reason: 'damaged',
      notes: 'Manchadas',
    });

    expect(result).toMatchObject({ success: true, data: { quantity: 7 } });
    const state = await readState(variantId);
    expect(state.quantity).toBe(7);
    expect(state.movements).toMatchObject([
      { delta: -3, reason: 'damaged', referenceId: 'Manchadas' },
    ]);
  });

  it('no pierde ajustes simultáneos y el ledger coincide con el stock', async () => {
    const variantId = await createVariantWithStock(0);
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        adjustStock({ variantId, delta: 1, reason: 'restock' })
      )
    );

    expect(results.every((r) => r.success)).toBe(true);
    const state = await readState(variantId);
    expect(state.quantity).toBe(20);
    expect(state.movements).toHaveLength(20);
  });

  it('con 5 unidades y 10 descuentos simultáneos, solo 5 tienen éxito', async () => {
    const variantId = await createVariantWithStock(5);
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        adjustStock({ variantId, delta: -1, reason: 'purchase' })
      )
    );

    expect(results.filter((r) => r.success)).toHaveLength(5);
    const state = await readState(variantId);
    expect(state.quantity).toBe(0);
    expect(state.movements).toHaveLength(5);
  });

  it('no permite bajar de las unidades reservadas ni deja rastro en el ledger', async () => {
    const variantId = await createVariantWithStock(5, 3);
    const result = await adjustStock({
      variantId,
      delta: -3,
      reason: 'manual_adjustment',
    });

    expect(result).toMatchObject({
      success: false,
      error: { code: 'INSUFFICIENT_STOCK' },
    });
    const state = await readState(variantId);
    expect(state.quantity).toBe(5);
    expect(state.movements).toHaveLength(0);
  });

  it('crea la fila de inventario si la variante todavía no la tenía', async () => {
    const variantId = await createVariantWithStock(0);
    await db.delete(inventory).where(eq(inventory.variantId, variantId));

    const result = await adjustStock({ variantId, delta: 4, reason: 'restock' });
    expect(result).toMatchObject({ success: true, data: { quantity: 4 } });
  });

  it('devuelve un error tipado, sin SQL, si la variante no existe', async () => {
    const result = await adjustStock({
      variantId: 'b1000000-0000-0000-0000-00000000ffff',
      delta: 1,
      reason: 'restock',
    });

    expect(result).toMatchObject({
      success: false,
      error: { code: 'VARIANT_NOT_FOUND' },
    });
    expect(JSON.stringify(result)).not.toMatch(/insert|failed query/i);
  });
});
