const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

/**
 * Ordena por color y después por talle. PostgreSQL no garantiza un orden y cambia el que
 * devuelve cuando se edita una fila; el alfabético mostraría L, M, S.
 */
export function sortVariants<T extends { size: string; color: string }>(
  variants: T[]
): T[] {
  return [...variants].sort(
    (a, b) => a.color.localeCompare(b.color, 'es') || compareSizes(a.size, b.size)
  );
}

export function compareSizes(a: string, b: string): number {
  const rankA = SIZE_ORDER.indexOf(a.toUpperCase());
  const rankB = SIZE_ORDER.indexOf(b.toUpperCase());
  if (rankA !== -1 && rankB !== -1) return rankA - rankB;
  // Los talles con letras van antes que los numéricos o especiales (38, 40, Único)
  if (rankA !== rankB) return rankA === -1 ? 1 : -1;
  return a.localeCompare(b, 'es', { numeric: true });
}
