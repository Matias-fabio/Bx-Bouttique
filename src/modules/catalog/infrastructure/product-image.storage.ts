import 'server-only';
import { randomUUID } from 'node:crypto';
import { env } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { fail, ok, type Result } from '@/lib/result';
import {
  IMAGE_EXTENSIONS,
  PRODUCT_IMAGES_BUCKET,
  type ImageUploadInput,
  type ImageUploadTicket,
} from '../domain/images';
import type { CatalogError } from '../domain/types';

const PUBLIC_PATH = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;

export class ProductImageStorage {
  /**
   * Firma un permiso para que el navegador suba un archivo directo a Supabase. Así la foto no
   * pasa por nuestro servidor, que en Vercel rechaza peticiones de más de 4,5 MB.
   */
  async createUpload(
    input: ImageUploadInput
  ): Promise<Result<ImageUploadTicket, CatalogError>> {
    const supabase = createAdminClient();
    if (!supabase) {
      console.error('[catalog] Falta SUPABASE_SERVICE_ROLE_KEY para subir imágenes');
      return this.unavailable();
    }

    // Nombre aleatorio: el del archivo original podría repetirse o contener datos personales
    const path = `${randomUUID()}.${IMAGE_EXTENSIONS[input.contentType]}`;
    const bucket = supabase.storage.from(PRODUCT_IMAGES_BUCKET);
    const { data, error } = await bucket.createSignedUploadUrl(path);
    if (error) {
      console.error('[catalog] No se pudo firmar la subida de una imagen', error);
      return this.unavailable();
    }

    return ok({
      uploadUrl: data.signedUrl,
      publicUrl: bucket.getPublicUrl(path).data.publicUrl,
    });
  }

  /** Ignora las URLs externas (por ejemplo, las fotos de prueba de Unsplash). */
  async deleteByUrls(urls: string[]): Promise<void> {
    const supabase = createAdminClient();
    if (!supabase) return;

    const ownOrigin = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin;
    const paths = urls
      .map((url) => new URL(url))
      .filter((url) => url.origin === ownOrigin && url.pathname.startsWith(PUBLIC_PATH))
      .map((url) => decodeURIComponent(url.pathname.slice(PUBLIC_PATH.length)));
    if (paths.length === 0) return;

    const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
    if (error) throw error;
  }

  private unavailable() {
    return fail(
      'STORAGE_UNAVAILABLE',
      'No se pudo preparar la subida. Revisá la configuración de Supabase Storage.'
    );
  }
}

export const productImageStorage = new ProductImageStorage();
