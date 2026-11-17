const SUPABASE_URL = 'https://nknvlytfbudqgdqhlulp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VeXUDV92qQ2R8olNCKVpDA_bQq-jHHP';

/**
 * Cliente único de Supabase inicializado desde el SDK global (CDN).
 */
export const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export function isSupabaseConfigured() {
    return (
        Boolean(SUPABASE_URL) &&
        Boolean(SUPABASE_ANON_KEY) &&
        !SUPABASE_ANON_KEY.startsWith('PEGA_AQUI')
    );
}
