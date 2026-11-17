import { escapeHtml } from '../domain/formatters.js';
import {
    clearLocalHistory,
    deleteQuote,
    exportHistoryCsv,
    loadHistory
} from '../services/quotesService.js';
import { showToast } from './notifications.js';

let cachedHistorial = [];
let currentSearchTerm = '';

function renderHistoryRows() {
    const tbody = document.getElementById('history-table-body');
    const term = currentSearchTerm.trim().toLowerCase();

    const indexed = cachedHistorial
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => {
            if (!term) return true;
            const haystack = `${item.cotiz || ''} ${item.cliente || ''} ${item.producto || ''} ${item.fecha || ''}`.toLowerCase();
            return haystack.includes(term);
        });

    if (indexed.length === 0) {
        const msg = term
            ? 'No se encontraron cotizaciones con ese filtro.'
            : 'No hay cotizaciones registradas aún.';
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#94a3b8;">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = indexed
        .map(({ item, idx }) => {
            const tipoBadge = item.vista === 'muestras' ? '✈️ Muestras' : '📦 Comercial';
            const cotizSafe = escapeHtml(item.cotiz || '');
            return `
                <tr class="history-row">
                    <td>${escapeHtml(item.fecha || '')}</td>
                    <td><b>${tipoBadge}</b></td>
                    <td><b>${cotizSafe}</b></td>
                    <td>${escapeHtml(item.cliente || '')}</td>
                    <td>${escapeHtml(item.producto || '')}</td>
                    <td>${escapeHtml(item.totalUsd || '')}</td>
                    <td>${escapeHtml(item.totalCop || '')}</td>
                    <td style="text-align:center;">
                        <div class="history-actions-cell">
                            <button type="button" class="btn-history-action btn-edit-item" data-index="${idx}" title="Cargar / Editar">✏️</button>
                            <button type="button" class="btn-history-action btn-duplicate-item" data-index="${idx}" title="Duplicar">📄</button>
                            <button type="button" class="btn-history-action btn-delete-history-item" data-index="${idx}" title="Eliminar">✕</button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join('');
}

export async function cargarHistorialEnTabla() {
    cachedHistorial = await loadHistory();
    renderHistoryRows();
}

export function initHistoryView({ onEditQuote, onDuplicateQuote }) {
    const tbody = document.getElementById('history-table-body');
    const searchInput = document.getElementById('history-search');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentSearchTerm = e.target.value;
            renderHistoryRows();
        });
    }

    tbody.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.btn-edit-item');
        if (editBtn) {
            const item = cachedHistorial[Number(editBtn.dataset.index)];
            if (item && onEditQuote) onEditQuote(item);
            return;
        }

        const dupBtn = e.target.closest('.btn-duplicate-item');
        if (dupBtn) {
            const item = cachedHistorial[Number(dupBtn.dataset.index)];
            if (item && onDuplicateQuote) onDuplicateQuote(item);
            return;
        }

        const delBtn = e.target.closest('.btn-delete-history-item');
        if (delBtn) {
            const item = cachedHistorial[Number(delBtn.dataset.index)];
            if (!item) return;
            if (!confirm(`¿Eliminar la cotización ${item.cotiz} de la nube y del historial?`)) return;
            await deleteQuote(item.cotiz, item.payload);
            await cargarHistorialEnTabla();
            showToast(`Cotización ${item.cotiz} eliminada`, 'info');
        }
    });

    document.getElementById('btn-export-excel').addEventListener('click', () => {
        const exported = exportHistoryCsv(cachedHistorial);
        if (!exported) {
            showToast('No hay datos en el historial para exportar.', 'warning');
        }
    });

    document.getElementById('btn-clear-history').addEventListener('click', () => {
        if (confirm('¿Limpiar la caché local? (Los registros en Supabase se conservan)')) {
            clearLocalHistory();
            cargarHistorialEnTabla();
            showToast('Caché local limpiada', 'info');
        }
    });
}
