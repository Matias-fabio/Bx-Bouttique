import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Package,
  Plus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { listProductsWithStock, requireAdmin } from '@/modules/admin/contracts';
import { getCategories } from '@/modules/catalog/contracts';
import { Money } from '@/lib/money';
import { ProductStatusToggle } from './components/ProductStatusToggle';
import { AdjustStockModal } from './components/AdjustStockModal';
import { ProductFilters } from './components/ProductFilters';

interface AdminProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Un filtro inválido en la URL se ignora en lugar de romper la página
const filtersSchema = z.object({
  search: z.string().max(200).optional().catch(undefined),
  categoria: z.string().uuid().optional().catch(undefined),
  estado: z.enum(['all', 'active', 'inactive']).catch('all'),
});

// Caché: dinámica (lee cookies). Stock y precios siempre en tiempo real.
export default async function AdminProductsPage({
  searchParams,
}: AdminProductsPageProps) {
  const session = await requireAdmin();
  if (!session.success) redirect('/admin/login');

  const filters = filtersSchema.parse(await searchParams);

  const [productsList, categories] = await Promise.all([
    listProductsWithStock({
      search: filters.search,
      categoryId: filters.categoria,
      status: filters.estado,
    }),
    getCategories(),
  ]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Header con Título y Botón de Nuevo Producto */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Catálogo de Productos
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-pill bg-peach font-bold text-terracotta-deep">
              {productsList.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink/70">
            Administrá prendas, variantes de talle/color y controlá el stock físico en
            tiempo real.
          </p>
        </div>

        <Link
          href="/admin/productos/nuevo"
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-pill bg-terracotta-deep text-white text-xs font-bold hover:bg-terracotta-hover transition-all active:scale-95 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Producto</span>
        </Link>
      </div>

      {/* 2. Barra de Filtros y Búsqueda (Client Component) */}
      <ProductFilters categories={categories} />

      {/* 3. Listado de Productos */}
      {productsList.length === 0 ? (
        <div className="bg-white rounded-card p-12 text-center border border-sand/60 space-y-3">
          <div className="w-12 h-12 rounded-pill bg-peach/60 text-terracotta-deep flex items-center justify-center mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-ink">No se encontraron productos</h2>
          <p className="text-xs text-ink/70 max-w-sm mx-auto">
            No hay prendas que coincidan con los filtros seleccionados o todavía no
            cargaste productos.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-card border border-sand/60 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-ink">
              <thead className="bg-cream/70 text-ink/70 font-semibold border-b border-sand/60 uppercase tracking-wider text-2xs">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Prenda
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Categoría
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Precio
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Stock Físico
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Estado
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/40">
                {productsList.map((prod) => {
                  const isOutOfStock = prod.totalStock === 0;
                  const isLowStock = prod.totalStock > 0 && prod.totalStock <= 5;

                  return (
                    <tr
                      key={prod.id}
                      className="hover:bg-cream/30 transition-colors group"
                    >
                      {/* Imagen y Título */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-img overflow-hidden bg-sand/30 shrink-0 relative border border-sand/60">
                            {prod.primaryImageUrl && (
                              <Image
                                src={prod.primaryImageUrl}
                                alt={prod.title}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <Link
                              href={`/admin/productos/${prod.id}`}
                              className="font-bold text-ink block hover:underline group-hover:text-terracotta-deep transition-colors"
                            >
                              {prod.title}
                            </Link>
                            <span className="text-2xs text-ink/70">
                              {prod.variantCount}{' '}
                              {prod.variantCount === 1 ? 'variante' : 'variantes'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Categoría */}
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-pill bg-peach/50 text-2xs font-medium text-ink/80">
                          {prod.categoryName}
                        </span>
                      </td>

                      {/* Precio */}
                      <td className="px-4 py-3.5 font-bold text-ink">
                        {prod.minPriceInCents === prod.maxPriceInCents ? (
                          Money.fromCents(prod.minPriceInCents).format()
                        ) : (
                          <span>
                            {Money.fromCents(prod.minPriceInCents).format()} -{' '}
                            {Money.fromCents(prod.maxPriceInCents).format()}
                          </span>
                        )}
                      </td>

                      {/* Stock Badge */}
                      <td className="px-4 py-3.5">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-error-soft border border-error text-error text-2xs font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Agotado (0 un.)</span>
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-warning-soft border border-warning text-warning text-2xs font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Poco stock ({prod.totalStock} un.)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-success-soft border border-success text-success text-2xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{prod.totalStock} unidades</span>
                          </span>
                        )}
                      </td>

                      {/* Switch de Estado Activo/Inactivo */}
                      <td className="px-4 py-3.5">
                        <ProductStatusToggle
                          productId={prod.id}
                          isActive={prod.isActive}
                        />
                      </td>

                      {/* Acciones */}
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/productos/${prod.id}`}
                            className="p-1.5 text-ink/70 hover:text-ink rounded-pill hover:bg-cream transition-colors"
                            title="Editar producto"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <Link
                            href={`/producto/${prod.slug}`}
                            target="_blank"
                            className="p-1.5 text-ink/70 hover:text-ink rounded-pill hover:bg-cream transition-colors"
                            title="Ver en tienda pública"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>

                          {/* Modal de ajuste de stock con las variantes reales del producto */}
                          <AdjustStockModal
                            productTitle={prod.title}
                            variants={prod.variants}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
