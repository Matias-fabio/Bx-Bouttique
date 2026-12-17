import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { getPostgresError, PG_FOREIGN_KEY_VIOLATION } from '@/lib/db/pg-error';
import { runInTransaction, type DbTransaction } from '@/lib/db/transaction';
import { fail, ok, type Result } from '@/lib/result';
import { inventory, stockMovements } from '../infrastructure/schema';
import {
  adjustStockSchema,
  type AdjustStockInput,
  type InventoryError,
  type InventoryItem,
} from '../domain/types';

export class AdjustStockUseCase {
  async execute(input: AdjustStockInput): Promise<Result<InventoryItem, InventoryError>> {
    const validation = adjustStockSchema.safeParse(input);
    if (!validation.success) {
      return fail(
        'VALIDATION',
        validation.error.errors[0]?.message ?? 'Datos de ajuste inválidos'
      );
    }

    try {
      return await runInTransaction((tx) => this.applyAdjustment(tx, validation.data));
    } catch (error: unknown) {
      if (getPostgresError(error)?.code === PG_FOREIGN_KEY_VIOLATION) {
        return fail('VARIANT_NOT_FOUND', 'La variante no existe.');
      }
      console.error('[inventory] Error inesperado al ajustar stock', error);
      return fail('UNEXPECTED', 'No se pudo ajustar el stock. Intentá nuevamente.');
    }
  }

  private async applyAdjustment(
    tx: DbTransaction,
    { variantId, delta, reason, notes }: AdjustStockInput
  ): Promise<Result<InventoryItem, InventoryError>> {
    // Garantiza que exista la fila para que el UPDATE siguiente sea el único camino
    await tx.insert(inventory).values({ variantId }).onConflictDoNothing();

    // La suma y la guarda las resuelve PostgreSQL en una sola sentencia. Leer, calcular en
    // JS y escribir pierde ajustes cuando dos operaciones ocurren a la vez.
    const newQuantity = sql`${inventory.quantity} + ${delta}`;
    const [updated] = await tx
      .update(inventory)
      .set({ quantity: newQuantity, updatedAt: new Date() })
      .where(
        sql`${eq(inventory.variantId, variantId)} AND ${newQuantity} >= ${inventory.reservedQuantity}`
      )
      .returning();

    if (!updated) return this.insufficientStock(tx, variantId);

    await tx
      .insert(stockMovements)
      .values({ variantId, delta, reason, referenceId: notes || null });

    return ok({
      variantId: updated.variantId,
      quantity: updated.quantity,
      reservedQuantity: updated.reservedQuantity,
      availableQuantity: updated.quantity - updated.reservedQuantity,
      updatedAt: updated.updatedAt,
    });
  }

  private async insufficientStock(
    tx: DbTransaction,
    variantId: string
  ): Promise<Result<InventoryItem, InventoryError>> {
    const [current] = await tx
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    return fail(
      'INSUFFICIENT_STOCK',
      `Stock insuficiente: hay ${current?.quantity ?? 0} unidades, de las cuales ${current?.reservedQuantity ?? 0} están reservadas.`
    );
  }
}
