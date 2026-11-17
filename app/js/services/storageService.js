import { isSupabaseConfigured, supabaseClient } from '../config/supabaseClient.js';

const BUCKET_NAME = 'cotizaciones-imagenes';
const PUBLIC_MARKER = `/storage/v1/object/public/${BUCKET_NAME}/`;

function dataUrlToBlob(dataUrl) {
    const [header, base64] = dataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return { blob: new Blob([bytes], { type: mime }), mime };
}

function getExtensionFromMime(mime) {
    const map = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif'
    };
    return map[mime] || 'png';
}

/**
 * Extrae la ruta interna del objeto dentro del bucket a partir de su URL pública.
 */
export function extractStoragePathFromUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const idx = url.indexOf(PUBLIC_MARKER);
    if (idx === -1) return null;
    return decodeURIComponent(url.slice(idx + PUBLIC_MARKER.length).split('?')[0]);
}

/**
 * Sube una imagen en Base64 (data URL) al bucket de Supabase Storage.
 * Si ya es una URL http(s) o si Supabase no está configurado/disponible, devuelve el valor original.
 */
export async function uploadImageIfNeeded(src, folder = 'general') {
    if (!src || !src.startsWith('data:image/')) {
        return src;
    }
    if (!isSupabaseConfigured()) {
        return src;
    }

    try {
        const { blob, mime } = dataUrlToBlob(src);
        const ext = getExtensionFromMime(mime);
        const safeFolder = String(folder || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filePath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

        const { error } = await supabaseClient.storage
            .from(BUCKET_NAME)
            .upload(filePath, blob, { contentType: mime, upsert: false });

        if (error) {
            console.warn('No se pudo subir imagen a Storage, se conserva local:', error.message);
            return src;
        }

        const { data } = supabaseClient.storage.from(BUCKET_NAME).getPublicUrl(filePath);
        return data?.publicUrl || src;
    } catch (err) {
        console.warn('Error de red al subir imagen a Storage:', err);
        return src;
    }
}

/**
 * Sube un arreglo de imágenes (Base64 o URLs) y retorna sus URLs finales.
 */
export async function uploadImagesBatch(images, folder = 'general') {
    if (!Array.isArray(images) || images.length === 0) return [];
    return Promise.all(images.map((img) => uploadImageIfNeeded(img, folder)));
}

/**
 * Elimina de Supabase Storage una imagen identificada por su URL pública.
 */
export async function deleteImageByUrl(url) {
    if (!isSupabaseConfigured()) return;
    const path = extractStoragePathFromUrl(url);
    if (!path) return;

    try {
        const { error } = await supabaseClient.storage.from(BUCKET_NAME).remove([path]);
        if (error) {
            console.warn('No se pudo eliminar imagen en Storage:', error.message);
        }
    } catch (err) {
        console.warn('Error de red al eliminar imagen en Storage:', err);
    }
}

/**
 * Elimina múltiples imágenes de Supabase Storage a partir de sus URLs públicas.
 */
export async function deleteImagesBatch(urls) {
    if (!isSupabaseConfigured() || !Array.isArray(urls) || urls.length === 0) return;
    const paths = urls.map(extractStoragePathFromUrl).filter(Boolean);
    if (paths.length === 0) return;

    try {
        const { error } = await supabaseClient.storage.from(BUCKET_NAME).remove(paths);
        if (error) {
            console.warn('No se pudieron eliminar imágenes en Storage:', error.message);
        }
    } catch (err) {
        console.warn('Error de red al eliminar lote en Storage:', err);
    }
}
