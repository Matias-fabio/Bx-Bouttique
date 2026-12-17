# ADR 0004: Subida directa de imágenes a Supabase Storage

- **Estado:** Aceptado
- **Fecha:** 2026-12-16

## Contexto

Las fotos de producto se cargaban pegando una URL. Si pasaran por una Server Action, Vercel rechazaría las de más de 4,5 MB, algo común en fotos de celular.

## Decisión

1. El servidor firma un permiso temporal y el navegador sube el archivo directo a Supabase.
2. El bucket es público y lo crea `pnpm storage:setup`, que también fija tipos y tamaño máximo.
3. Al quitar una foto, el archivo se borra **después** de confirmar la transacción y solo si ningún otro producto la usa.
4. La base guarda la URL pública completa, como antes. Conviven con las fotos de prueba de Unsplash.

## Consecuencias

- Si se sube una foto y se abandona el formulario, el archivo queda sin uso en el bucket. Se acepta: ocupa espacio pero no afecta a la tienda. Si molesta, se agrega una limpieza periódica.
- Cambiar de proyecto de Supabase obliga a reescribir las URLs guardadas.
