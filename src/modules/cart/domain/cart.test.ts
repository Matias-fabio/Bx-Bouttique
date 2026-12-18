import { describe, expect, it } from 'vitest';
import {
  addLine,
  MAX_CART_LINES,
  MAX_UNITS_PER_LINE,
  parseCartCookie,
  priceCart,
  serializeCartCookie,
  setLineQuantity,
  type CartLine,
  type CartVariant,
} from './cart';

const ID_A = 'a0000000-0000-4000-8000-000000000001';
const ID_B = 'b0000000-0000-4000-8000-000000000002';
const ID_C = 'c0000000-0000-4000-8000-000000000003';

const variant = (
  variantId: string,
  priceInCents: number,
  isPurchasable = true
): CartVariant => ({
  variantId,
  productSlug: 'remera',
  productTitle: 'Remera',
  sku: `SKU-${variantId.slice(0, 1)}`,
  size: 'M',
  color: 'Negro',
  priceInCents,
  imageUrl: null,
  isPurchasable,
});

describe('addLine', () => {
  it('suma cantidades si la variante ya está en el carrito', () => {
    const lines = addLine([{ variantId: ID_A, quantity: 1 }], {
      variantId: ID_A,
      quantity: 2,
    });
    expect(lines).toEqual({ success: true, data: [{ variantId: ID_A, quantity: 3 }] });
  });

  it(`no pasa de ${MAX_UNITS_PER_LINE} unidades por prenda`, () => {
    const lines = addLine([{ variantId: ID_A, quantity: 9 }], {
      variantId: ID_A,
      quantity: 5,
    });
    expect(lines).toMatchObject({
      success: true,
      data: [{ quantity: MAX_UNITS_PER_LINE }],
    });
  });

  it(`rechaza una prenda nueva si ya hay ${MAX_CART_LINES} distintas`, () => {
    const full = Array.from({ length: MAX_CART_LINES }, (_, i) => ({
      variantId: `a0000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      quantity: 1,
    }));
    expect(addLine(full, { variantId: ID_B, quantity: 1 })).toMatchObject({
      success: false,
      error: { code: 'CART_FULL' },
    });
  });
});

describe('setLineQuantity', () => {
  const lines: CartLine[] = [
    { variantId: ID_A, quantity: 2 },
    { variantId: ID_B, quantity: 1 },
  ];

  it('cambia la cantidad sin alterar el orden', () => {
    expect(setLineQuantity(lines, ID_A, 4)).toEqual([
      { variantId: ID_A, quantity: 4 },
      { variantId: ID_B, quantity: 1 },
    ]);
  });

  it('con cantidad 0 quita la prenda', () => {
    expect(setLineQuantity(lines, ID_A, 0)).toEqual([{ variantId: ID_B, quantity: 1 }]);
  });
});

describe('cookie del carrito', () => {
  it('ida y vuelta sin pérdidas', () => {
    const lines = [
      { variantId: ID_A, quantity: 2 },
      { variantId: ID_B, quantity: 10 },
    ];
    expect(parseCartCookie(serializeCartCookie(lines))).toEqual(lines);
  });

  it.each([
    ['vacía', undefined],
    ['basura', 'no-es-un-carrito'],
    ['un id inválido', `${ID_A}:1,x:2`],
    ['cantidad cero', `${ID_A}:0`],
    ['cantidad excesiva', `${ID_A}:99`],
    ['cantidad con decimales', `${ID_A}:1.5`],
  ])('con una cookie %s devuelve el carrito vacío', (_case, value) => {
    expect(parseCartCookie(value)).toEqual([]);
  });

  it('une variantes repetidas en una cookie manipulada', () => {
    expect(parseCartCookie(`${ID_A}:2,${ID_A}:3`)).toEqual([
      { variantId: ID_A, quantity: 5 },
    ]);
  });
});

describe('priceCart', () => {
  it('calcula líneas y subtotal en centavos con los precios recibidos', () => {
    const summary = priceCart(
      [
        { variantId: ID_A, quantity: 3 },
        { variantId: ID_B, quantity: 1 },
      ],
      [variant(ID_A, 1999950), variant(ID_B, 2500000)],
      new Map([
        [ID_A, 5],
        [ID_B, 1],
      ])
    );
    expect(summary.lines.map((l) => [l.status, l.lineTotalInCents])).toEqual([
      ['ok', 5999850],
      ['ok', 2500000],
    ]);
    expect(summary).toMatchObject({
      subtotalInCents: 8499850,
      itemCount: 4,
      canCheckout: true,
    });
  });

  it('marca las prendas pausadas o sin stock suficiente y no las suma', () => {
    const summary = priceCart(
      [
        { variantId: ID_A, quantity: 1 },
        { variantId: ID_B, quantity: 3 },
        { variantId: ID_C, quantity: 1 },
      ],
      [variant(ID_A, 1000, false), variant(ID_B, 2000), variant(ID_C, 3000)],
      new Map([
        [ID_A, 9],
        [ID_B, 2],
        [ID_C, 1],
      ])
    );
    expect(summary.lines.map((l) => [l.status, l.availableQuantity])).toEqual([
      ['unavailable', 9],
      ['insufficient_stock', 2],
      ['ok', 1],
    ]);
    expect(summary).toMatchObject({ subtotalInCents: 3000, canCheckout: false });
  });

  it('omite las variantes que ya no existen', () => {
    const summary = priceCart([{ variantId: ID_A, quantity: 1 }], [], new Map());
    expect(summary).toMatchObject({ lines: [], subtotalInCents: 0, canCheckout: false });
  });
});
