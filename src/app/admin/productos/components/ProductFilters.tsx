'use client';

import React from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import type { Category } from '@/modules/catalog/contracts';

interface ProductFiltersProps {
  categories: Category[];
}

export function ProductFilters({ categories }: ProductFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get('search') ?? '';
  const currentCategory = searchParams.get('categoria') ?? 'all';
  const currentStatus = searchParams.get('estado') ?? 'all';

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || value === 'all') {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const searchVal = formData.get('search') as string;
    updateParam('search', searchVal.trim());
  };

  return (
    <div className="bg-white rounded-card p-4 border border-sand/60 shadow-xs flex flex-col md:flex-row items-center gap-3">
      {/* Buscador de texto */}
      <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
        <Search className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          name="search"
          defaultValue={currentSearch}
          placeholder="Buscar por nombre de prenda..."
          className="w-full h-10 pl-10 pr-4 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
        />
      </form>

      {/* Filtro por Categoría */}
      <div className="flex items-center gap-2 w-full md:w-auto">
        <div className="relative flex-1 md:w-48">
          <select
            value={currentCategory}
            onChange={(e) => updateParam('categoria', e.target.value)}
            className="w-full h-10 px-3 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink cursor-pointer"
          >
            <option value="all">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Filtro por Estado */}
        <div className="relative flex-1 md:w-36">
          <select
            value={currentStatus}
            onChange={(e) => updateParam('estado', e.target.value)}
            className="w-full h-10 px-3 text-xs bg-cream/50 border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink cursor-pointer"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Solo Activos</option>
            <option value="inactive">Solo Pausados</option>
          </select>
        </div>
      </div>
    </div>
  );
}
