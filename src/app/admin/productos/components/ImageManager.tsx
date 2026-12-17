'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
// Import directo a domain: contracts.ts es server-only (ver ADR 0003)
import {
  IMAGE_CONTENT_TYPES,
  imageUploadSchema,
  MAX_IMAGES_PER_PRODUCT,
} from '@/modules/catalog/domain/images';
import { createImageUploadAction } from '../actions';

export interface FormImage {
  url: string;
  altText: string;
}

interface ImageManagerProps {
  images: FormImage[];
  onChange: React.Dispatch<React.SetStateAction<FormImage[]>>;
  isUploading: boolean;
  onUploadingChange: (isUploading: boolean) => void;
}

/** Sube un archivo directo a Supabase Storage. Retorna su URL pública o un mensaje de error. */
async function uploadImage(file: File): Promise<{ url: string } | { error: string }> {
  const input = imageUploadSchema.safeParse({ contentType: file.type, size: file.size });
  if (!input.success) {
    return { error: input.error.errors[0]?.message ?? 'Archivo inválido' };
  }

  const ticket = await createImageUploadAction(input.data);
  if (!ticket.success) return { error: ticket.error };

  // Mismo formato que usa supabase-js; se evita incluir toda la librería en el navegador
  const body = new FormData();
  body.append('cacheControl', '31536000');
  body.append('', file);
  const response = await fetch(ticket.uploadUrl, { method: 'PUT', body });
  return response.ok
    ? { url: ticket.publicUrl }
    : { error: 'Supabase rechazó la subida. Intentá nuevamente.' };
}

export function ImageManager({
  images,
  onChange,
  isUploading,
  onUploadingChange,
}: ImageManagerProps) {
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // Permite volver a elegir el mismo archivo
    if (files.length === 0) return;

    if (images.length + files.length > MAX_IMAGES_PER_PRODUCT) {
      setError(`Podés cargar hasta ${MAX_IMAGES_PER_PRODUCT} imágenes por producto.`);
      return;
    }

    setError(null);
    onUploadingChange(true);
    try {
      for (const file of files) {
        const result = await uploadImage(file);
        if ('error' in result) {
          setError(`${file.name}: ${result.error}`);
          break;
        }
        onChange((prev) => [...prev, { url: result.url, altText: '' }]);
      }
    } catch {
      setError('Se cortó la conexión durante la subida. Intentá nuevamente.');
    } finally {
      onUploadingChange(false);
    }
  };

  const handleMove = (index: number, offset: -1 | 1) => {
    onChange((prev) => {
      const next = [...prev];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  };

  const handleAltText = (url: string, altText: string) => {
    onChange((prev) =>
      prev.map((item) => (item.url === url ? { ...item, altText } : item))
    );
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {images.map((image, index) => (
          <div key={image.url} data-testid="image-item" className="space-y-2">
            <div className="relative aspect-square rounded-img overflow-hidden border border-sand bg-cream">
              <Image
                src={image.url}
                alt={image.altText || `Foto ${index + 1}`}
                fill
                sizes="(max-width: 768px) 50vw, 200px"
                className="object-cover"
              />
              {index === 0 && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-pill bg-terracotta-deep text-white text-2xs font-semibold">
                  Principal
                </span>
              )}
            </div>

            <input
              type="text"
              maxLength={200}
              value={image.altText}
              onChange={(e) => handleAltText(image.url, e.target.value)}
              aria-label={`Descripción de la foto ${index + 1}`}
              placeholder="Descripción de la foto"
              className="w-full h-9 px-3 text-xs bg-white border border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
            />

            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                <IconButton
                  label={`Mover foto ${index + 1} hacia atrás`}
                  disabled={index === 0}
                  onClick={() => handleMove(index, -1)}
                >
                  <ArrowLeft className="w-4 h-4" />
                </IconButton>
                <IconButton
                  label={`Mover foto ${index + 1} hacia adelante`}
                  disabled={index === images.length - 1}
                  onClick={() => handleMove(index, 1)}
                >
                  <ArrowRight className="w-4 h-4" />
                </IconButton>
              </div>
              <IconButton
                label={`Quitar foto ${index + 1}`}
                onClick={() =>
                  onChange((prev) => prev.filter((item) => item.url !== image.url))
                }
              >
                <Trash2 className="w-4 h-4 text-error" />
              </IconButton>
            </div>
          </div>
        ))}

        <label className="aspect-square rounded-img border-2 border-dashed border-sand bg-cream hover:bg-peach flex flex-col items-center justify-center gap-2 p-3 text-center text-xs font-semibold text-ink cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-ink">
          <ImagePlus className="w-6 h-6 text-terracotta-deep" />
          <span>{isUploading ? 'Subiendo...' : 'Agregar fotos'}</span>
          <input
            type="file"
            multiple
            accept={IMAGE_CONTENT_TYPES.join(',')}
            disabled={isUploading}
            onChange={handleFiles}
            className="sr-only"
          />
        </label>
      </div>

      <p className="text-2xs text-ink/70">
        JPG, PNG, WebP o AVIF de hasta 8 MB. La primera foto es la principal.
      </p>
      {error && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}

interface IconButtonProps {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function IconButton({ label, disabled, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="w-9 h-9 rounded-pill flex items-center justify-center text-ink hover:bg-peach transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  );
}
