import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
// Import directo a domain (no a contracts.ts): ver el comentario en access.ts
import { evaluateAdminAccess } from '@/modules/admin/domain/access';

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // 1. Refrescar sesión con Supabase
    const { supabaseResponse, user, aal } = await updateSession(request);

    // 2. Proteger exclusivamente las rutas del panel de administración
    if (pathname.startsWith('/admin')) {
        const isLoginPage = pathname === '/admin/login';
        const access = evaluateAdminAccess(user, aal?.currentLevel);

        if (isLoginPage) {
            // Si ya es un admin con MFA verificado, enviarlo al panel
            if (access === 'granted') {
                return NextResponse.redirect(new URL('/admin', request.url));
            }
            return supabaseResponse;
        }

        // Ruta protegida: sin sesión, o con una cuenta que no es admin, redirigir al login
        if (access === 'login_required' || access === 'forbidden') {
            const loginUrl = new URL('/admin/login', request.url);
            loginUrl.searchParams.set('next', pathname);
            return NextResponse.redirect(loginUrl);
        }

        // Es admin pero no tiene MFA verificado (AAL2): exigir segundo factor
        if (access === 'mfa_required') {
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