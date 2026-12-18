import { describe, expect, it } from 'vitest';
import { SEED_SHIPPING_ZONES } from '@/lib/db/seed-data';
import {
  findOverlappingZones,
  parsePostalCode,
  quoteShipping,
  type ShippingZone,
} from './types';

const zone = (code: string, from: number, to: number, priceInCents: number) => ({
  code,
  name: code.toUpperCase(),
  postalCodeFrom: from,
  postalCodeTo: to,
  priceInCents,
  deliveryEstimate: '48 hs',
});

const ZONES: ShippingZone[] = [
  zone('caba', 1000, 1499, 450000),
  zone('gba', 1500, 1999, 750000),
  zone('interior', 2000, 9999, 1100000),
];

describe('parsePostalCode', () => {
  it.each([
    ['1425', 1425],
    [' 1425 ', 1425],
    ['C1425ABC', 1425],
    ['c1425abc', 1425],
    ['B1636', 1636],
    ['X5000', 5000],
  ])('lee "%s" como %i', (input, expected) => {
    expect(parsePostalCode(input)).toBe(expected);
  });

  it.each(['', '142', '14250', '0999', 'ABCD', 'C1425AB', '1425ABC', 'CC1425'])(
    'rechaza "%s"',
    (input) => expect(parsePostalCode(input)).toBeNull()
  );
});

describe('quoteShipping', () => {
  it('cotiza la zona que contiene el código postal, incluidos los extremos', () => {
    for (const [postalCode, code] of [
      ['1000', 'caba'],
      ['C1499ABC', 'caba'],
      ['1500', 'gba'],
      ['1999', 'gba'],
      ['2000', 'interior'],
      ['9999', 'interior'],
    ]) {
      const quote = quoteShipping(ZONES, { method: 'delivery', postalCode });
      expect(quote).toMatchObject({ success: true, data: { zoneCode: code } });
    }
  });

  it('devuelve tarifa y plazo de la zona', () => {
    expect(quoteShipping(ZONES, { method: 'delivery', postalCode: '1650' })).toEqual({
      success: true,
      data: {
        method: 'delivery',
        zoneCode: 'gba',
        label: 'Envío a GBA',
        priceInCents: 750000,
        deliveryEstimate: '48 hs',
        postalCode: 1650,
      },
    });
  });

  it('el retiro en el local es gratis y no pide código postal', () => {
    expect(quoteShipping(ZONES, { method: 'pickup' })).toMatchObject({
      success: true,
      data: { method: 'pickup', priceInCents: 0 },
    });
  });

  it('informa un código postal inválido', () => {
    expect(quoteShipping(ZONES, { method: 'delivery', postalCode: '12' })).toMatchObject({
      success: false,
      error: { code: 'INVALID_POSTAL_CODE' },
    });
  });

  it('informa cuando ninguna zona cubre el código postal', () => {
    const onlyCaba = [ZONES[0]];
    expect(
      quoteShipping(onlyCaba, { method: 'delivery', postalCode: '5000' })
    ).toMatchObject({
      success: false,
      error: { code: 'ZONE_NOT_FOUND' },
    });
  });
});

describe('findOverlappingZones', () => {
  it('detecta rangos superpuestos', () => {
    const overlapping = [...ZONES, zone('norte', 1900, 2100, 1)];
    expect(findOverlappingZones(overlapping)).toEqual([
      ['gba', 'norte'],
      ['interior', 'norte'],
    ]);
  });

  it('las zonas iniciales no se superponen y cubren todos los códigos postales', () => {
    expect(findOverlappingZones(SEED_SHIPPING_ZONES)).toEqual([]);
    for (let postalCode = 1000; postalCode <= 9999; postalCode++) {
      const quote = quoteShipping(SEED_SHIPPING_ZONES, {
        method: 'delivery',
        postalCode: String(postalCode),
      });
      expect(quote.success, `CP ${postalCode}`).toBe(true);
    }
  });
});
