import { describe, expect, it } from 'vitest';
import { isAllowedImageUrl } from './allowed-hosts';

describe('isAllowedImageUrl', () => {
  it.each([
    'https://images.unsplash.com/photo-1?w=800',
    'https://abc.supabase.co/storage/v1/object/public/x.jpg',
  ])('acepta %s', (url) => expect(isAllowedImageUrl(url)).toBe(true));

  it.each([
    'http://images.unsplash.com/photo-1',
    'https://example.com/foto.jpg',
    'https://supabase.co/foto.jpg',
    'https://a.b.supabase.co/foto.jpg',
    'https://evilsupabase.co/foto.jpg',
    'https://images.unsplash.com.evil.com/foto.jpg',
    'no es una url',
  ])('rechaza %s', (url) => expect(isAllowedImageUrl(url)).toBe(false));
});
