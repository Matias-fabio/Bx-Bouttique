import { z } from 'zod';

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .min(1, 'El correo electrónico es requerido')
        .email('Ingresá un correo electrónico válido'),
    password: z
        .string()
        .min(6, 'La contraseña debe tener al menos 6 caracteres')
});

export type LoginInput = z.infer<typeof loginSchema>;

export const mfaVerifySchema = z.object({
    factorId: z.string().min(1, 'factorId requerido'),
    challengeId: z.string().min(1, 'challengeId requerido'),
    code: z
        .string()
        .trim()
        .length(6, 'El código debe tener exactamente 6 dígitos')
        .regex(/^\d{6}$/, 'El código debe contener únicamente números'),
});

export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export type AuthState =
    | { status: 'idle' }
    | { status: 'error'; message: string }
    | {
        status: 'mfa_required';
        factorId: string;
        challengeId: string;
        userEmail: string;
    }
    | {
        status: 'mfa_enroll_required';
        factorId: string;
        qrCode: string;
        secret: string;
        userEmail: string;
    }
    | { status: 'success'; redirectTo: string };

export interface AdminUser {
    id: string;
    email: string;
}

/** Producto completo para el formulario de edición. */
export interface AdminProductDetail {
    id: string;
    slug: string;
    title: string;
    description: string;
    categoryId: string;
    isActive: boolean;
    variants: {
        id: string;
        sku: string;
        size: string;
        color: string;
        priceInCents: number;
        compareAtPriceInCents: number | null;
        isActive: boolean;
        stock: number;
    }[];
    images: { url: string; altText: string }[];
}

/** Fila del listado de productos: datos de catálogo combinados con el stock físico. */
export interface AdminProductListItem {
    id: string;
    slug: string;
    title: string;
    categoryName: string;
    isActive: boolean;
    variantCount: number;
    totalStock: number;
    minPriceInCents: number;
    maxPriceInCents: number;
    primaryImageUrl: string | null;
    variants: {
        id: string;
        sku: string;
        size: string;
        color: string;
        stock: number;
    }[];
}