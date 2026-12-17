import type { NextConfig } from 'next';
import { ALLOWED_IMAGE_HOSTS } from './src/lib/images/allowed-hosts';

const nextConfig: NextConfig = {
  // Orígenes permitidos para next/image: bucket de Supabase y fotos de prueba de Unsplash
  images: {
    remotePatterns: ALLOWED_IMAGE_HOSTS.map((hostname) => ({
      protocol: 'https' as const,
      hostname,
    })),
  },
};

export default nextConfig;
