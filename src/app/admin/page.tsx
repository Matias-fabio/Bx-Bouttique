import React from 'react';
import Link from 'next/link';
import {
    ShieldCheck,
    Package,
    Layers,
    Sparkles,
    ShoppingBag,
    ExternalLink,
    ArrowRight,
} from 'lucide-react';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/modules/admin/contracts';

export default async function AdminDashboardPage() {
    const session = await requireAdmin();
    if (!session.success) redirect('/admin/login');

    return (
        <div className="space-y-8 sm:space-y-10">
            {/* 1. Bienvenida al Administrador */}
            <section className="bg-white rounded-card p-6 sm:p-8 border border-sand/60 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-peach/80 text-terracotta-deep text-xs font-semibold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Panel de Administración Activo</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                        ¡Hola, {session.data.email.split('@')[0] || 'Admin'}!
                    </h1>
                    <p className="text-xs sm:text-sm text-ink/70 max-w-2xl">
                        Tu sesión cuenta con protección criptográfica de segundo factor (TOTP). Desde este panel podrás gestionar el catálogo, variantes y stock físico de BX Boutique.
                    </p>
                </div>

                <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200/80 rounded-card shrink-0">
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    <div className="text-xs">
                        <p className="font-bold text-emerald-900">Nivel de Seguridad Máximo</p>
                        <p className="text-emerald-700">AAL2 Autenticado con TOTP</p>
                    </div>
                </div>
            </section>

            {/* 2. Tarjetas de Módulos del Roadmap */}
            <section className="space-y-4">
                <h2 className="text-base sm:text-lg font-bold text-ink tracking-tight">
                    Módulos del Sistema
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Módulo Productos (Próximo: Corte 3) */}
                    <div className="bg-white rounded-card p-6 border border-sand/60 shadow-xs space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-pill bg-peach/70 text-terracotta-deep flex items-center justify-center">
                                <Package className="w-5 h-5" />
                            </div>
                            <h3 className="font-bold text-ink text-base">Catálogo de Productos</h3>
                            <p className="text-xs text-ink/70 leading-relaxed">
                                Alta, edición y baja lógica de prendas, gestión de variantes por talle y color, y subida de fotos a Supabase Storage.
                            </p>
                        </div>
                        <div className="pt-2">
                            <Link
                                href="/admin/productos"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-terracotta-deep hover:text-terracotta-hover transition-colors"
                            >
                                <span>Administrar productos</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>

                    {/* Módulo Stock (Próximo: Corte 3) */}
                    <div className="bg-white rounded-card p-6 border border-sand/60 shadow-xs space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-pill bg-peach/70 text-terracotta-deep flex items-center justify-center">
                                <Layers className="w-5 h-5" />
                            </div>
                            <h3 className="font-bold text-ink text-base">Control de Inventario</h3>
                            <p className="text-xs text-ink/70 leading-relaxed">
                                Ajustes manuales de stock físico con registro auditable en el ledger de movimientos (<code className="text-[11px] bg-cream px-1 py-0.5 rounded">stock_movements</code>).
                            </p>
                        </div>
                        <div className="pt-2">
                            <Link
                                href="/admin/productos"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-terracotta-deep hover:text-terracotta-hover transition-colors"
                            >
                                <span>Administrar productos</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>

                    {/* Tienda Pública (Corte 1) */}
                    <div className="bg-white rounded-card p-6 border border-sand/60 shadow-xs space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-pill bg-cream text-ink flex items-center justify-center border border-sand">
                                <ShoppingBag className="w-5 h-5" />
                            </div>
                            <h3 className="font-bold text-ink text-base">Tienda Pública Activa</h3>
                            <p className="text-xs text-ink/70 leading-relaxed">
                                Consultá la experiencia del cliente con catálogo en vivo, fichas de producto responsivas y selector interactivo de variantes.
                            </p>
                        </div>
                        <div className="pt-2">
                            <Link
                                href="/"
                                target="_blank"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta-deep hover:text-terracotta-hover transition-colors"
                            >
                                <span>Visitar tienda pública</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
