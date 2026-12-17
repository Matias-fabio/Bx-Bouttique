'use client';

import React from 'react';
import { Button } from '@/ui/components/Button';

/** Se muestra cuando falla la carga de una página, por ejemplo si la base no responde. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-2xl font-extrabold text-ink">No pudimos cargar esta página</h1>
      <p className="text-sm text-ink">
        Tuvimos un problema de nuestro lado. Probá de nuevo en unos segundos.
      </p>
      <Button type="button" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
