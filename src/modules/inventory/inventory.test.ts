import { describe, it, expect } from 'vitest';
import { adjustStockSchema } from './domain/types';

describe('Inventory Domain - adjustStockSchema', () => {
    const validVariantId = 'b1000000-0000-0000-0000-000000000001';

    it('valida un ajuste manual positivo correctamente', () => {
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: 15,
            reason: 'restock',
            notes: 'Llegada lote producción taller',
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.delta).toBe(15);
            expect(result.data.reason).toBe('restock');
        }
    });

    it('valida un ajuste negativo por daño o rotura', () => {
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: -2,
            reason: 'damaged',
            notes: 'Prenda fallada con mancha',
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.delta).toBe(-2);
            expect(result.data.reason).toBe('damaged');
        }
    });

    it('falla si el delta es 0 (ajuste nulo)', () => {
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: 0,
            reason: 'manual_adjustment',
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.errors[0]?.message).toMatch(/no puede ser cero/i);
        }
    });

    it('falla si el delta no es un entero (stock fraccionario)', () => {
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: 2.5,
            reason: 'manual_adjustment',
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.errors[0]?.message).toMatch(/número entero/i);
        }
    });

    it('falla si el UUID de la variante es inválido', () => {
        const result = adjustStockSchema.safeParse({
            variantId: 'id-invalido-no-uuid',
            delta: 5,
            reason: 'manual_adjustment',
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.errors[0]?.message).toMatch(/inválido/i);
        }
    });

    it('falla si el motivo (reason) no está en el catálogo permitido', () => {
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: 5,
            reason: 'motivo_inexistente',
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.errors[0]?.message).toMatch(/Motivo de movimiento inválido/i);
        }
    });

    it('recorta espacios en las notas y rechaza notas mayores a 100 caracteres', () => {
        const longNotes = 'a'.repeat(101);
        const result = adjustStockSchema.safeParse({
            variantId: validVariantId,
            delta: 5,
            reason: 'manual_adjustment',
            notes: longNotes,
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.errors[0]?.message).toMatch(/superar 100 caracteres/i);
        }
    });
});
