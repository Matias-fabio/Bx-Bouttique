import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/modules/admin/contracts';
import { getCategories } from '@/modules/catalog/contracts';
import { CreateProductForm } from './components/CreateProductForm';

export default async function NewProductPage() {
  const session = await requireAdmin();
  if (!session.success) redirect('/admin/login');

  const categories = await getCategories();

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
      {/* Botón Volver y Encabezado */}
      <div>
        <Link
          href="/admin/productos"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/60 hover:text-ink transition-colors mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al catálogo</span>
        </Link>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Alta de Producto
          </h1>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-peach text-terracotta-deep text-xs font-semibold">
            <Sparkles className="w-3 h-3" />
            <span>Corte 3</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm text-ink/70">
          Completá los datos de la prenda, definí los talles y colores disponibles e
          inicializá el stock en depósito.
        </p>
      </div>

      {/* Formulario Interactivo */}
      <div className="bg-white rounded-card p-6 sm:p-8 border border-sand/60 shadow-xs">
        <CreateProductForm categories={categories} />
      </div>
    </div>
  );
}
