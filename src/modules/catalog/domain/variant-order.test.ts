import { describe, expect, it } from 'vitest';
import { sortVariants } from './variant-order';

describe('sortVariants', () => {
  it('agrupa por color y ordena los talles de menor a mayor', () => {
    const variants = [
      ['XL', 'Negro'],
      ['S', 'Negro'],
      ['M', 'Crudo'],
      ['L', 'Negro'],
      ['M', 'Negro'],
    ].map(([size, color]) => ({ size, color }));
    expect(sortVariants(variants).map((v) => `${v.color} ${v.size}`)).toEqual([
      'Crudo M',
      'Negro S',
      'Negro M',
      'Negro L',
      'Negro XL',
    ]);
  });

  it('ordena talles numéricos por valor y los deja después de las letras', () => {
    const variants = ['100', '38', 'M', '40'].map((size) => ({ size, color: 'Negro' }));
    expect(sortVariants(variants).map((v) => v.size)).toEqual(['M', '38', '40', '100']);
  });
});
