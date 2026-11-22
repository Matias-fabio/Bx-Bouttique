import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
        return { supabaseResponse, user: null, aal: null, isMocked: true };
    }

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
                supabaseResponse = NextResponse.next({
                    request,
                });
                cookiesToSet.forEach(({ name, value, options }) =>
                    supabaseResponse.cookies.set(name, value, options)
                );
            },
        },
    });
// getUser() valida el token criptográficamente contra el servidor de Auth de Supabase
const {data: {user}, } = await supabase.auth.getUser();
// Obtener nivel de autenticación MFA (AAL1 = solo contraseña, AAL2 = MFA verificado)
const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

return { supabaseResponse, user, aal, isMocked: false };
}
