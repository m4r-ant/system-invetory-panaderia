export const MIN_PASSWORD_LENGTH=5;
// Technical ceiling shared with login; it keeps scrypt from hashing huge inputs.
export const MAX_PASSWORD_LENGTH=200;
export function isValidPassword(value){
 return typeof value==='string'&&value.length>=MIN_PASSWORD_LENGTH&&value.length<=MAX_PASSWORD_LENGTH;
}
// Rejects only the untouched example from .env.example, not real passwords.
export function isDemoPasswordConfigured(value){
 return isValidPassword(value)&&value!=='replace-with-local-demo-password';
}
