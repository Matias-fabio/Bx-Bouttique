import { describe, it, expect } from 'vitest';
import {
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

    describe('Reglas de Transición AAL (MFA)', () => {
        function evaluateAccess(
            user: { id: string } | null,
            aal: { currentLevel: 'aal1' | 'aal2'; nextLevel: 'aal1' | 'aal2' } | null
        ) {
            if (!user) return 'redirect_login';
            if (aal?.currentLevel !== 'aal2') return 'require_mfa';
            return 'grant_access';
        }

        it('debe redirigir a login si el usuario es anónimo', () => {
            expect(evaluateAccess(null, null)).toBe('redirect_login');
        });

        it('debe exigir MFA si el usuario solo ingresó con contraseña (AAL1)', () => {
            const user = { id: 'usr_1' };
            const aal = { currentLevel: 'aal1' as const, nextLevel: 'aal2' as const };
            expect(evaluateAccess(user, aal)).toBe('require_mfa');
        });

        it('debe permitir acceso al panel únicamente cuando AAL2 está verificado', () => {
            const user = { id: 'usr_1' };
            const aal = { currentLevel: 'aal2' as const, nextLevel: 'aal2' as const };
            expect(evaluateAccess(user, aal)).toBe('grant_access');
        });
    });
});
