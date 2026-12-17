'use client';

import React, { startTransition, useActionState, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Layers, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/ui/components/Button';
import { adjustVariantStockAction } from '../actions';

interface VariantInfo {
  id: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
}

interface AdjustStockModalProps {
  productTitle: string;
  variants: VariantInfo[];
}

export function AdjustStockModal({ productTitle, variants }: AdjustStockModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-cream text-ink text-xs font-semibold border border-sand hover:bg-peach/60 transition-colors"
        >
          <Layers className="w-3.5 h-3.5 text-terracotta-deep" />
          <span>Ajustar Stock</span>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-ink/40 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-card p-6 sm:p-8 shadow-xl border border-sand/80 z-50 focus:outline-none max-h-modal overflow-y-auto">
          <div className="flex items-center justify-between pb-3 border-b border-sand/60">
            <div>
              <Dialog.Title className="text-lg font-bold text-ink">
                Ajuste Manual de Inventario
              </Dialog.Title>
              <Dialog.Description className="text-xs text-ink/70">
                {productTitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-pill hover:bg-cream flex items-center justify-center text-ink/70 hover:text-ink transition-colors"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Radix desmonta el contenido al cerrar: cada apertura arranca con estado limpio */}
          <AdjustStockForm variants={variants} onDone={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface AdjustStockFormProps {
  variants: VariantInfo[];
  onDone: () => void;
}

function AdjustStockForm({ variants, onDone }: AdjustStockFormProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(variants[0]?.id ?? '');
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'subtract'>('add');
  const [amount, setAmount] = useState<number>(1);
  const [reason, setReason] = useState<string>('restock');
  const [notes, setNotes] = useState<string>('');

  const [state, formAction, isPending] = useActionState(adjustVariantStockAction, null);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  const effectiveDelta = adjustmentType === 'add' ? amount : -amount;

  useEffect(() => {
    if (!state?.success) return;
    const timer = setTimeout(onDone, 1200);
    return () => clearTimeout(timer);
    // onDone cambia en cada render del padre; solo interesa reaccionar a un resultado nuevo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Se usa onSubmit y no <form action>: con action React resetea el formulario al terminar,
  // y los <select> podrían mostrar una variante distinta de la que se va a enviar.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };

  return (
    <>
      {state?.success === false && (
        <div className="mt-4 p-3 rounded-card bg-error-soft border border-error text-error text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {state?.success && (
        <div className="mt-4 p-3 rounded-card bg-success-soft border border-success text-success text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <input type="hidden" name="delta" value={effectiveDelta} />

        {/* Selector de Variante */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Seleccionar Variante (Talle / Color)
          </label>
          <select
            name="variantId"
            value={selectedVariantId}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.size} - {v.color} (SKU: {v.sku}) — Stock actual: {v.stock} un.
              </option>
            ))}
          </select>
        </div>

        {/* Tipo de ajuste (+ o -) y Cantidad */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Acción
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-cream rounded-pill border border-sand">
              <button
                type="button"
                onClick={() => {
                  setAdjustmentType('add');
                  setReason('restock');
                }}
                className={`py-1.5 rounded-pill text-xs font-semibold transition-all ${
                  adjustmentType === 'add'
                    ? 'bg-success text-white shadow-xs'
                    : 'text-ink/70 hover:text-ink'
                }`}
              >
                + Sumar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustmentType('subtract');
                  setReason('manual_adjustment');
                }}
                className={`py-1.5 rounded-pill text-xs font-semibold transition-all ${
                  adjustmentType === 'subtract'
                    ? 'bg-error text-white shadow-xs'
                    : 'text-ink/70 hover:text-ink'
                }`}
              >
                - Restar
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Cantidad
            </label>
            <input
              type="number"
              min={1}
              max={
                selectedVariant
                  ? adjustmentType === 'subtract'
                    ? selectedVariant.stock
                    : 9999
                  : 1
              }
              value={amount}
              onChange={(e) => setAmount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              required
              className="w-full h-11 px-4 text-sm bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
        </div>

        {/* Motivo del Ajuste */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Motivo del Movimiento (Auditoría)
          </label>
          <select
            name="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
          >
            {adjustmentType === 'add' ? (
              <>
                <option value="restock">Ingreso de mercadería / Nueva producción</option>
                <option value="refund">Devolución de cliente</option>
                <option value="manual_adjustment">Ajuste manual / Conteo físico</option>
              </>
            ) : (
              <>
                <option value="manual_adjustment">Ajuste manual / Recuento físico</option>
                <option value="damaged">Mercadería fallada o descartada</option>
                <option value="purchase">Salida por venta presencial/local</option>
              </>
            )}
          </select>
        </div>

        {/* Notas opcionales */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Comprobante / Notas (Opcional)
          </label>
          <input
            type="text"
            name="notes"
            maxLength={100}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej: Remito Taller #142 o Rotura en perchero"
            className="w-full h-11 px-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink placeholder:text-ink/70"
          />
        </div>

        {/* Resumen del cambio */}
        {selectedVariant && !state?.success && (
          <div className="p-3 bg-peach/50 rounded-card border border-sand/50 text-xs flex justify-between items-center">
            <span className="text-ink/80">Stock resultante estimado:</span>
            <span className="font-bold text-ink">
              {selectedVariant.stock}{' '}
              {effectiveDelta >= 0 ? `+ ${effectiveDelta}` : `${effectiveDelta}`} ={' '}
              <span className="text-terracotta-deep font-extrabold text-sm">
                {Math.max(0, selectedVariant.stock + effectiveDelta)} un.
              </span>
            </span>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Dialog.Close asChild>
            <Button type="button" variant="secondary" size="sm">
              Cancelar
            </Button>
          </Dialog.Close>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isPending || state?.success}
          >
            {isPending ? 'Guardando...' : 'Asentar Movimiento'}
          </Button>
        </div>
      </form>
    </>
  );
}
