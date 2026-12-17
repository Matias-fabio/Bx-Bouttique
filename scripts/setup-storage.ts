/**
 * Crea (o actualiza) el bucket público de fotos de producto en Supabase Storage.
 * Se puede correr las veces que haga falta: no borra archivos.
 *
 * Uso: pnpm storage:setup — requiere SUPABASE_SERVICE_ROLE_KEY en .env.local
 */
import { createClient } from '@supabase/supabase-js';
import {
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  PRODUCT_IMAGES_BUCKET,
} from '../src/modules/catalog/domain/images';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Sin .env.local: se usan las variables ya definidas en el proceso
}

async function setupStorage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local'
    );
  }

  const { storage } = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const options = {
    public: true, // Las fotos del catálogo son públicas; subir y borrar sigue restringido
    fileSizeLimit: MAX_IMAGE_BYTES,
    allowedMimeTypes: [...IMAGE_CONTENT_TYPES],
  };

  const { data: buckets, error: listError } = await storage.listBuckets();
  if (listError) throw listError;

  const exists = buckets.some((bucket) => bucket.name === PRODUCT_IMAGES_BUCKET);
  const { error } = exists
    ? await storage.updateBucket(PRODUCT_IMAGES_BUCKET, options)
    : await storage.createBucket(PRODUCT_IMAGES_BUCKET, options);
  if (error) throw error;

  console.log(
    `✓ Bucket "${PRODUCT_IMAGES_BUCKET}" ${exists ? 'actualizado' : 'creado'}.`
  );
}

setupStorage().catch((error: unknown) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
