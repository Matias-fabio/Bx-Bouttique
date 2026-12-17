import { describe, it, expect } from 'vitest';
import {
    evaluateAdminAccess,
    validateLoginInput,
    validateMfaVerifyInput,
} from './contracts';

describe('Admin Auth - Validaciones de Entrada (Zod)', () => {
    describe('validateLoginInput', () => {
        it('debe aceptar credenciales válidas', () => {
            const result = validateLoginInput({
                email: 'admin@bxboutique.com.ar',
                password: 'passwordSegura123',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.email).toBe('admin@bxboutique.com.ar');
            }
        });

        it('debe sanitizar espacios en el correo', () => {
            const result = validateLoginInput({
                email: '  admin@bxboutique.com.ar  ',
                password: 'password123',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.email).toBe('admin@bxboutique.com.ar');
            }
        });

        it('debe rechazar correos con formato inválido', () => {
            const result = validateLoginInput({
                email: 'correo-invalido',
                password: 'password123',
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errors[0]?.message).toContain('correo electrónico válido');
            }
        });

        it('debe rechazar contraseñas de menos de 6 caracteres', () => {
            const result = validateLoginInput({
                email: 'admin@bxboutique.com.ar',
                password: '12345',
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errors[0]?.message).toContain('al menos 6 caracteres');
            }
        });
    });

    describe('validateMfaVerifyInput (TOTP 6 dígitos)', () => {
        it('debe aceptar códigos numéricos válidos de 6 dígitos', () => {
            const result = validateMfaVerifyInput({
                factorId: 'factor_123',
                challengeId: 'challenge_456',
                code: '849201',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.code).toBe('849201');
            }
        });

        it('debe recortar espacios accidentales al inicio o fin del código', () => {
            const result = validateMfaVerifyInput({
                factorId: 'factor_123',
                challengeId: 'challenge_456',
                code: '  123456  ',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.code).toBe('123456');
            }
        });

        it('debe rechazar códigos con menos o más de 6 dígitos', () => {
            const shortCode = validateMfaVerifyInput({
                factorId: 'factor_123',
                challengeId: 'challenge_456',
                code: '12345',
            });
            const longCode = validateMfaVerifyInput({
                factorId: 'factor_123',
                challengeId: 'challenge_456',
                code: '1234567',
            });

            expect(shortCode.success).toBe(false);
            expect(longCode.success).toBe(false);
        });

        it('debe rechazar códigos con letras o caracteres especiales', () => {
            const alphaCode = validateMfaVerifyInput({
                factorId: 'factor_123',
                challengeId: 'challenge_456',
                code: '12A456',
            });

            expect(alphaCode.success).toBe(false);
            if (!alphaCode.success) {
                expect(alphaCode.error.errors[0]?.message).toContain('únicamente números');
            }
        });

        it('debe rechazar peticiones sin factorId o challengeId', () => {
            const missingFactor = validateMfaVerifyInput({
                factorId: '',
                challengeId: 'challenge_456',
                code: '123456',
            });

            expect(missingFactor.success).toBe(false);
        });
    });

    describe('evaluateAdminAccess', () => {
        const admin = { app_metadata: { role: 'admin' } };

        it('exige login a un usuario anónimo', () => {
            expect(evaluateAdminAccess(null, null)).toBe('login_required');
        });

        it('rechaza a quien no tiene el rol, incluso con AAL2', () => {
            expect(evaluateAdminAccess({ app_metadata: {} }, 'aal2')).toBe('forbidden');
            expect(evaluateAdminAccess({}, 'aal2')).toBe('forbidden');
        });

        it('exige MFA a un admin que solo ingresó con contraseña (AAL1)', () => {
            expect(evaluateAdminAccess(admin, 'aal1')).toBe('mfa_required');
            expect(evaluateAdminAccess(admin, null)).toBe('mfa_required');
        });

        it('permite el acceso únicamente a un admin con AAL2', () => {
            expect(evaluateAdminAccess(admin, 'aal2')).toBe('granted');
        });
    });
});
