'use client';

import React, { useState, useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Trash2,
  AlertCircle,
  Image as ImageIcon,
  ArrowRight,
} from 'lucide-react';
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
  priceInPesos: number;
  compareAtPriceInPesos: number | '';
  initialStock: number;
}

export function CreateProductForm({ categories }: CreateProductFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Imágenes
  const [imageUrl, setImageUrl] = useState(
    'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800'
  );
  const [imageAlt, setImageAlt] = useState('');

  // Variantes
  const [variants, setVariants] = useState<VariantRow[]>([
    {
      sku: 'REM-MOD-NEG-S',
      size: 'S',
      color: 'Negro',
      priceInPesos: 28000,
      compareAtPriceInPesos: '',
      initialStock: 10,
    },
    {
      sku: 'REM-MOD-NEG-M',
      size: 'M',
      color: 'Negro',
      priceInPesos: 28000,
      compareAtPriceInPesos: '',
      initialStock: 15,
    },
  ]);

  const [state, formAction, isPending] = useActionState(
    createProductAction,
    null
  );

  // Auto-generar slug y SKU base cuando el usuario escribe el título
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
    if (!imageAlt) {
      setImageAlt(`${val} - Vista principal`);
    }
  };

  const handleAddVariant = () => {
    const skuPrefix = slug ? slug.toUpperCase().slice(0, 6) : 'PROD';
    setVariants((prev) => [
      ...prev,
      {
        sku: `${skuPrefix}-VAR-${prev.length + 1}`,
        size: 'L',
        color: 'Negro',
        priceInPesos: prev[0]?.priceInPesos ?? 25000,
        compareAtPriceInPesos: '',
        initialStock: 5,
      },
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

  const handleSubmit = (formData: FormData) => {
    // Empaquetar todo el payload validado en centavos
    const payload = {
      title,
      slug,
      categoryId,
      description,
      isActive,
      variants: variants.map((v) => ({
        sku: v.sku.trim(),
        size: v.size.trim(),
        color: v.color.trim(),
        priceInCents: Math.round(Number(v.priceInPesos) * 100),
        compareAtPriceInCents:
          v.compareAtPriceInPesos !== ''
            ? Math.round(Number(v.compareAtPriceInPesos) * 100)
            : null,
        initialStock: Number(v.initialStock) || 0,
        isActive: true,
      })),
      images: imageUrl
        ? [
            {
              url: imageUrl.trim(),
              altText: imageAlt.trim() || title,
              sortOrder: 1,
            },
          ]
        : [],
    };

    formData.set('productData', JSON.stringify(payload));
    formAction(formData);
  };

  return (
    <form action={handleSubmit} className="space-y-8">
      {/* Mensaje de Error */}
      {state?.error && (
        <div className="p-3.5 rounded-card bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{state.error}</span>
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
            <p className="text-[11px] text-ink/60">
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
              className="p-4 bg-cream/40 rounded-card border border-sand/60 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end"
            >
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-ink/70 uppercase">
                  Talle
                </label>
                <input
                  type="text"
                  required
                  value={variant.size}
                  onChange={(e) =>
                    handleUpdateVariant(index, 'size', e.target.value)
                  }
                  placeholder="S, M, L..."
                  className="w-full h-9 px-2 text-xs bg-white border border-sand rounded-pill text-center font-bold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-ink/70 uppercase">
                  Color
                </label>
                <input
                  type="text"
                  required
                  value={variant.color}
                  onChange={(e) =>
                    handleUpdateVariant(index, 'color', e.target.value)
                  }
                  placeholder="Negro, Crudo..."
                  className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-ink/70 uppercase">
                  SKU
                </label>
                <input
                  type="text"
                  required
                  value={variant.sku}
                  onChange={(e) =>
                    handleUpdateVariant(index, 'sku', e.target.value)
                  }
                  placeholder="REM-01"
                  className="w-full h-9 px-2 text-[11px] font-mono bg-white border border-sand rounded-pill text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-ink/70 uppercase">
                  Precio ($ ARS)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={variant.priceInPesos}
                  onChange={(e) =>
                    handleUpdateVariant(
                      index,
                      'priceInPesos',
                      parseFloat(e.target.value) || 0
                    )
                  }
                  className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill font-semibold text-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-ink/70 uppercase">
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
                  className="w-full h-9 px-2 text-xs bg-white border border-sand rounded-pill text-center font-bold text-emerald-800 focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="flex justify-end pb-0.5">
                <button
                  type="button"
                  disabled={variants.length <= 1}
                  onClick={() => handleRemoveVariant(index)}
                  className="w-9 h-9 rounded-pill flex items-center justify-center text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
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
