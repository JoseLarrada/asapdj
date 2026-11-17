import { isSupabaseConfigured, supabaseClient } from '../config/supabaseClient.js';
import { getTodayISO } from '../domain/formatters.js';
import { deleteImagesBatch } from './storageService.js';

const STORAGE_KEY = 'asap_historial_cotizaciones';

/**
 * Lee el historial guardado localmente en localStorage.
 */
export function getLocalHistory() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveLocalHistory(historial) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(historial));
    } catch (err) {
        console.warn('No se pudo escribir en localStorage (posible límite de cuota):', err);
    }
}

/**
 * Guarda una cotización completa (resumen + payload JSON) en localStorage y Supabase.
 */
export async function saveQuote(datosCompletos) {
    let historial = getLocalHistory().filter((item) => item.cotiz !== datosCompletos.cotiz);
    historial.unshift({
        ...datosCompletos,
        updated_at: new Date().toISOString()
    });
    saveLocalHistory(historial);

    if (!isSupabaseConfigured()) {
        return {
            ok: false,
            notConfigured: true,
            message: 'Falta configurar SUPABASE_ANON_KEY en js/config/supabaseClient.js'
        };
    }

    try {
        const { error } = await supabaseClient.from('asap_cotizaciones').upsert(
            [
                {
                    cotiz: datosCompletos.cotiz,
                    cliente: datosCompletos.cliente,
                    fecha: datosCompletos.fecha,
                    producto: datosCompletos.producto,
                    total_usd: datosCompletos.totalUsd,
                    total_cop: datosCompletos.totalCop,
                    vista: datosCompletos.vista,
                    spec: datosCompletos.spec,
                    descripcion_producto: datosCompletos.descripcion_producto,
                    payload: datosCompletos.payload || {}
                }
            ],
            { onConflict: 'cotiz' }
        );

        if (error) {
            return { ok: false, message: error.message };
        }
        return { ok: true };
    } catch (err) {
        return { ok: false, networkError: true, message: err.message };
    }
}

/**
 * Carga el historial desde Supabase (ordenado por más reciente) con fallback a localStorage.
 */
export async function loadHistory() {
    if (!isSupabaseConfigured()) {
        return getLocalHistory();
    }

    try {
        const { data, error } = await supabaseClient
            .from('asap_cotizaciones')
            .select('*')
            .order('updated_at', { ascending: false });

        if (!error && Array.isArray(data)) {
            const mapped = data.map((item) => ({
                fecha: item.fecha,
                vista: item.vista || 'principal',
                cotiz: item.cotiz,
                cliente: item.cliente,
                producto: item.producto || item.descripcion_producto,
                totalUsd: item.total_usd,
                totalCop: item.total_cop,
                spec: item.spec || '',
                descripcion_producto: item.descripcion_producto || '',
                payload: item.payload || null
            }));
            saveLocalHistory(mapped);
            return mapped;
        }
        return getLocalHistory();
    } catch {
        return getLocalHistory();
    }
}

function collectPayloadImageUrls(payload) {
    if (!payload) return [];
    const urls = [];
    if (Array.isArray(payload.imagenes)) {
        urls.push(...payload.imagenes);
    }
    if (Array.isArray(payload.muestras)) {
        payload.muestras.forEach((m) => {
            if (m?.img) urls.push(m.img);
        });
    }
    return urls;
}

/**
 * Elimina una cotización de localStorage, de Supabase y limpia sus imágenes en Storage.
 */
export async function deleteQuote(cotiz, payload = null) {
    const historial = getLocalHistory().filter((item) => item.cotiz !== cotiz);
    saveLocalHistory(historial);

    const imageUrls = collectPayloadImageUrls(payload);
    if (imageUrls.length > 0) {
        await deleteImagesBatch(imageUrls);
    }

    if (!isSupabaseConfigured()) return;

    try {
        await supabaseClient.from('asap_cotizaciones').delete().eq('cotiz', cotiz);
    } catch (err) {
        console.error('Error al eliminar en Supabase:', err);
    }
}

/**
 * Limpia el historial almacenado localmente.
 */
export function clearLocalHistory() {
    localStorage.removeItem(STORAGE_KEY);
}

/**
 * Sugiere el siguiente número consecutivo de cotización (ej. COT-2026-002 o MUE-2026-002).
 */
export function getNextQuoteNumber(vista, historial = getLocalHistory()) {
    const year = new Date().getFullYear();
    const prefix = vista === 'muestras' ? `MUE-${year}-` : `COT-${year}-`;
    let maxSeq = 0;

    historial.forEach((item) => {
        const code = String(item.cotiz || '');
        if (code.startsWith(prefix)) {
            const num = parseInt(code.slice(prefix.length), 10);
            if (!isNaN(num) && num > maxSeq) maxSeq = num;
        }
    });

    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Genera y descarga un archivo CSV con el historial de cotizaciones.
 */
export function exportHistoryCsv(historial = getLocalHistory()) {
    if (!historial || historial.length === 0) {
        return false;
    }

    let csv = '\uFEFFFecha,Tipo,N. Cotizacion,Cliente,Producto/Detalle,Total USD,Total COP\n';
    historial.forEach((item) => {
        csv += `"${item.fecha || ''}","${item.vista || 'comercial'}","${item.cotiz || ''}","${item.cliente || ''}","${item.producto || ''}","${item.totalUsd || ''}","${item.totalCop || ''}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Historial_ASAP_${getTodayISO()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
}
