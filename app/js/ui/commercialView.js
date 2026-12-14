import { calculateCommercialQuote } from '../domain/commercialCalc.js';
import { evaluateExcelFormula } from '../domain/formulaParser.js';
import { escapeHtml, fmtCOP, fmtUSD, getTodayISO } from '../domain/formatters.js';
import { quoteStore } from '../state/quoteStore.js';
import { createGalleryController } from './galleryModal.js';

let galleryController = null;

export function actualizarTituloImagen() {
    const cliente = document.getElementById('input-cliente').value.trim();
    const nombreProd = document.getElementById('prod-nombre').value.trim();
    const headerTitle = document.getElementById('img-header-title');

    let texto = 'IMAGEN DEL PRODUCTO (MÁX. 10)';
    if (cliente !== '' && nombreProd !== '') {
        texto = `${cliente.toUpperCase()} - ${nombreProd.toUpperCase()}`;
    } else if (cliente !== '') {
        texto = `CLIENTE: ${cliente.toUpperCase()}`;
    } else if (nombreProd !== '') {
        texto = nombreProd.toUpperCase();
    }
    headerTitle.innerText = texto;
}

export function agregarSubpartidaFila(subpartidaDefault = '', fobDefault = 0, arancelDefault = 0, ivaDefault = 0) {
    const container = document.getElementById('subpartidas-container');
    const rowDiv = document.createElement('div');
    rowDiv.className = 'subpartida-row';
    rowDiv.innerHTML = `
        <div class="field-group" style="margin:0;">
            <label>Subpartida</label>
            <input type="text" placeholder="Ej. 8413.70" value="${escapeHtml(subpartidaDefault)}" class="sub-code">
        </div>
        <div class="field-group" style="margin:0;">
            <label>FOB (USD)</label>
            <input type="number" class="sub-fob" value="${fobDefault}" step="100">
        </div>
        <div class="field-group" style="margin:0;">
            <label>Arancel (%)</label>
            <div class="input-with-symbol">
                <input type="number" class="sub-arancel" value="${arancelDefault}" step="0.5">
                <span>%</span>
            </div>
        </div>
        <div class="field-group" style="margin:0;">
            <label>IVA (%)</label>
            <div class="input-with-symbol">
                <input type="number" class="sub-iva" value="${ivaDefault}" step="0.5">
                <span>%</span>
            </div>
        </div>
        <div style="display:flex; align-items:flex-end; height:100%;">
            <button type="button" class="btn-delete-row">✕</button>
        </div>
    `;

    rowDiv.querySelectorAll('.sub-fob, .sub-arancel, .sub-iva').forEach((input) => {
        input.addEventListener('input', calcularTodo);
    });
    rowDiv.querySelector('.btn-delete-row').addEventListener('click', () => {
        rowDiv.remove();
        calcularTodo();
    });

    container.appendChild(rowDiv);
    calcularTodo();
}

export function agregarOtroGastoFila(nombreDefault = '', valorDefault = 0) {
    const container = document.getElementById('otros-gastos-container');
    const rowDiv = document.createElement('div');
    rowDiv.className = 'otro-gasto-row';
    rowDiv.innerHTML = `
        <div class="field-group" style="margin:0;">
            <label>Concepto (Visto Bueno / Certificación / Otro Gasto)</label>
            <input type="text" class="otro-gasto-nombre" placeholder="Ej. Visto Bueno INVIMA, Certificado de Origen, ICA..." value="${escapeHtml(nombreDefault)}">
        </div>
        <div class="field-group" style="margin:0;">
            <label>Valor (USD)</label>
            <input type="number" class="otro-gasto-valor" value="${valorDefault}" step="10">
        </div>
        <div style="display:flex; align-items:flex-end; height:100%;">
            <button type="button" class="btn-delete-row">✕</button>
        </div>
    `;

    rowDiv.querySelector('.otro-gasto-valor').addEventListener('input', calcularTodo);
    rowDiv.querySelector('.btn-delete-row').addEventListener('click', () => {
        rowDiv.remove();
        calcularTodo();
    });

    container.appendChild(rowDiv);
    calcularTodo();
}

function readSubpartidasFromDOM() {
    return Array.from(document.querySelectorAll('.subpartida-row')).map((fila) => ({
        code: fila.querySelector('.sub-code').value,
        fob: parseFloat(fila.querySelector('.sub-fob').value) || 0,
        arancel: parseFloat(fila.querySelector('.sub-arancel').value) || 0,
        iva: parseFloat(fila.querySelector('.sub-iva').value) || 0
    }));
}

function readOtrosGastosFromDOM() {
    return Array.from(document.querySelectorAll('#otros-gastos-container .otro-gasto-row')).map((fila) => ({
        nombre: fila.querySelector('.otro-gasto-nombre').value,
        valor: parseFloat(fila.querySelector('.otro-gasto-valor').value) || 0
    }));
}

export function calcularTodo() {
    const provConseguido = document.getElementById('val-proveedor').value;
    const cbm = parseFloat(document.getElementById('val-cbm').value) || 0;
    const contenedores = parseFloat(document.getElementById('val-contenedores').value) || 0;
    const fleteTotal = parseFloat(document.getElementById('val-flete').value) || 0;
    const seguroTotal = parseFloat(document.getElementById('val-seguro').value) || 0;
    const gastosPortuariosInput = parseFloat(document.getElementById('val-gastos-portuarios-input').value) || 0;
    const pComision = parseFloat(document.getElementById('val-comision').value) || 0;
    const tarifaCons = parseFloat(document.getElementById('val-tarifa-cons').value) || 0;
    const descPorc = parseFloat(document.getElementById('val-beneficio').value) || 0;
    const trm = parseFloat(document.getElementById('val-trm').value) || 0;

    const subpartidas = readSubpartidasFromDOM();
    const otrosGastos = readOtrosGastosFromDOM();

    const res = calculateCommercialQuote({
        provConseguido,
        cbm,
        contenedores,
        fleteTotal,
        seguroTotal,
        gastosPortuariosInput,
        pComision,
        tarifaCons,
        descPorc,
        trm,
        subpartidas,
        otrosGastos
    });

    document.getElementById('val-gastos').value = res.gastosOp;
    document.getElementById('label-honorarios-output').innerText = `Honorarios Empresa (${pComision}%)`;
    document.getElementById('val-fob').value = res.fobTotal;

    document.getElementById('res-cif').innerText = fmtUSD(res.cifTotal);
    document.getElementById('res-cif-cop').innerText = fmtCOP(res.cifTotal * trm);
    document.getElementById('res-impuestos').innerText = fmtUSD(res.totalImpuestos);
    document.getElementById('res-impuestos-cop').innerText = fmtCOP(res.totalImpuestos * trm);
    document.getElementById('res-gastos-op').innerText = fmtUSD(res.gastosOp);
    document.getElementById('res-gastos-op-cop').innerText = fmtCOP(res.gastosOp * trm);
    document.getElementById('res-gastos-portuarios').innerText = fmtUSD(gastosPortuariosInput);
    document.getElementById('res-gastos-portuarios-cop').innerText = fmtCOP(gastosPortuariosInput * trm);
    document.getElementById('res-otros-gastos').innerText = fmtUSD(res.totalOtrosGastos);
    document.getElementById('res-otros-gastos-cop').innerText = fmtCOP(res.totalOtrosGastos * trm);
    document.getElementById('res-honorarios').innerText = fmtUSD(res.honorarios);
    document.getElementById('res-honorarios-cop').innerText = fmtCOP(res.honorarios * trm);
    document.getElementById('res-consultoria').innerText = fmtUSD(tarifaCons);
    document.getElementById('res-consultoria-cop').innerText = fmtCOP(tarifaCons * trm);
    document.getElementById('res-desc-consultoria').innerText = '-' + fmtUSD(res.descConsultoria);
    document.getElementById('res-desc-consultoria-cop').innerText = '-' + fmtCOP(res.descConsultoria * trm);
    document.getElementById('res-subtotal-asesoria').innerText = fmtUSD(res.subtotalAsesoria);
    document.getElementById('res-subtotal-asesoria-cop').innerText = fmtCOP(res.subtotalAsesoria * trm);
    document.getElementById('res-op-cliente').innerText = fmtUSD(res.totalOperacionCliente);
    document.getElementById('res-op-cliente-cop').innerText = fmtCOP(res.totalOperacionCliente * trm);
    document.getElementById('kpi-usd').innerText = fmtUSD(res.totalUsd);
    document.getElementById('kpi-cop').innerText = fmtCOP(res.totalCop);
}

/**
 * Serializa todo el estado del formulario comercial para persistencia en JSON.
 */
export function serializeCommercialQuote() {
    return {
        cliente: document.getElementById('input-cliente').value,
        fecha: document.getElementById('input-fecha').value,
        cotiz: document.getElementById('input-cotiz').value,
        producto: {
            nombre: document.getElementById('prod-nombre').value,
            ref: document.getElementById('prod-ref').value,
            marca: document.getElementById('prod-marca').value,
            modelo: document.getElementById('prod-modelo').value,
            cant: parseFloat(document.getElementById('prod-cant').value) || 1
        },
        spec: document.getElementById('prod-spec').value,
        excelFormula: document.getElementById('excel-formula').value,
        imagenes: [...quoteStore.listaImagenes],
        calc: {
            proveedor: document.getElementById('val-proveedor').value,
            cbm: parseFloat(document.getElementById('val-cbm').value) || 0,
            contenedores: parseFloat(document.getElementById('val-contenedores').value) || 0,
            flete: parseFloat(document.getElementById('val-flete').value) || 0,
            gastosPortuarios: parseFloat(document.getElementById('val-gastos-portuarios-input').value) || 0,
            seguro: parseFloat(document.getElementById('val-seguro').value) || 0,
            comision: parseFloat(document.getElementById('val-comision').value) || 0,
            tarifaCons: parseFloat(document.getElementById('val-tarifa-cons').value) || 0,
            trm: parseFloat(document.getElementById('val-trm').value) || 0,
            beneficio: document.getElementById('val-beneficio').value
        },
        subpartidas: readSubpartidasFromDOM(),
        otrosGastos: readOtrosGastosFromDOM()
    };
}

/**
 * Carga un payload guardado en el formulario comercial y recalcula.
 */
export function hydrateCommercialQuote(payload) {
    if (!payload) return;

    document.getElementById('input-cliente').value = payload.cliente ?? '';
    document.getElementById('input-fecha').value = payload.fecha || getTodayISO();
    document.getElementById('input-cotiz').value = payload.cotiz ?? '';

    const prod = payload.producto || {};
    document.getElementById('prod-nombre').value = prod.nombre ?? '';
    document.getElementById('prod-ref').value = prod.ref ?? '';
    document.getElementById('prod-marca').value = prod.marca ?? '';
    document.getElementById('prod-modelo').value = prod.modelo ?? '';
    document.getElementById('prod-cant').value = prod.cant ?? 1;

    document.getElementById('prod-spec').value = payload.spec ?? '';
    document.getElementById('excel-formula').value = payload.excelFormula ?? '';
    evaluarFormulaExcel();

    quoteStore.listaImagenes = Array.isArray(payload.imagenes) ? [...payload.imagenes] : [];
    galleryController?.render();

    const calc = payload.calc || {};
    document.getElementById('val-proveedor').value = calc.proveedor ?? 'NO';
    document.getElementById('val-cbm').value = calc.cbm ?? 0;
    document.getElementById('val-contenedores').value = calc.contenedores ?? 0;
    document.getElementById('val-flete').value = calc.flete ?? 0;
    document.getElementById('val-gastos-portuarios-input').value = calc.gastosPortuarios ?? 0;
    document.getElementById('val-seguro').value = calc.seguro ?? 0;
    document.getElementById('val-comision').value = calc.comision ?? 0;
    document.getElementById('val-tarifa-cons').value = calc.tarifaCons ?? 0;
    document.getElementById('val-trm').value = calc.trm ?? 0;
    document.getElementById('val-beneficio').value = calc.beneficio ?? '100';

    const container = document.getElementById('subpartidas-container');
    container.innerHTML = '';
    const subpartidas = Array.isArray(payload.subpartidas) && payload.subpartidas.length > 0
        ? payload.subpartidas
        : [{ code: '', fob: 0, arancel: 0, iva: 0 }];

    subpartidas.forEach((row) => {
        agregarSubpartidaFila(row.code ?? '', row.fob ?? 0, row.arancel ?? 0, row.iva ?? 0);
    });

    const otrosContainer = document.getElementById('otros-gastos-container');
    otrosContainer.innerHTML = '';
    const otrosGastos = Array.isArray(payload.otrosGastos) && payload.otrosGastos.length > 0
        ? payload.otrosGastos
        : [{ nombre: '', valor: 0 }];

    otrosGastos.forEach((row) => {
        agregarOtroGastoFila(row.nombre ?? '', row.valor ?? 0);
    });

    actualizarTituloImagen();
    calcularTodo();
}

export function renderCommercialGallery() {
    galleryController?.render();
}

function evaluarFormulaExcel() {
    const val = document.getElementById('excel-formula').value;
    const display = document.getElementById('excel-result-display');
    const result = evaluateExcelFormula(val);

    if (result.value !== null) {
        quoteStore.ultimoCalculoExcel = result.value;
    }
    if (result.display !== null) {
        display.innerText = result.display;
    }
}

function aplicarResultadoAFob() {
    if (quoteStore.ultimoCalculoExcel > 0) {
        const primeraSubFob = document.querySelector('.sub-fob');
        if (primeraSubFob) {
            primeraSubFob.value = quoteStore.ultimoCalculoExcel;
            calcularTodo();
        }
    }
}

export function limpiarComercial(nextCotiz = '') {
    if (!confirm('¿Limpiar cotización comercial?')) return false;
    document.getElementById('input-cliente').value = '';
    document.getElementById('input-fecha').value = getTodayISO();
    if (nextCotiz) document.getElementById('input-cotiz').value = nextCotiz;
    document.getElementById('prod-nombre').value = '';
    document.getElementById('prod-ref').value = '';
    document.getElementById('prod-marca').value = '';
    document.getElementById('prod-modelo').value = '';
    document.getElementById('prod-cant').value = 1;
    document.getElementById('prod-spec').value = '';
    document.getElementById('excel-formula').value = '';
    evaluarFormulaExcel();

    quoteStore.listaImagenes = [];
    galleryController?.render();

    document.getElementById('val-proveedor').value = 'NO';
    document.getElementById('val-cbm').value = 0;
    document.getElementById('val-contenedores').value = 0;
    document.getElementById('val-flete').value = 0;
    document.getElementById('val-gastos-portuarios-input').value = 0;
    document.getElementById('val-seguro').value = 0;
    document.getElementById('val-comision').value = 0;
    document.getElementById('val-tarifa-cons').value = 0;
    document.getElementById('val-trm').value = 0;
    document.getElementById('val-beneficio').value = '100';

    document.getElementById('subpartidas-container').innerHTML = '';
    document.getElementById('otros-gastos-container').innerHTML = '';
    agregarSubpartidaFila('', 0, 0, 0);
    agregarOtroGastoFila('', 0);
    calcularTodo();
    actualizarTituloImagen();
    return true;
}

export function initCommercialView() {
    galleryController = createGalleryController({
        boxId: 'image-container-box',
        wrapperId: 'gallery-wrapper',
        fileInputId: 'file-input',
        getImages: () => quoteStore.listaImagenes,
        setImages: (next) => {
            quoteStore.listaImagenes = next;
        }
    });

    document.getElementById('input-cliente').addEventListener('input', actualizarTituloImagen);
    document.getElementById('prod-nombre').addEventListener('input', actualizarTituloImagen);

    document.getElementById('excel-formula').addEventListener('keyup', evaluarFormulaExcel);
    document.getElementById('btn-apply-fob').addEventListener('click', aplicarResultadoAFob);
    document.getElementById('btn-add-subpartida').addEventListener('click', () => {
        agregarSubpartidaFila();
    });
    document.getElementById('btn-add-otro-gasto').addEventListener('click', () => {
        agregarOtroGastoFila();
    });

    const inputIds = [
        'val-cbm',
        'val-contenedores',
        'val-flete',
        'val-gastos-portuarios-input',
        'val-seguro',
        'val-comision',
        'val-tarifa-cons',
        'val-trm'
    ];
    inputIds.forEach((id) => {
        document.getElementById(id).addEventListener('input', calcularTodo);
    });

    document.getElementById('val-proveedor').addEventListener('change', calcularTodo);
    document.getElementById('val-beneficio').addEventListener('change', calcularTodo);

    agregarSubpartidaFila('', 0, 0, 0);
    agregarOtroGastoFila('', 0);
}
