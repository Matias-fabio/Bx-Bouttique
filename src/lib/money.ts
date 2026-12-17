/**
 * Value Object inmutable para representar dinero en BX Boutique.
 * Garantiza que nunca existan operaciones con números de punto flotante.
 */
export class Money {
  readonly cents: number;
  readonly currency: 'ARS';

  private constructor(cents: number) {
    if (!Number.isInteger(cents)) {
      throw new Error(`Los centavos deben ser un número entero. Recibido: ${cents}`);
    }
    if (cents < 0) {
      throw new Error(`El monto no puede ser negativo. Recibido: ${cents}`);
    }
    this.cents = cents;
    this.currency = 'ARS';
  }

  /**
   * Crea una instancia a partir de un entero en centavos.
   * Ej: $1.250,00 -> Money.fromCents(125000)
   */
  static fromCents(cents: number): Money {
    return new Money(cents);
  }

  /**
   * Interpreta un importe escrito en formato argentino ("28000", "28.000", "28.000,50").
   * Opera sobre el texto para no pasar nunca por punto flotante. Retorna null si es inválido.
   */
  static parsePesos(input: string): Money | null {
    const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(input.trim());
    if (!match) return null;

    const pesos = match[1].replaceAll('.', '');
    const cents = Number(pesos + (match[2] ?? '').padEnd(2, '0'));
    return Number.isSafeInteger(cents) ? new Money(cents) : null;
  }

  /** Inverso de parsePesos: texto editable para un campo de formulario ("28000,50"). */
  toPesosInput(): string {
    const digits = String(this.cents).padStart(3, '0');
    const cents = digits.slice(-2);
    return digits.slice(0, -2) + (cents === '00' ? '' : `,${cents}`);
  }

  /**
   * Crea una instancia de $0 ARS.
   */
  static zero(): Money {
    return new Money(0);
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    if (this.cents < other.cents) {
      throw new Error(`Resultado negativo no permitido: ${this.cents} - ${other.cents}`);
    }
    return new Money(this.cents - other.cents);
  }

  multiply(quantity: number): Money {
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error(`La cantidad debe ser un entero no negativo: ${quantity}`);
    }
    return new Money(this.cents * quantity);
  }

  /**
   * Formato estricto para Argentina: $ 1.250,50
   */
  format(): string {
    const amountInPesos = this.cents / 100;
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      minimumFractionDigits: 2,
    }).format(amountInPesos);
  }
}
