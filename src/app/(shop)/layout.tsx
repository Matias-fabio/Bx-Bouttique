import React from 'react';
import { ShopShell } from '@/ui/layout/ShopShell';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <ShopShell>{children}</ShopShell>;
}
