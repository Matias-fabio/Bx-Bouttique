'use client';

import React, { useState, useTransition } from 'react';
import { cn } from '@/lib/utils';
import { setProductStatusAction } from '../actions';

interface ProductStatusToggleProps {
  productId: string;
  isActive: boolean;
}

export function ProductStatusToggle({ productId, isActive }: ProductStatusToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleToggle = () => {
    startTransition(async () => {
      const result = await setProductStatusAction(productId, !isActive);
      setError(result && !result.success ? result.error : null);
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border transition-all select-none',
          isActive
            ? 'bg-success-soft text-success border-success'
            : 'bg-cream text-ink border-sand',
          isPending ? 'opacity-50 cursor-wait' : 'cursor-pointer'
        )}
        title={isActive ? 'Pausar visibilidad' : 'Publicar producto'}
      >
        <span
          className={cn('w-2 h-2 rounded-full', isActive ? 'bg-success' : 'bg-sand')}
        />
        <span>{isPending ? 'Actualizando...' : isActive ? 'Activo' : 'Pausado'}</span>
      </button>
      {error && (
        <p role="alert" className="mt-1 text-2xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
