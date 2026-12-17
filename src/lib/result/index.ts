/**
 * Resultado explícito de una operación de negocio: obliga a quien llama a manejar el fallo.
 * Equivale a un Result<T> de C#: los errores esperados se retornan, no se lanzan.
 */
export interface DomainError<Code extends string = string> {
  code: Code;
  message: string; // Apto para mostrar al usuario: nunca incluye detalles técnicos
}

export type Result<T, E extends DomainError = DomainError> =
  { success: true; data: T } | { success: false; error: E };

export function ok<T>(data: T): { success: true; data: T } {
  return { success: true, data };
}

export function fail<Code extends string>(
  code: Code,
  message: string
): { success: false; error: DomainError<Code> } {
  return { success: false, error: { code, message } };
}
