import { z } from 'zod';

// Reglas de las fotos de producto. Las comparten el formulario, el servidor y el script que
// configura el bucket, que las vuelve a imponer del lado de Supabase.
export const PRODUCT_IMAGES_BUCKET = 'product-images';
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGES_PER_PRODUCT = 10;

// SVG queda afuera a propósito: puede contener scripts
export const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
} as const;

export type ImageContentType = keyof typeof IMAGE_EXTENSIONS;

export const IMAGE_CONTENT_TYPES = Object.keys(IMAGE_EXTENSIONS) as [
  ImageContentType,
  ...ImageContentType[],
];

export const imageUploadSchema = z
  .object({
    contentType: z.enum(IMAGE_CONTENT_TYPES, {
      errorMap: () => ({ message: 'La imagen debe ser JPG, PNG, WebP o AVIF' }),
    }),
    size: z
      .number()
      .int()
      .positive('El archivo está vacío')
      .max(MAX_IMAGE_BYTES, 'La imagen no puede superar 8 MB'),
  })
  .strict();

export type ImageUploadInput = z.infer<typeof imageUploadSchema>;

export interface ImageUploadTicket {
  uploadUrl: string; // Permiso temporal para subir un único archivo
  publicUrl: string; // Dirección definitiva, la que se guarda en el producto
}
