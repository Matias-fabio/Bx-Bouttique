import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { inventory, stockMovements } from '../infrastructure/schema';
import {
    adjustStockSchema,
    type AdjustStockInput,
    type InventoryItem,
} from '../domain/types';

export class AdjustStockUseCase {
    async execute(input: AdjustStockInput): Promise<{
        success: boolean;
        error?: string;
        inventory?: InventoryItem;
    }> {
        const validation = adjustStockSchema.safeParse(input);
        if (!validation.success) {
            return {
                success: false,
                error: validation.error.errors[0]?.message ?? 'Datos de ajuste inválidos',
            };
        }

        const { variantId, delta, reason, notes } = validation.data;

        try {
            // Transacción atómica: se actualiza el stock y se registra en el ledger o falla todo junto
            const result = await db.transaction(async (tx) => {
                // 1. Obtener o inicializar registro en inventory
                const existingRows = await tx
                    .select()
                    .from(inventory)
                    .where(eq(inventory.variantId, variantId))
                    .limit(1);
                const currentQty = existingRows[0]?.quantity ?? 0;
                const currentReserved = existingRows[0]?.reservedQuantity ?? 0;
                const newQty = currentQty + delta;

                // Regla de negocio: el stock físico no puede ser negativo ni inferior a las reservas comprometidas
                if (newQty < 0) {
                    throw new Error(
                        `Stock insuficiente para realizar el ajuste. Stock actual: ${currentQty}, intento de ajuste: ${delta}`
                    );
                }
                if (newQty < currentReserved) {
                    throw new Error(
                        `No se puede reducir el stock por debajo de la cantidad comprometida (${currentReserved} unidades reservadas).`
                    );
                }

                let updatedItem: InventoryItem;

                if (existingRows.length > 0) {
                    const [updated] = await tx
                        .update(inventory)
                        .set({
                            quantity: newQty,
                            updatedAt: new Date(),
                        })
                        .where(eq(inventory.variantId, variantId))
                        .returning();

                    updatedItem = {
                        variantId: updated.variantId,
                        quantity: updated.quantity,
                        reservedQuantity: updated.reservedQuantity,
                        availableQuantity: updated.quantity - updated.reservedQuantity,
                        updatedAt: updated.updatedAt,
                    };
                } else {
                    const [inserted] = await tx
                        .insert(inventory)
                        .values({
                            variantId,
                            quantity: newQty,
                            reservedQuantity: 0,
                        })
                        .returning();

                    updatedItem = {
                        variantId: inserted.variantId,
                        quantity: inserted.quantity,
                        reservedQuantity: inserted.reservedQuantity,
                        availableQuantity: inserted.quantity - inserted.reservedQuantity,
                        updatedAt: inserted.updatedAt,
                    };
                }

                // 2. Registrar el movimiento en el ledger inmutable
                await tx.insert(stockMovements).values({
                    variantId,
                    delta,
                    reason,
                    referenceId: notes ?? null,
                });

		return updatedItem;
            });

            return { success: true, inventory: result };
        } catch (err: unknown) {
            const errorMessage =
        err instanceof Error ? err.message : 'Error inesperado al ajustar el stock';
            return { success: false, error: errorMessage };
        }
    }
}