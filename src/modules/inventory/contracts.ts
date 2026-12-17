export * from './domain/types';
import { AdjustStockUseCase } from './application/adjust-stock.use-case';
import { GetStockUseCase } from './application/get-stock.use-case';
import type { AdjustStockInput } from './domain/types';

const adjustStockUseCase = new AdjustStockUseCase();
const getStockUseCase = new GetStockUseCase();

export async function adjustStock(input: AdjustStockInput) {
    return adjustStockUseCase.execute(input);
}

export async function getStockByVariantId(variantId: string) {
	return getStockUseCase.getByVariantId(variantId);
}

export async function getStockByVariantIds(variantIds: string[]) {
    return getStockUseCase.getByVariantIds(variantIds);
}

export async function getStockMovements(variantId: string, limit?: number) {
    return getStockUseCase.getMovements(variantId, limit);
}