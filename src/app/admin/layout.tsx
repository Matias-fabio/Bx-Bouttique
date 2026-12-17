import React from 'react';
import Link from 'next/link';
import {
    ShieldCheck,
    LogOut,
    Package,
    Layers,
    ExternalLink,
    Store,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { logoutAction } from '@/app/admin/actions';
import { Button } from '@/ui/components/Button';

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const isFullyAuthenticated = user && aal?.currentLevel === 'aal2';

    // Si no está completamente autenticado con AAL2 (ej: en /admin/login), solo muestra el contenido
    if (!isFullyAuthenticated) {
        return <div className="min-h-screen bg-cream">{children}</div>;
    }

    return (
        <div className="min-h-screen bg-cream flex flex-col text-ink antialiased">
            {/* Barra superior de administración */}
            <header className="bg-white border-b border-sand/60 sticky top-0 z-40 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    {/* Logo y título del panel */}
                    <div className="flex items-center gap-6">
                        <Link
                            href="/admin"
                            className="flex items-center gap-2 font-extrabold text-ink text-base tracking-tight hover:opacity-80 transition-opacity"
                        >
                            <span className="w-8 h-8 rounded-pill bg-terracotta-deep text-white flex items-center justify-center font-bold text-sm">
                                BX
                            </span>
                            <span>Boutique Admin</span>
                        </Link>

                        {/* Navegación interna */}
                        <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
                            <Link
                                href="/admin"
                                className="px-3 py-1.5 rounded-pill bg-peach/70 text-terracotta-deep hover:bg-peach
                    transition-colors"
                            >
                                Inicio
                            </Link>
                            <Link
                                href="/admin/productos"
                                className="px-3 py-1.5 rounded-pill text-ink/70 hover:text-ink hover:bg-peach/50 transition-colors flex items-center gap-1.5"
                            >
                                <Package className="w-3.5 h-3.5" />
                                <span>Productos</span>
                            </Link>
                            <span
                                className="px-3 py-1.5 rounded-pill text-ink/40 cursor-not-allowed flex items-center gap-1.5"
                                title="Disponible en Corte 3"
                            >
                                <Layers className="w-3.5 h-3.5" />
                                <span>Stock (Corte 3)</span>
                            </span>
                        </nav>
                    </div>

                    {/* Estado de seguridad, perfil y botón de logout */}
                    <div className="flex items-center gap-3">
                        {/* Badge de MFA Activo */}
                        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-emerald-50
		border border-emerald-200/80 text-emerald-800 text-[11px] font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>MFA Verificado (AAL2)</span>
                        </div>

                        {/* Email del admin */}
                        <span className="text-xs text-ink/70 font-medium hidden lg:inline-block">
                            {user.email}
                        </span>

                        {/* Enlace para ver la tienda pública */}
                        <Link
                            href="/"
                            target="_blank"
                            className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-ink/70 hover:text-ink px-2.5 py-1.5 rounded-pill hover:bg-cream transition-colors"
                            title="Abrir tienda pública en nueva pestaña"
                        >
                            <Store className="w-3.5 h-3.5" />
                            <span>Ver Tienda</span>
                            <ExternalLink className="w-3 h-3 opacity-60" />
                        </Link>

                    {/* Botón de Logout */}
                    <form action={logoutAction}>
                        <Button
                            type="submit"
                            variant="secondary"
                            size="sm"
                            className="gap-1.5 text-xs h-9 px-3 border-sand/80 hover:bg-peach/50"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Cerrar Sesión</span>
                        </Button>
                    </form>
                </div>
        </div>
        </header >

        {/* Contenido principal */ }
        < main className = "flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10" >
            { children }
        </main >
        </div >);
}