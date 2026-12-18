import 'server-only';
import type { Result } from '@/lib/result';
import type { ShippingRepository } from '../infrastructure/shipping.repository';
import {
  quoteShipping,
  type ShippingError,
  type ShippingQuote,
  type ShippingSelection,
} from '../domain/types';

// Caché: dinámica. Son 3 filas y una tarifa vieja cobraría mal el envío.
export class QuoteShippingUseCase {
  constructor(private readonly repository: ShippingRepository) {}

  async execute(
    selection: ShippingSelection
  ): Promise<Result<ShippingQuote, ShippingError>> {
    // El retiro no depende de las zonas: se evita la consulta
    const zones =
      selection.method === 'pickup' ? [] : await this.repository.getActiveZones();
    return quoteShipping(zones, selection);
  }
}
