import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // 1. Refrescar sesión con Supabase
    const { supabaseResponse, user, aal } = await updateSession(request);

    // 2. Proteger exclusivamente las rutas del panel de administración
    if (pathname.startsWith('/admin')) {
        const isLoginPage = pathname === '/admin/login';

        if (isLoginPage) {
            // Si ya está totalmente autenticado con MFA (AAL2), enviarlo al panel
            if (user && aal?.currentLevel === 'aal2') {
                return NextResponse.redirect(new URL('/admin', request.url));
            }
            return supabaseResponse;
        }

        // Ruta protegida: si no hay usuario, redirigir al login
        if (!user) {
            const loginUrl = new URL('/admin/login', request.url);
            loginUrl.searchParams.set('next', pathname);
            return NextResponse.redirect(loginUrl);
        }

        // Si hay usuario pero no tiene MFA verificado (AAL2), exigir segundo factor
        if (aal?.currentLevel !== 'aal2') {
            const mfaUrl = new URL('/admin/login', request.url);
            mfaUrl.searchParams.set('step', 'mfa');
            return NextResponse.redirect(mfaUrl);
        }
    }

    return supabaseResponse;
}

export const config = {
    matcher: [
        /*
         * Aplica a todas las rutas excepto archivos estáticos, imágenes y favicon
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};