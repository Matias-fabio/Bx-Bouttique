'use client';

import React, {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { Plus, AlertCircle, ArrowRight } from 'lucide-react';
import { Money } from '@/lib/money';
import { Button } from '@/ui/components/Button';
import type { AdminProductDetail } from '@/modules/admin/contracts';
import type { Category } from '@/modules/catalog/contracts';
import { createProductAction, updateProductAction } from '../actions';
import { ImageManager, type FormImage } from './ImageManager';
import { VariantFields, type VariantRow } from './VariantFields';

interface ProductFormProps {
  categories: Category[];
  product?: AdminProductDetail; // Presente: edición. Ausente: alta.
}

const EMPTY_VARIANT: VariantRow = {
  key: 'new-0',
  sku: '',
  size: '',
  color: '',
  price: '',
  compareAtPrice: '',
  stock: 0,
  isActive: true,
};

function toVariantRow(variant: AdminProductDetail['variants'][number]): VariantRow {
  const { priceInCents, compareAtPriceInCents, ...rest } = variant;
  return {
    ...rest,
    key: variant.id,
    price: Money.fromCents(priceInCents).toPesosInput(),
    compareAtPrice: compareAtPriceInCents
      ? Money.fromCents(compareAtPriceInCents).toPesosInput()
      : '',
  };
}

/** Convierte los importes de una fila a centavos. Retorna null si alguno es inválido. */
function parsePrices(variant: VariantRow) {
  const price = Money.parsePesos(variant.price);
  const compareAt = Money.parsePesos(variant.compareAtPrice);
  const hasCompareAt = variant.compareAtPrice.trim() !== '';
  if (!price || (hasCompareAt && !compareAt)) return null;
  return {
    priceInCents: price.cents,
    compareAtPriceInCents: compareAt?.cents ?? null,
  };
}

export function ProductForm({ categories, product }: ProductFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState(product?.title ?? '');
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [categoryId, setCategoryId] = useState(
    product?.categoryId ?? categories[0]?.id ?? ''
  );
  const [description, setDescription] = useState(product?.description ?? '');
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [images, setImages] = useState<FormImage[]>(product?.images ?? []);
  const [isUploading, setIsUploading] = useState(false);
  const [variants, setVariants] = useState<VariantRow[]>(
    product?.variants.map(toVariantRow) ?? [EMPTY_VARIANT]
  );
  const nextKey = useRef(1);
  const [formError, setFormError] = useState<string | null>(null);

  const [state, formAction, isPending] = useActionState(
    product ? updateProductAction : createProductAction,
    null
  );

  // Auto-generar el slug cuando el usuario escribe el título
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (product) return; // En edición el slug es fijo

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
    const { color, price, compareAtPrice } = variants.at(-1) ?? EMPTY_VARIANT;
    const key = `new-${nextKey.current++}`;
    setVariants((prev) => [
      ...prev,
      { ...EMPTY_VARIANT, key, color, price, compareAtPrice },
    ]);
  };

  const handleUpdateVariant = (key: string, changes: Partial<VariantRow>) => {
    setVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...changes } : v)));
  };

  useEffect(() => {
    if (state?.success) {
      router.push('/admin/productos');
      router.refresh();
    }
  }, [state, router]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const existingVariants = [];
    const newVariants = [];
    for (const variant of variants) {
      const prices = parsePrices(variant);
      if (!prices) {
        setFormError(
          `Revisá los precios de la variante ${variant.size} ${variant.color}. Ejemplos válidos: 28000 o 28.000,50.`
        );
        return;
      }
      const { id, sku, size, color } = variant;
      const fields = { sku, size, color, isActive: variant.isActive, ...prices };
      if (id) existingVariants.push({ id, ...fields });
      else newVariants.push({ ...fields, initialStock: variant.stock });
    }

    const common = {
      title,
      categoryId,
      description,
      isActive,
      images: images.map(({ url, altText }, sortOrder) => ({
        url,
        altText: altText.trim() || `Foto ${sortOrder + 1} de ${title}`.slice(0, 200),
        sortOrder,
      })),
    };
    const payload = product
      ? { ...common, productId: product.id, existingVariants, newVariants }
      : { ...common, slug, variants: newVariants };

    setFormError(null);
    const formData = new FormData();
    formData.set('productData', JSON.stringify(payload));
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
              Slug (Identificador URL){product ? ' · fijo' : ' *'}
            </label>
            <input
              type="text"
              required
              value={slug}
              disabled={product !== undefined}
              title={
                product
                  ? 'No se puede cambiar: rompería los enlaces ya compartidos'
                  : undefined
              }
              onChange={(e) => setSlug(e.target.value)}
              placeholder="remera-boxy-street-heavy"
              className="w-full h-11 px-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink disabled:bg-sand/20 disabled:cursor-not-allowed"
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
                <span>Publicado en la tienda</span>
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
          2. Fotos
        </h2>

        <ImageManager
          images={images}
          onChange={setImages}
          isUploading={isUploading}
          onUploadingChange={setIsUploading}
        />
      </div>

      {/* 3. Matriz de Variantes y Stock Inicial */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-sand/60 pb-2">
          <div>
            <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
              3. Variantes de Talle, Color y Stock
            </h2>
            <p className="text-2xs text-ink/70">
              Cada combinación define un SKU.{' '}
              {product && 'El stock se modifica con "Ajustar Stock" desde el listado.'}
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
          {variants.map((variant) => (
            <VariantFields
              key={variant.key}
              variant={variant}
              canRemove={variants.length > 1}
              onChange={(changes) => handleUpdateVariant(variant.key, changes)}
              onRemove={() =>
                setVariants((prev) => prev.filter((v) => v.key !== variant.key))
              }
            />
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
          disabled={isPending || isUploading}
          className="gap-2"
        >
          <span>
            {isPending ? 'Guardando...' : product ? 'Guardar Cambios' : 'Crear Producto'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
}
