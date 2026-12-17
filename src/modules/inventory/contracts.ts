import 'server-only';
import type { DbTransaction } from '@/lib/db/transaction';
import { AdjustStockUseCase } from './application/adjust-stock.use-case';
import { GetStockUseCase } from './application/get-stock.use-case';
import { InitializeStockUseCase } from './application/initialize-stock.use-case';
import type { AdjustStockInput } from './domain/types';

export * from './domain/types';

const adjustStockUseCase = new AdjustStockUseCase();
const getStockUseCase = new GetStockUseCase();
const initializeStockUseCase = new InitializeStockUseCase();

export async function adjustStock(input: AdjustStockInput) {
  return adjustStockUseCase.execute(input);
}

/** Solo para variantes recién creadas, dentro de la transacción que las crea. */
export async function initializeStock(
  tx: DbTransaction,
  input: { variantId: string; quantity: number }
) {
  return initializeStockUseCase.execute(tx, input);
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
