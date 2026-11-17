/**
 * Formatea un valor numérico en dólares estadounidenses (USD).
 */
export function fmtUSD(value) {
    return '$' + (Number(value) || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

/**
 * Formatea un valor numérico en pesos colombianos (COP).
 */
export function fmtCOP(value) {
    return '$' + (Number(value) || 0).toLocaleString('es-CO', {
        maximumFractionDigits: 0
    });
}

/**
 * Retorna la fecha actual en formato YYYY-MM-DD.
 */
export function getTodayISO() {
    return new Date().toISOString().split('T')[0];
}

/**
 * Escapa caracteres HTML especiales para prevenir inyecciones en renderizado dinámico.
 */
export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

