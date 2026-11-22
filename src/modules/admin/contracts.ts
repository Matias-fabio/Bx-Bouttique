export * from "./domain/types";

import{
    loginSchema,
    mfaVerifySchema,

} from "./domain/types";

export function validateLoginInput(input: unknown) {
    return loginSchema.safeParse(input);
}

export function validateMfaVerifyInput(input: unknown) {
    return mfaVerifySchema.safeParse(input);
}