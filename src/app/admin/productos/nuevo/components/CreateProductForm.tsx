'use client';

import React, { startTransition, useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, AlertCircle, Image as ImageIcon, ArrowRight } from 'lucide-react';
import { Money } from '@/lib/money';
import { Button } from '@/ui/components/Button';
import { createProductAction } from '../../actions';
import type { Category } from '@/modules/catalog/contracts';

interface CreateProductFormProps {
  categories: Category[];
}

interface VariantRow {
  sku: string;
  size: string;
  color: string;
  // Importes como texto, tal como se escriben: Money los convierte a centavos sin decimales
  price: string;
  compareAtPrice: string;
  initialStock: number;
}

const EMPTY_VARIANT: VariantRow = {
  sku: '',
  size: '',
  color: '',
  price: '',
  compareAtPrice: '',
  initialStock: 0,
};

export function CreateProductForm({ categories }: CreateProductFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Imágenes
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  // Variantes
  const [variants, setVariants] = useState<VariantRow[]>([EMPTY_VARIANT]);
  const [formError, setFormError] = useState<string | null>(null);

  const [state, formAction, isPending] = useActionState(createProductAction, null);

  // Auto-generar el slug cuando el usuario escribe el título
  const handleTitleChange = (val: string) => {
    setTitle(val);
    const generatedSlug = val
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    setSlug(generatedSlug);
  };

  // La nueva fila repite color y precios de la última: lo habitual es que solo cambie el talle
  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      { ...(prev.at(-1) ?? EMPTY_VARIANT), sku: '', size: '', initialStock: 0 },
    ]);
  };

  const handleRemoveVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateVariant = (
    index: number,
    field: keyof VariantRow,
    value: string | number
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === index ? { ...v, [field]: value } : v))
    );
  };

  useEffect(() => {
    if (state?.success) {
      router.push('/admin/productos');
      router.refresh();
    }
  }, [state, router]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsedVariants = [];
    for (const { price, compareAtPrice, ...variant } of variants) {
      const priceMoney = Money.parsePesos(price);
      const compareAtMoney = compareAtPrice.trim()
        ? Money.parsePesos(compareAtPrice)
        : null;

      if (!priceMoney || (compareAtPrice.trim() && !compareAtMoney)) {
        setFormError(
          `Revisá los precios de la variante ${variant.size} ${variant.color}. Ejemplos válidos: 28000 o 28.000,50.`
        );
        return;
      }
      parsedVariants.push({
        ...variant,
        priceInCents: priceMoney.cents,
        compareAtPriceInCents: compareAtMoney?.cents ?? null,
      });
    }

    setFormError(null);
    const formData = new FormData();
    formData.set(
      'productData',
      JSON.stringify({
        title,
        slug,
        categoryId,
        description,
        isActive,
        variants: parsedVariants,
        images: [
          {
            url: imageUrl,
            altText: imageAlt.trim() || `${title} - Vista principal`,
            sortOrder: 1,
          },
        ],
      })
    );
    startTransition(() => formAction(formData));
  };

  const errorMessage = formError ?? (state?.success === false ? state.error : null);

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Mensaje de Error */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-card bg-error-soft border border-error text-error text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 1. Datos Generales */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-ink uppercase tracking-wider border-b border-sand/60 pb-2">
          1. Información General
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Título de la Prenda *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Ej: Remera Boxy Street Heavy"
              className="w-full h-11 px-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Slug (Identificador URL) *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="remera-boxy-street-heavy"
              className="w-full h-11 px-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Categoría *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              className="w-full h-11 px-3 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Estado de Publicación
            </label>
            <div className="flex items-center gap-3 pt-2">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-terracotta-deep focus:ring-ink w-4 h-4 cursor-pointer"
                />
                <span>Publicar inmediatamente en la tienda</span>
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Descripción Detallada
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Composición, detalles de calce, gramaje de tela y cuidados de lavado..."
            className="w-full p-3 text-xs bg-cream/50 border border-sand rounded-card text-ink focus:outline-none focus:ring-2 focus:ring-ink"
          />
        </div>
      </div>

      {/* 2. Fotos de la Prenda */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-ink uppercase tracking-wider border-b border-sand/60 pb-2">
          2. Imagen Principal
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              URL de la Foto
            </label>
            <div className="relative">
              <ImageIcon className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 pl-10 pr-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Texto Alternativo (Accesibilidad)
            </label>
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="Ej: Remera en color negro vista frontal"
              className="w-full h-11 px-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
        </div>
      </div>

      {/* 3. Matriz de Variantes y Stock Inicial */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-sand/60 pb-2">
          <div>
            <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
              3. Variantes de Talle, Color y Stock
            </h2>
            <p className="text-2xs text-ink/60">
              Cada combinación define un SKU y su stock físico inicial en depósito.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddVariant}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-peach/70 text-terracotta-deep text-xs font-bold hover:bg-peach transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar Variante</span>
          </button>
        </div>

        <div className="space-y-3">
          {variants.map((variant, index) => (
            <div
              key={index}
              className="p-4 bg-cream/40 rounded-card border border-sand/60 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-3 items-end"
            >
              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  Talle
                </label>
                <input
                  type="text"
                  required
                  value={variant.size}
                  onChange={(e) => handleUpdateVariant(index, 'size', e.target.value)}
                  placeholder="S, M, L..."
                  className="w-full h-9 px-2 text-xs bg-white border border-sand rounded-pill text-center font-bold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  Color
                </label>
                <input
                  type="text"
                  required
                  value={variant.color}
                  onChange={(e) => handleUpdateVariant(index, 'color', e.target.value)}
                  placeholder="Negro, Crudo..."
                  className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  SKU
                </label>
                <input
                  type="text"
                  required
                  value={variant.sku}
                  onChange={(e) => handleUpdateVariant(index, 'sku', e.target.value)}
                  placeholder="REM-01"
                  className="w-full h-9 px-2 text-2xs font-mono bg-white border border-sand rounded-pill text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  Precio ($ ARS)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={variant.price}
                  onChange={(e) => handleUpdateVariant(index, 'price', e.target.value)}
                  placeholder="28.000"
                  className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill font-semibold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  Precio anterior
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={variant.compareAtPrice}
                  onChange={(e) =>
                    handleUpdateVariant(index, 'compareAtPrice', e.target.value)
                  }
                  placeholder="Opcional"
                  className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill font-semibold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-semibold text-ink/70 uppercase">
                  Stock Inicial
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={variant.initialStock}
                  onChange={(e) =>
                    handleUpdateVariant(
                      index,
                      'initialStock',
                      parseInt(e.target.value, 10) || 0
                    )
                  }
                  className="w-full h-9 px-2 text-xs bg-white border border-sand rounded-pill text-center font-bold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="flex justify-end pb-0.5">
                <button
                  type="button"
                  disabled={variants.length <= 1}
                  onClick={() => handleRemoveVariant(index)}
                  className="w-9 h-9 rounded-pill flex items-center justify-center text-error hover:bg-error-soft border border-transparent hover:border-error transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Eliminar variante"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Botones de acción */}
      <div className="pt-4 flex items-center justify-end gap-3 border-t border-sand/60">
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => router.push('/admin/productos')}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={isPending}
          className="gap-2"
        >
          <span>{isPending ? 'Guardando...' : 'Crear Producto'}</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
}
