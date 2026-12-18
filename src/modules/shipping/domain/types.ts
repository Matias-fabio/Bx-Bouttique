import { z } from 'zod';
import { fail, ok, type DomainError, type Result } from '@/lib/result';

export interface ShippingZone {
  code: string;
  name: string;
  postalCodeFrom: number;
  postalCodeTo: number;
  priceInCents: number;
  deliveryEstimate: string;
}

export interface ShippingQuote {
  method: 'delivery' | 'pickup';
  zoneCode: string | null;
  label: string;
  priceInCents: number;
  deliveryEstimate: string;
  postalCode: number | null;
}

export type ShippingError = DomainError<'INVALID_POSTAL_CODE' | 'ZONE_NOT_FOUND'>;

export const shippingSelectionSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('pickup') }).strict(),
  z
    .object({ method: z.literal('delivery'), postalCode: z.string().trim().max(10) })
    .strict(),
]);

export type ShippingSelection = z.infer<typeof shippingSelectionSchema>;

// La dirección y el horario del local están pendientes de la clienta (OPEN-QUESTIONS §2)
const PICKUP_QUOTE: ShippingQuote = {
  method: 'pickup',
  zoneCode: null,
  label: 'Retiro en el local',
  priceInCents: 0,
  deliveryEstimate: 'Desde las 24 hs hábiles de acreditado el pago',
  postalCode: null,
};

// 4 dígitos ("1425") o el formato de Correo Argentino: letra de provincia + 4 dígitos
// + 3 letras de manzana ("C1425ABC"). Las letras finales son opcionales.
const POSTAL_CODE_PATTERN = /^(?:[A-Z](\d{4})(?:[A-Z]{3})?|(\d{4}))$/;

/** Devuelve los 4 dígitos que definen la zona, o null si el texto no es un código postal. */
export function parsePostalCode(input: string): number | null {
  const match = POSTAL_CODE_PATTERN.exec(input.trim().toUpperCase());
  if (!match) return null;
  const postalCode = Number(match[1] ?? match[2]);
  return postalCode >= 1000 ? postalCode : null;
}

export function quoteShipping(
  zones: ShippingZone[],
  selection: ShippingSelection
): Result<ShippingQuote, ShippingError> {
  if (selection.method === 'pickup') return ok(PICKUP_QUOTE);

  const postalCode = parsePostalCode(selection.postalCode);
  if (postalCode === null) {
    return fail(
      'INVALID_POSTAL_CODE',
      'Ingresá un código postal válido, por ejemplo 1425 o C1425ABC.'
    );
  }

  const zone = zones.find(
    (z) => postalCode >= z.postalCodeFrom && postalCode <= z.postalCodeTo
  );
  if (!zone) {
    return fail('ZONE_NOT_FOUND', 'Por ahora no hacemos envíos a ese código postal.');
  }

  return ok({
    method: 'delivery',
    zoneCode: zone.code,
    label: `Envío a ${zone.name}`,
    priceInCents: zone.priceInCents,
    deliveryEstimate: zone.deliveryEstimate,
    postalCode,
  });
}

/** Pares de zonas cuyos rangos se pisan. Si los hay, un código postal tendría dos tarifas. */
export function findOverlappingZones(zones: ShippingZone[]): [string, string][] {
  const overlaps: [string, string][] = [];
  zones.forEach((a, i) => {
    for (const b of zones.slice(i + 1)) {
      if (a.postalCodeFrom <= b.postalCodeTo && b.postalCodeFrom <= a.postalCodeTo) {
        overlaps.push([a.code, b.code]);
      }
    }
  });
  return overlaps;
}
