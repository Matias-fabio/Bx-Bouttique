'use client';

import React, { useTransition } from 'react';
import { toggleProductStatusAction } from '../actions';

interface ProductStatusToggleProps {
  productId: string;
  initialStatus: boolean;
}

export function ProductStatusToggle({
  productId,
  initialStatus,
}: ProductStatusToggleProps) {
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    startTransition(async () => {
      await toggleProductStatusAction(productId);
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold transition-all select-none ${
        initialStatus
          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
          : 'bg-zinc-100 text-zinc-600 border border-zinc-200 hover:bg-zinc-200'
      } ${isPending ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
      title={initialStatus ? 'Pausar visibilidad' : 'Publicar producto'}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          initialStatus ? 'bg-emerald-600' : 'bg-zinc-400'
        }`}
      />
      <span>{isPending ? 'Actualizando...' : initialStatus ? 'Activo' : 'Pausado'}</span>
    </button>
  );
}
