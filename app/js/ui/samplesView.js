import { escapeHtml, fmtCOP, fmtUSD, getTodayISO } from '../domain/formatters.js';
import { calculateSamplesQuote } from '../domain/samplesCalc.js';
import { quoteStore } from '../state/quoteStore.js';
import { abrirLightbox, createGalleryController } from './galleryModal.js';

let samplesGalleryController = null;

export function actualizarTituloImagenMuestras() {
    const cliente = document.getElementById('m-input-cliente').value.trim();
    const headerTitle = document.getElementById('m-img-header-title');

    if (cliente !== '') {
        headerTitle.innerText = `CLIENTE: ${cliente.toUpperCase()}`;
    } else {
        headerTitle.innerText = 'IMAGEN GENERAL DE MUESTRAS (MÁX. 10)';
    }
}

export function agregarImpuestoPorcentajeFila(nombreDef = '', baseDef = 0, pctDef = 0) {
    const container = document.getElementById('impuestos-dinamicos-muestras');
    const rowDiv = document.createElement('div');
    rowDiv.className = 'impuesto-dinamico-row';
    rowDiv.innerHTML = `
        <div class="field-group" style="margin:0;">
            <label>Concepto Impuesto / Cargo</label>
            <input type="text" class="imp-nombre" placeholder="Ej. IVA Courier, Arancel, Manejo..." value="${escapeHtml(nombreDef)}">
        </div>
        <div class="field-group" style="margin:0;">
            <label>Base Gravable (USD)</label>
            <input type="number" class="imp-base" value="${baseDef}" step="10">
        </div>
        <div class="field-group" style="margin:0;">
            <label>Porcentaje (%)</label>
            <div class="input-with-symbol">
                <input type="number" class="imp-porcentaje" value="${pctDef}" step="0.5">
                <span>%</span>
            </div>
        </div>
        <div class="field-group" style="margin:0;">
            <label>Valor Calculado (USD)</label>
            <div class="impuesto-subtotal-box imp-resultado-display">$0.00</div>
        </div>
        <div style="display:flex; align-items:flex-end; height:100%;">
            <button type="button" class="btn-delete-row">✕</button>
        </div>
    `;

    rowDiv.querySelectorAll('.imp-base, .imp-porcentaje').forEach((input) => {
        input.addEventListener('input', calcularMuestras);
    });
    rowDiv.querySelector('.btn-delete-row').addEventListener('click', () => {
        rowDiv.remove();
        calcularMuestras();
    });

    container.appendChild(rowDiv);
    calcularMuestras();
}

function bindThumbEvents(thumbBox, fileInput) {
    thumbBox.addEventListener('click', (e) => {
        if (e.target.closest('.btn-change-thumb')) {
            e.stopPropagation();
            fileInput.click();
            return;
        }
        const imgEl = thumbBox.querySelector('img');
        if (imgEl && imgEl.src) {
            abrirLightbox(imgEl.src);
        } else {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const base64 = e.target.result;
            thumbBox.classList.add('has-img');
            const placeholder = thumbBox.querySelector('.muestra-thumb-placeholder');
            if (placeholder) placeholder.remove();

            let imgEl = thumbBox.querySelector('img');
            if (!imgEl) {
                imgEl = document.createElement('img');
                thumbBox.insertBefore(imgEl, fileInput);
            }
            imgEl.src = base64;

            if (!thumbBox.querySelector('.btn-change-thumb')) {
                const changeBtn = document.createElement('button');
                changeBtn.type = 'button';
                changeBtn.className = 'btn-change-thumb';
                changeBtn.textContent = '📷';
                thumbBox.insertBefore(changeBtn, fileInput);
            }
        };
        reader.readAsDataURL(file);
    });
}

export function agregarMuestraFila(
    nombre = '',
    cant = 1,
    valorUnit = 0,
    largo = 0,
    ancho = 0,
    alto = 0,
    pesoReal = 0,
    imgSrc = ''
) {
    const container = document.getElementById('muestras-container');
    const rowDiv = document.createElement('div');
    rowDiv.className = 'muestra-item-card';
    rowDiv.innerHTML = `
        <button type="button" class="btn-delete-muestra-hover">✕</button>
        <div class="muestra-grid-inputs">
            <div class="muestra-thumb-box ${imgSrc ? 'has-img' : ''}">
                ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" alt="Muestra"><button type="button" class="btn-change-thumb">📷</button>` : '<span class="muestra-thumb-placeholder">📷</span>'}
                <input type="file" class="thumb-file-input" accept="image/*" style="display:none">
            </div>
            <div class="field-group" style="margin:0;"><label>Producto</label><input type="text" class="m-nombre" placeholder="Nombre" value="${escapeHtml(nombre)}"></div>
            <div class="field-group" style="margin:0;"><label>Cant.</label><input type="number" class="m-cant" value="${cant}" min="1"></div>
            <div class="field-group" style="margin:0;"><label>Unit. USD</label><input type="number" class="m-valor" value="${valorUnit}" step="1"></div>
            <div class="field-group" style="margin:0;"><label>L (cm)</label><input type="number" class="m-largo" value="${largo}"></div>
            <div class="field-group" style="margin:0;"><label>An (cm)</label><input type="number" class="m-ancho" value="${ancho}"></div>
            <div class="field-group" style="margin:0;"><label>Al (cm)</label><input type="number" class="m-alto" value="${alto}"></div>
            <div class="field-group" style="margin:0;"><label>Peso (Kg)</label><input type="number" class="m-peso" value="${pesoReal}" step="0.1"></div>
            <div class="field-group" style="margin:0;"><label>Subtotal</label><input type="text" class="m-subtotal" value="$0.00" readonly style="background:#0b1220; color:#34d399; font-weight:bold;"></div>
        </div>
        <div class="muestra-footer-info">
            <span class="m-vol-display">Volumen Total: 0 m³</span>
            <span class="m-peso-aplicado-display">Peso Cobrado: 0 Kg</span>
        </div>
    `;

    rowDiv.querySelector('.btn-delete-muestra-hover').addEventListener('click', () => {
        rowDiv.remove();
        calcularMuestras();
    });

    rowDiv.querySelectorAll('.m-cant, .m-valor, .m-largo, .m-ancho, .m-alto, .m-peso').forEach((input) => {
        input.addEventListener('input', calcularMuestras);
    });

    const thumbBox = rowDiv.querySelector('.muestra-thumb-box');
    const thumbInput = rowDiv.querySelector('.thumb-file-input');
    bindThumbEvents(thumbBox, thumbInput);

    container.appendChild(rowDiv);
    calcularMuestras();
}

function readMuestrasFromDOM() {
    return Array.from(document.querySelectorAll('.muestra-item-card')).map((fila) => {
        const imgEl = fila.querySelector('.muestra-thumb-box img');
        return {
            nombre: fila.querySelector('.m-nombre').value,
            cant: parseFloat(fila.querySelector('.m-cant').value) || 0,
            valorUnit: parseFloat(fila.querySelector('.m-valor').value) || 0,
            largo: parseFloat(fila.querySelector('.m-largo').value) || 0,
            ancho: parseFloat(fila.querySelector('.m-ancho').value) || 0,
            alto: parseFloat(fila.querySelector('.m-alto').value) || 0,
            pesoReal: parseFloat(fila.querySelector('.m-peso').value) || 0,
            img: imgEl ? imgEl.src : ''
        };
    });
}

function readImpuestosFromDOM() {
    return Array.from(document.querySelectorAll('#impuestos-dinamicos-muestras .impuesto-dinamico-row')).map(
        (filaImp) => ({
            nombre: filaImp.querySelector('.imp-nombre').value,
            base: parseFloat(filaImp.querySelector('.imp-base').value) || 0,
            pct: parseFloat(filaImp.querySelector('.imp-porcentaje').value) || 0
        })
    );
}

export function calcularMuestras() {
    const tarifaKg = parseFloat(document.getElementById('courier-tarifa-kg').value) || 0;
    const trm = parseFloat(document.getElementById('courier-trm').value) || 0;

    const muestraRows = Array.from(document.querySelectorAll('.muestra-item-card'));
    const muestras = readMuestrasFromDOM();

    const impRows = Array.from(document.querySelectorAll('#impuestos-dinamicos-muestras .impuesto-dinamico-row'));
    const impuestos = readImpuestosFromDOM();

    const res = calculateSamplesQuote({ tarifaKg, trm, muestras, impuestos });

    muestraRows.forEach((fila, i) => {
        const calc = res.muestrasCalculadas[i];
        fila.querySelector('.m-subtotal').value =
            '$' + calc.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 });
        fila.querySelector('.m-vol-display').innerText =
            `Volumen: ${calc.cbmTotal.toFixed(3)} m³ | Volumétrico: ${calc.pesoVolTotal.toFixed(2)} Kg`;
        fila.querySelector('.m-peso-aplicado-display').innerText =
            `Peso Cobrado: ${calc.pesoCobrado.toFixed(2)} Kg`;
    });

    impRows.forEach((filaImp, i) => {
        const calc = res.impuestosCalculados[i];
        filaImp.querySelector('.imp-resultado-display').innerText = fmtUSD(calc.resultado);
    });

    document.getElementById('m-res-fob').innerText = fmtUSD(res.totalFobMuestras);
    document.getElementById('m-res-fob-cop').innerText = fmtCOP(res.totalFobMuestras * trm);
    document.getElementById('m-res-peso').innerText = res.totalPesoCobrableMuestras.toFixed(2) + ' Kg';
    document.getElementById('m-res-flete').innerText = fmtUSD(res.fleteCourierTotal);
    document.getElementById('m-res-flete-cop').innerText = fmtCOP(res.fleteCourierTotal * trm);
    document.getElementById('m-res-impuestos').innerText = fmtUSD(res.totalImpuestosYCargosMuestras);
    document.getElementById('m-res-impuestos-cop').innerText = fmtCOP(res.totalImpuestosYCargosMuestras * trm);
    document.getElementById('m-res-honorarios').innerText = fmtUSD(res.honorariosEmpresaUsd);
    document.getElementById('m-res-honorarios-cop').innerText = fmtCOP(res.honorariosFinalCop);
    document.getElementById('m-res-total').innerText = fmtUSD(res.totalInversionUsd);
    document.getElementById('m-res-total-cop').innerText = fmtCOP(res.totalInversionCop);
    document.getElementById('m-kpi-usd').innerText = fmtUSD(res.totalInversionUsd);
    document.getElementById('m-kpi-cop').innerText = fmtCOP(res.totalInversionCop);
}

/**
 * Serializa todo el estado de la vista Muestras Courier.
 */
export function serializeSamplesQuote() {
    return {
        cliente: document.getElementById('m-input-cliente').value,
        fecha: document.getElementById('m-input-fecha').value,
        cotiz: document.getElementById('m-input-cotiz').value,
        courier: {
            empresa: document.getElementById('courier-empresa').value,
            tarifaKg: parseFloat(document.getElementById('courier-tarifa-kg').value) || 0,
            trm: parseFloat(document.getElementById('courier-trm').value) || 0
        },
        spec: document.getElementById('m-prod-spec').value,
        imagenes: [...quoteStore.listaImagenesMuestrasMain],
        muestras: readMuestrasFromDOM(),
        impuestos: readImpuestosFromDOM()
    };
}

/**
 * Carga un payload guardado en la vista de Muestras Courier y recalcula.
 */
export function hydrateSamplesQuote(payload) {
    if (!payload) return;

    document.getElementById('m-input-cliente').value = payload.cliente ?? '';
    document.getElementById('m-input-fecha').value = payload.fecha || getTodayISO();
    document.getElementById('m-input-cotiz').value = payload.cotiz ?? '';

    const courier = payload.courier || {};
    document.getElementById('courier-empresa').value = courier.empresa ?? 'DHL';
    document.getElementById('courier-tarifa-kg').value = courier.tarifaKg ?? 12.0;
    document.getElementById('courier-trm').value = courier.trm ?? 3100;

    document.getElementById('m-prod-spec').value = payload.spec ?? '';

    quoteStore.listaImagenesMuestrasMain = Array.isArray(payload.imagenes) ? [...payload.imagenes] : [];
    samplesGalleryController?.render();

    const muestrasContainer = document.getElementById('muestras-container');
    muestrasContainer.innerHTML = '';
    const muestras = Array.isArray(payload.muestras) && payload.muestras.length > 0
        ? payload.muestras
        : [{ nombre: '', cant: 1, valorUnit: 0, largo: 0, ancho: 0, alto: 0, pesoReal: 0, img: '' }];

    muestras.forEach((m) => {
        agregarMuestraFila(
            m.nombre ?? '',
            m.cant ?? 1,
            m.valorUnit ?? 0,
            m.largo ?? 0,
            m.ancho ?? 0,
            m.alto ?? 0,
            m.pesoReal ?? 0,
            m.img ?? ''
        );
    });

    const impContainer = document.getElementById('impuestos-dinamicos-muestras');
    impContainer.innerHTML = '';
    const impuestos = Array.isArray(payload.impuestos) && payload.impuestos.length > 0
        ? payload.impuestos
        : [{ nombre: 'Impuestos / Tributos Courier Aprox.', base: 0, pct: 19 }];

    impuestos.forEach((imp) => {
        agregarImpuestoPorcentajeFila(imp.nombre ?? '', imp.base ?? 0, imp.pct ?? 0);
    });

    actualizarTituloImagenMuestras();
    calcularMuestras();
}

export function renderSamplesGallery() {
    samplesGalleryController?.render();
}

export function limpiarMuestras(nextCotiz = '') {
    if (!confirm('¿Limpiar cotización de muestras?')) return false;
    document.getElementById('m-input-cliente').value = '';
    document.getElementById('m-input-fecha').value = getTodayISO();
    if (nextCotiz) document.getElementById('m-input-cotiz').value = nextCotiz;
    document.getElementById('m-prod-spec').value = '';
    quoteStore.listaImagenesMuestrasMain = [];
    samplesGalleryController?.render();
    document.getElementById('muestras-container').innerHTML = '';
    document.getElementById('impuestos-dinamicos-muestras').innerHTML = '';
    agregarMuestraFila('', 1, 0, 0, 0, 0, 0, '');
    agregarImpuestoPorcentajeFila('Impuestos / Tributos Courier Aprox.', 0, 19);
    calcularMuestras();
    actualizarTituloImagenMuestras();
    return true;
}

export function initSamplesView() {
    samplesGalleryController = createGalleryController({
        boxId: 'muestra-main-image-box',
        wrapperId: 'muestra-main-gallery-wrapper',
        fileInputId: 'muestra-main-file-input',
        getImages: () => quoteStore.listaImagenesMuestrasMain,
        setImages: (next) => {
            quoteStore.listaImagenesMuestrasMain = next;
        }
    });

    document.getElementById('m-input-cliente').addEventListener('input', actualizarTituloImagenMuestras);
    document.getElementById('courier-empresa').addEventListener('change', calcularMuestras);
    document.getElementById('courier-tarifa-kg').addEventListener('input', calcularMuestras);
    document.getElementById('courier-trm').addEventListener('input', calcularMuestras);

    document.getElementById('btn-add-muestra').addEventListener('click', () => {
        agregarMuestraFila();
    });
    document.getElementById('btn-add-impuesto').addEventListener('click', () => {
        agregarImpuestoPorcentajeFila();
    });

    agregarImpuestoPorcentajeFila('Impuestos / Tributos Courier Aprox.', 0, 19);
    agregarMuestraFila('Producto Muestra 1', 1, 500, 10, 10, 10, 1.5, '');
}
