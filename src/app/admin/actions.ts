'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
    hasAdminRole,
    loginSchema,
    mfaVerifySchema,
    type AuthState,
} from '@/modules/admin/contracts';

/**
 * 1. Inicio de sesión con Email y Contraseña.
 * Si las credenciales son válidas, evalúa el nivel AAL y emite el desafío TOTP.
 */
export async function loginWithPasswordAction(
    _prevState: AuthState,
    formData: FormData
): Promise<AuthState> {
    const email = formData.get('email');
    const password = formData.get('password');

    const validation = loginSchema.safeParse({ email, password });
    if (!validation.success) {
        const errorMsg = validation.error.errors[0]?.message ?? 'Datos inválidos';
        return { status: 'error', message: errorMsg };
    }

    const supabase = await createClient();

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: validation.data.email,
        password: validation.data.password,
    });

    if (authError || !authData.user) {
        return {
            status: 'error',
            message: 'Correo electrónico o contraseña incorrectos.',
        };
    }

    // Sin el rol no se ofrece enrolar MFA: un usuario registrado por su cuenta podría vincular
    // su propio segundo factor y pasar por administrador.
    if (!hasAdminRole(authData.user)) {
        await supabase.auth.signOut();
        return {
            status: 'error',
            message: 'Esta cuenta no tiene permisos de administrador.',
        };
    }

    // Verificar estado de MFA (Authenticator Assurance Level)
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    // Caso A: El usuario ya tiene factor TOTP enrolado -> Generar desafío de seguridad
    if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel === 'aal1') {
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();

        if (factorsError) {
            return { status: 'error', message: 'Error al consultar factores de seguridad.' };
        }

        const verifiedFactor = factors.totp.find((f) => f.status === 'verified');

        if (verifiedFactor) {
            const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                factorId: verifiedFactor.id,
            });

            if (challengeError || !challengeData) {
                return { status: 'error', message: 'No se pudo generar el desafío de seguridad.' };
            }

            return {
                status: 'mfa_required',
                factorId: verifiedFactor.id,
                challengeId: challengeData.id,
                userEmail: authData.user.email ?? '',
            };
        }
    }

    // Caso B: El usuario no tiene ningún factor TOTP aún -> Iniciar enrolamiento
    if (aalData?.currentLevel === 'aal1' && aalData?.nextLevel === 'aal1') {
        const { data: enrollData, error: enrollError } = await supabase.auth.mfa.enroll({
            factorType: 'totp',
            issuer: 'BX Boutique',
        });

        if (enrollError || !enrollData) {
            return {
                status: 'error', message: 'Error al inicializar el segundo factor de seguridad.'
            };
        }

        return {
            status: 'mfa_enroll_required',
            factorId: enrollData.id,
            qrCode: enrollData.totp.qr_code,
            secret: enrollData.totp.secret,
            userEmail: authData.user.email ?? '',
        };
    }

    // Caso C: Ya está verificado con AAL2
    return { status: 'success', redirectTo: '/admin' };
}

/**
 * 2. Verificación del código TOTP de 6 dígitos.
 */
export async function verifyMfaCodeAction(
    _prevState: AuthState,
    formData: FormData
    ): Promise<AuthState> {
    const factorId = formData.get('factorId');
    const challengeId = formData.get('challengeId');
    const code = formData.get('code');

    const validation = mfaVerifySchema.safeParse({ factorId, challengeId, code });
    if(!validation.success) {
    const errorMsg = validation.error.errors[0]?.message ?? 'Código inválido';
    return { status: 'error', message: errorMsg };
}

    const supabase = await createClient();

    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: validation.data.factorId,
        code: validation.data.code,
    });

if	(verifyError) {
    return {
        status: 'error',
        message: 'Código de verificación incorrecto o expirado. Intentá nuevamente.',
    };
}

return { status: 'success', redirectTo: '/admin' };
    }

/**
 * 3. Cierre de sesión seguro.
 */
export async function logoutAction() {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect('/admin/login');
}