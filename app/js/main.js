import { isSupabaseConfigured } from './config/supabaseClient.js';
import { getTodayISO } from './domain/formatters.js';
import { verifyPassword } from './services/authService.js';
import { getNextQuoteNumber, saveQuote } from './services/quotesService.js';
import { uploadImageIfNeeded, uploadImagesBatch } from './services/storageService.js';
import { quoteStore } from './state/quoteStore.js';
import {
    calcularTodo,
    hydrateCommercialQuote,
    initCommercialView,
    limpiarComercial,
    renderCommercialGallery,
    serializeCommercialQuote
} from './ui/commercialView.js';
import { initLightbox } from './ui/galleryModal.js';
import { cargarHistorialEnTabla, initHistoryView } from './ui/historyView.js';
import { showToast } from './ui/notifications.js';
import {
    calcularMuestras,
    hydrateSamplesQuote,
    initSamplesView,
    limpiarMuestras,
    renderSamplesGallery,
    serializeSamplesQuote
} from './ui/samplesView.js';

function cambiarVista(vista) {
    quoteStore.vistaActual = vista;
    document.getElementById('tab-principal').className = vista === 'principal' ? 'btn-tab active' : 'btn-tab';
    document.getElementById('tab-muestras').className = vista === 'muestras' ? 'btn-tab active' : 'btn-tab';
    document.getElementById('view-principal').className =
        vista === 'principal' ? 'app-view active-view' : 'app-view';
    document.getElementById('view-muestras').className =
        vista === 'muestras' ? 'app-view active-view' : 'app-view';
}

const SESSION_AUTH_KEY = 'asap_auth_ok';

function updateCloudBadge(online) {
    const badge = document.getElementById('cloud-status-badge');
    if (!badge) return;
    badge.textContent = online ? '🟢 Nube conectada' : '🟡 Modo local';
}

function unlockApp() {
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app-container').style.display = 'block';
    const hoy = getTodayISO();
    document.getElementById('input-fecha').value = hoy;
    document.getElementById('m-input-fecha').value = hoy;
    updateCloudBadge(isSupabaseConfigured());
    calcularTodo();
    calcularMuestras();
    cargarHistorialEnTabla();
}

function handleLogin() {
    const password = document.getElementById('password-input').value;
    if (verifyPassword(password)) {
        sessionStorage.setItem(SESSION_AUTH_KEY, '1');
        unlockApp();
    } else {
        document.getElementById('error-msg').style.display = 'block';
    }
}

async function waitForActiveViewImages() {
    const activeView = document.querySelector('.app-view.active-view');
    if (!activeView) return;
    const imgs = Array.from(activeView.querySelectorAll('img'));
    await Promise.all(
        imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((resolve) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
                setTimeout(resolve, 2500);
            });
        })
    );
}

function syncPrintMirrorTextareas() {
    const pairs = [
        ['prod-spec', 'prod-spec-print'],
        ['m-prod-spec', 'm-prod-spec-print']
    ];
    pairs.forEach(([srcId, destId]) => {
        const src = document.getElementById(srcId);
        const dest = document.getElementById(destId);
        if (src && dest) {
            dest.textContent = src.value.trim();
        }
    });
}

async function prepareCurrentQuotePayload() {
    const isPrincipal = quoteStore.vistaActual === 'principal';

    if (isPrincipal) {
        const raw = serializeCommercialQuote();
        const folder = raw.cotiz || 'comercial';
        const uploadedImages = await uploadImagesBatch(raw.imagenes, folder);
        quoteStore.listaImagenes = uploadedImages;
        renderCommercialGallery();

        const payload = { ...raw, imagenes: uploadedImages };
        return {
            vista: 'principal',
            fecha: payload.fecha,
            cotiz: payload.cotiz,
            cliente: payload.cliente || 'Cliente General',
            producto: payload.producto.nombre || 'Producto General',
            totalUsd: document.getElementById('kpi-usd').innerText,
            totalCop: document.getElementById('kpi-cop').innerText,
            spec: payload.spec,
            descripcion_producto: payload.producto.nombre || '',
            payload
        };
    }

    const raw = serializeSamplesQuote();
    const folder = raw.cotiz || 'muestras';
    const uploadedMainImages = await uploadImagesBatch(raw.imagenes, folder);
    quoteStore.listaImagenesMuestrasMain = uploadedMainImages;
    renderSamplesGallery();

    const muestrasConUrl = await Promise.all(
        raw.muestras.map(async (m) => ({
            ...m,
            img: m.img ? await uploadImageIfNeeded(m.img, `${folder}/items`) : ''
        }))
    );

    const payload = { ...raw, imagenes: uploadedMainImages, muestras: muestrasConUrl };
    return {
        vista: 'muestras',
        fecha: payload.fecha,
        cotiz: payload.cotiz,
        cliente: payload.cliente || 'Cliente General',
        producto: 'Muestras (' + payload.courier.empresa + ')',
        totalUsd: document.getElementById('m-kpi-usd').innerText,
        totalCop: document.getElementById('m-kpi-cop').innerText,
        spec: payload.spec,
        descripcion_producto: '',
        payload
    };
}

async function guardarCotizacion({ printAfter = false } = {}) {
    const saveBtn = document.getElementById('btn-save-cloud');
    const printBtn = document.getElementById('btn-print-save');
    saveBtn.disabled = true;
    printBtn.disabled = true;

    try {
        showToast('Guardando cotización e imágenes...', 'info', 2000);
        const datosCompletos = await prepareCurrentQuotePayload();
        const result = await saveQuote(datosCompletos);

        if (result.ok) {
            updateCloudBadge(true);
            showToast(`Cotización ${datosCompletos.cotiz} guardada en Supabase`, 'success');
        } else if (result.notConfigured) {
            updateCloudBadge(false);
            showToast('Guardado local. Falta configurar SUPABASE_ANON_KEY.', 'warning', 4500);
        } else {
            updateCloudBadge(false);
            console.error('Error al sincronizar con Supabase:', result.message);
            showToast('Guardado local (error nube: ' + result.message + ')', 'warning', 4500);
        }

        await cargarHistorialEnTabla();
        if (printAfter) {
            syncPrintMirrorTextareas();
            await waitForActiveViewImages();
            window.print();
        }
    } finally {
        saveBtn.disabled = false;
        printBtn.disabled = false;
    }
}

function loadQuoteIntoEditor(item, { duplicate = false } = {}) {
    const targetVista = item.vista === 'muestras' ? 'muestras' : 'principal';
    cambiarVista(targetVista);

    const fallbackPayload =
        targetVista === 'principal'
            ? {
                  cliente: item.cliente,
                  fecha: item.fecha,
                  cotiz: item.cotiz,
                  producto: { nombre: item.descripcion_producto || item.producto || '' },
                  spec: item.spec || ''
              }
            : {
                  cliente: item.cliente,
                  fecha: item.fecha,
                  cotiz: item.cotiz,
                  spec: item.spec || ''
              };

    const payload = item.payload && Object.keys(item.payload).length > 0 ? { ...item.payload } : fallbackPayload;

    if (duplicate) {
        payload.cotiz = getNextQuoteNumber(targetVista);
        payload.fecha = getTodayISO();
    }

    if (targetVista === 'principal') {
        hydrateCommercialQuote(payload);
    } else {
        hydrateSamplesQuote(payload);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(
        duplicate
            ? `Cotización duplicada como ${payload.cotiz}`
            : `Cotización ${payload.cotiz} cargada para edición`,
        'success'
    );
}

function limpiarHojaActual() {
    const nextCode = getNextQuoteNumber(quoteStore.vistaActual);
    if (quoteStore.vistaActual === 'principal') {
        if (limpiarComercial(nextCode)) {
            showToast(`Nueva cotización ${nextCode}`, 'info');
        }
    } else if (limpiarMuestras(nextCode)) {
        showToast(`Nueva muestra ${nextCode}`, 'info');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initLightbox();
    initCommercialView();
    initSamplesView();
    initHistoryView({
        onEditQuote: (item) => loadQuoteIntoEditor(item, { duplicate: false }),
        onDuplicateQuote: (item) => loadQuoteIntoEditor(item, { duplicate: true })
    });

    document.getElementById('btn-login').addEventListener('click', handleLogin);
    document.getElementById('password-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleLogin();
    });

    document.getElementById('tab-principal').addEventListener('click', () => cambiarVista('principal'));
    document.getElementById('tab-muestras').addEventListener('click', () => cambiarVista('muestras'));
    document.getElementById('btn-new-quote').addEventListener('click', limpiarHojaActual);
    document.getElementById('btn-save-cloud').addEventListener('click', () => {
        guardarCotizacion({ printAfter: false });
    });
    document.getElementById('btn-print-save').addEventListener('click', () => {
        guardarCotizacion({ printAfter: true });
    });

    window.addEventListener('beforeprint', syncPrintMirrorTextareas);

    if (sessionStorage.getItem(SESSION_AUTH_KEY) === '1') {
        unlockApp();
    } else {
        cargarHistorialEnTabla();
    }
});
