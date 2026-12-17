import React from 'react';
import { Header } from './Header';
import { Footer } from './Footer';

/** Marco de la tienda pública. El panel de administración no lo usa. */
export function ShopShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="flex-1 w-full">{children}</main>
      <Footer />
    </>
  );
}
