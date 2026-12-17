'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface VariantRow {
  key: string; // Identidad estable en pantalla: las filas nuevas todavía no tienen id
  id?: string;
  sku: string;
  size: string;
  color: string;
  // Importes como texto, tal como se escriben: Money los convierte a centavos sin decimales
  price: string;
  compareAtPrice: string;
  stock: number;
  isActive: boolean;
}

interface VariantFieldsProps {
  variant: VariantRow;
  canRemove: boolean;
  onChange: (changes: Partial<VariantRow>) => void;
  onRemove: () => void;
}

const INPUT_STYLES =
  'w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink disabled:bg-cream disabled:cursor-not-allowed';

export function VariantFields({
  variant,
  canRemove,
  onChange,
  onRemove,
}: VariantFieldsProps) {
  const isExisting = variant.id !== undefined;

  return (
    <div
      data-testid="variant-row"
      className={cn(
        'p-4 rounded-card border border-sand/60 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-3 items-end',
        variant.isActive ? 'bg-cream/40' : 'bg-sand/20'
      )}
    >
      <Field label="Talle">
        <input
          type="text"
          required
          maxLength={20}
          value={variant.size}
          onChange={(e) => onChange({ size: e.target.value })}
          placeholder="S, M, L..."
          className={INPUT_STYLES}
        />
      </Field>

      <Field label="Color">
        <input
          type="text"
          required
          maxLength={50}
          value={variant.color}
          onChange={(e) => onChange({ color: e.target.value })}
          placeholder="Negro, Crudo..."
          className={INPUT_STYLES}
        />
      </Field>

      <Field label="SKU">
        <input
          type="text"
          required
          maxLength={50}
          value={variant.sku}
          onChange={(e) => onChange({ sku: e.target.value })}
          placeholder="REM-01"
          className={cn(INPUT_STYLES, 'font-mono')}
        />
      </Field>

      <Field label="Precio ($ ARS)">
        <input
          type="text"
          inputMode="decimal"
          required
          value={variant.price}
          onChange={(e) => onChange({ price: e.target.value })}
          placeholder="28.000"
          className={cn(INPUT_STYLES, 'font-semibold')}
        />
      </Field>

      <Field label="Precio anterior">
        <input
          type="text"
          inputMode="decimal"
          value={variant.compareAtPrice}
          onChange={(e) => onChange({ compareAtPrice: e.target.value })}
          placeholder="Opcional"
          className={INPUT_STYLES}
        />
      </Field>

      <Field label={isExisting ? 'Stock actual' : 'Stock inicial'}>
        <input
          type="number"
          min={0}
          required
          disabled={isExisting}
          title={
            isExisting ? 'Se modifica con "Ajustar Stock" desde el listado' : undefined
          }
          value={variant.stock}
          onChange={(e) => onChange({ stock: parseInt(e.target.value, 10) || 0 })}
          className={cn(INPUT_STYLES, 'font-bold')}
        />
      </Field>

      <div className="flex justify-end items-center h-9">
        {isExisting ? (
          // Las variantes guardadas se desactivan: borrarlas eliminaría su historial de stock
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={variant.isActive}
              onChange={(e) => onChange({ isActive: e.target.checked })}
              className="w-4 h-4 cursor-pointer"
            />
            <span>Activa</span>
          </label>
        ) : (
          <button
            type="button"
            disabled={!canRemove}
            onClick={onRemove}
            className="w-9 h-9 rounded-pill flex items-center justify-center text-error hover:bg-error-soft border border-transparent hover:border-error transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            title="Quitar variante"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-2xs font-semibold text-ink/70 uppercase">{label}</span>
      {children}
    </label>
  );
}
