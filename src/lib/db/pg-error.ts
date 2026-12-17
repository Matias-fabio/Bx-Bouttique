import 'server-only';
import postgres from 'postgres';

export const PG_FOREIGN_KEY_VIOLATION = '23503';
export const PG_UNIQUE_VIOLATION = '23505';

/**
 * Extrae el error original de PostgreSQL. Drizzle lo envuelve en un error cuyo `message`
 * contiene el SQL y sus parámetros, por eso ese mensaje nunca debe llegar a la UI.
 */
export function getPostgresError(
  error: unknown
): { code: string; constraint: string | undefined } | null {
  const source = error instanceof Error && error.cause ? error.cause : error;
  if (source instanceof postgres.PostgresError) {
    return { code: source.code, constraint: source.constraint_name };
  }
  return null;
}
