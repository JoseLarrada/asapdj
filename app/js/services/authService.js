const CLAVE_CORRECTA = 'asap2026';

/**
 * Verifica la clave de acceso al sistema.
 * En fases posteriores se migrará a Supabase Auth.
 */
export function verifyPassword(password) {
    return password === CLAVE_CORRECTA;
}

