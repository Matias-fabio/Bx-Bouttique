'use client';

import React, { useState, useActionState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    ShieldCheck,
    Lock,
    Mail,
    KeyRound,
    AlertCircle,
    ArrowRight,
    ArrowLeft,
    Sparkles,
} from 'lucide-react';
import { Button } from '@/ui/components/Button';
import {
    loginWithPasswordAction,
    verifyMfaCodeAction,
} from '@/app/admin/actions';
import type { AuthState } from '@/modules/admin/contracts';

const initialState: AuthState = { status: 'idle' };

function LoginFormContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextUrl = searchParams.get('next') || '/admin';

    const [loginState, loginFormAction, isLoginPending] = useActionState(
        loginWithPasswordAction,
        initialState
    );

    const [mfaState, mfaFormAction, isMfaPending] = useActionState(
        verifyMfaCodeAction,
        initialState
    );

    // Permite volver al paso de contraseña si el admin lo desea
    const [overrideState, setOverrideState] = useState<AuthState | null>(null);

    const activeState = overrideState ?? (mfaState.status !== 'idle' ? mfaState : loginState);

    // Redirigir cuando la autenticación se completa exitosamente
    useEffect(() => {
        if (activeState.status === 'success') {
            router.push(nextUrl);
            router.refresh();
        }
    }, [activeState, nextUrl, router]);

    const handleResetToPassword = () => {
        setOverrideState({ status: 'idle' });
    };

    return (
        <div className="w-full max-w-md mx-auto">
            <div className="bg-white rounded-card p-8 sm:p-10 border border-sand/60 shadow-sm space-y-6">
                {/* Encabezado */}
                <div className="text-center space-y-2">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-pill bg-peach/80
              text-terracotta-deep mb-2">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h1 className="text-2xl font-extrabold text-ink tracking-tight">
                        Panel de Control
                    </h1>
                    <p className="text-xs text-ink/70">
                        Acceso exclusivo para administradores de BX Boutique
                    </p>
                </div>

                {/* Mensaje de Error */}
                {activeState.status === 'error' && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-card bg-red-50 border border-red-200/80
              text-red-800 text-xs">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                        <span>{activeState.message}</span>
                    </div>
                )}

                {/* ESTADO 1: Formulario de Email y Contraseña */}
                {(activeState.status === 'idle' || activeState.status === 'error') && (
                    <form action={loginFormAction} className="space-y-4">
                        <div className="space-y-1.5">
                            <label
                                htmlFor="email"
                                className="block text-xs font-semibold text-ink uppercase tracking-wider"
                            >
                                Correo Electrónico
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2
                    pointer-events-none" />
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    required
                                    placeholder="admin@bxboutique.com.ar"
                                    autoComplete="email"
                                    className="w-full h-11 pl-10 pr-4 text-sm bg-cream/50 border border-sand rounded-pill
                      text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-ink
                      focus:border-transparent transition-all"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label
                                htmlFor="password"
                                className="block text-xs font-semibold text-ink uppercase tracking-wider"
                            >
                                Contraseña
                            </label>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2
                    pointer-events-none" />
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    required
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    className="w-full h-11 pl-10 pr-4 text-sm bg-cream/50 border border-sand rounded-pill
                      text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-ink
                      focus:border-transparent transition-all"
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={isLoginPending}
                            className="w-full gap-2"
                        >
                            <span>{isLoginPending ? 'Verificando...' : 'Continuar'}</span>
                            <ArrowRight className="w-4 h-4" />
                        </Button>
                    </form>
                )}

                {/* ESTADO 2: Desafío de Segundo Factor (MFA TOTP) */}
                {activeState.status === 'mfa_required' && (
                    <form action={mfaFormAction} className="space-y-5">
                        <div className="p-3 bg-peach/40 rounded-card border border-sand/40 text-center space-y-1">
                            <span className="text-[11px] font-semibold text-ink/60 uppercase tracking-wider">
                                Verificación en dos pasos
                            </span>
                            <p className="text-xs font-medium text-ink">
                                Ingresá el código de 6 dígitos generado por tu aplicación autenticadora.
                            </p>
                        </div>

                        <input type="hidden" name="factorId" value={activeState.factorId} />
                        <input type="hidden" name="challengeId" value={activeState.challengeId} />

                        <div className="space-y-1.5 text-center">
                            <label
                                htmlFor="code"
                                className="block text-xs font-semibold text-ink uppercase tracking-wider"
                            >
                                Código de Seguridad (TOTP)
                            </label>
                            <div className="relative max-w-[200px] mx-auto">
                                <KeyRound className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2
                    pointer-events-none" />
                                <input
                                    id="code"
                                    name="code"
                                    type="text"
                                    inputMode="numeric"
                                    pattern="\d{6}"
                                    maxLength={6}
                                    required
                                    autoFocus
                                    placeholder="123456"
                                    className="w-full h-12 pl-10 pr-4 text-center font-mono text-lg tracking-widest bg-cream/50
                      border border-sand rounded-pill text-ink placeholder:text-ink/30 focus:outline-none
                      focus:ring-2 focus:ring-ink focus:border-transparent transition-all"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Button
                                type="submit"
                                variant="primary"
                                size="md"
                                disabled={isMfaPending}
                                className="w-full gap-2"
                            >
                                <span>{isMfaPending ? 'Validando...' : 'Confirmar e Ingresar'}</span>
                                <ShieldCheck className="w-4 h-4" />
                            </Button>

                            <button
                                type="button"
                                onClick={handleResetToPassword}
                                className="w-full py-2 text-xs font-medium text-ink/60 hover:text-ink flex items-center
                    justify-center gap-1.5 transition-colors"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                <span>Volver a ingresar contraseña</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* ESTADO 3: Enrolamiento Inicial de MFA con QR */}
                {activeState.status === 'mfa_enroll_required' && (
                    <form action={mfaFormAction} className="space-y-4">
                        <div className="p-3 bg-peach/40 rounded-card border border-sand/40 text-center space-y-1">
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta-deep uppercase tracking-wider">
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Primer Ingreso - Activá tu MFA</span>
                            </div>
                            <p className="text-xs text-ink/80">
                                Escaneá este código QR con Google Authenticator o Authy en tu celular:
                            </p>
                        </div>

                        {/* Código QR renderizado en SVG o imagen */}
                        <div className="flex justify-center p-4 bg-white rounded-card border border-sand/60">
                            {activeState.qrCode.startsWith('data:image/') ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={activeState.qrCode}
                                    alt="Código QR de autenticación TOTP"
                                    className="w-48 h-48 object-contain"
                                />
                            ) : (
                                <div
                                    dangerouslySetInnerHTML={{ __html: activeState.qrCode }}
                                    className="w-48 h-48 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                                />
                            )}
                        </div>

                        <div className="text-center space-y-1">
                            <span className="text-[10px] text-ink/50 uppercase tracking-wider">
                                O ingresá la clave secreta manualmente:
                            </span>
                            <p className="font-mono text-xs bg-cream/70 py-1.5 px-3 rounded-pill border border-sand text-ink select-all">
                                {activeState.secret}
                            </p>
                        </div>

                        <input type="hidden" name="factorId" value={activeState.factorId} />
                        <input type="hidden" name="challengeId" value={activeState.factorId} />

                        <div className="space-y-1.5 text-center pt-2">
                            <label
                                htmlFor="code"
                                className="block text-xs font-semibold text-ink uppercase tracking-wider"
                            >
                                Código generado en tu app (6 dígitos)
                            </label>
                            <input
                                id="code"
                                name="code"
                                type="text"
                                inputMode="numeric"
                                pattern="\d{6}"
                                maxLength={6}
                                required
                                placeholder="123456"
                                className="w-48 mx-auto h-11 text-center font-mono text-lg tracking-widest bg-cream/50 border
                    border-sand rounded-pill text-ink focus:outline-none focus:ring-2 focus:ring-ink"
                            />
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={isMfaPending}
                            className="w-full"
                        >
                            {isMfaPending ? 'Activando...' : 'Activar y Continuar'}
                        </Button>
                    </form>
                )}
            </div>
        </div>
    );
}

export default function AdminLoginPage() {
    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-cream">
            <Suspense fallback={<div className="text-xs text-ink/60">Cargando panel...</div>}>
                <LoginFormContent />
            </Suspense>
        </div>
    );
}