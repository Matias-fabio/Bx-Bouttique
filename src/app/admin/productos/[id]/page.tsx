import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { getProductWithStock, requireAdmin } from '@/modules/admin/contracts';
import { getCategories } from '@/modules/catalog/contracts';
import { ProductForm } from '../components/ProductForm';

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

// Caché: dinámica (lee cookies). Se edita siempre sobre el estado actual de la base.
export default async function EditProductPage({ params }: EditProductPageProps) {
  const session = await requireAdmin();
  if (!session.success) redirect('/admin/login');

  const id = z
    .string()
    .uuid()
    .safeParse((await params).id);
  if (!id.success) notFound();

  const [product, categories] = await Promise.all([
    getProductWithStock(id.data),
    getCategories(),
  ]);
  if (!product) notFound();

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
      <div>
        <Link
          href="/admin/productos"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/70 hover:text-ink transition-colors mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al catálogo</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
          Editar Producto
        </h1>
        <p className="text-xs sm:text-sm text-ink/70">{product.title}</p>
      </div>

      <div className="bg-white rounded-card p-6 sm:p-8 border border-sand/60 shadow-xs">
        <ProductForm categories={categories} product={product} />
      </div>
    </div>
  );
}
