import 'server-only';
import type { DomainError, Result } from '@/lib/result';
import { db, type Database } from './index';

export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Señal interna: Drizzle solo revierte una transacción si el callback lanza. */
class RollbackSignal extends Error {
  constructor(readonly failure: { success: false; error: DomainError }) {
    super('rollback');
  }
}

/**
 * Ejecuta `work` en una transacción. Si retorna un Result fallido se revierte todo,
 * y quien llama recibe ese mismo Result sin tener que atrapar excepciones.
 */
export async function runInTransaction<T, E extends DomainError>(
  work: (tx: DbTransaction) => Promise<Result<T, E>>
): Promise<Result<T, E>> {
  try {
    return await db.transaction(async (tx) => {
      const result = await work(tx);
      if (!result.success) throw new RollbackSignal(result);
      return result;
    });
  } catch (error: unknown) {
    if (error instanceof RollbackSignal) {
      return error.failure as { success: false; error: E };
    }
    throw error;
  }
}
