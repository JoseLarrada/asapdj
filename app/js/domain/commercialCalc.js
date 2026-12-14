/**
 * Calcula la liquidación completa de una cotización comercial (importación).
 * Función pura sin dependencias del DOM.
 */
export function calculateCommercialQuote({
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
    otrosGastos = []
}) {
    let gastosOp = 0;
    if (contenedores >= 2) {
        gastosOp = contenedores * 2000;
    } else if (contenedores === 1 || cbm > 20) {
        gastosOp = 2100;
    } else if (cbm > 5) {
        gastosOp = cbm * 100;
    } else if (cbm > 0) {
        gastosOp = cbm * 120;
    }

    const fobTotal = subpartidas.reduce((acc, row) => acc + (Number(row.fob) || 0), 0);
    const cifTotal = fobTotal + fleteTotal + seguroTotal;

    let totalImpuestos = 0;
    if (fobTotal > 0) {
        for (const row of subpartidas) {
            const fobFila = Number(row.fob) || 0;
            const arancelPct = Number(row.arancel) || 0;
            const ivaPct = Number(row.iva) || 0;

            const propor = fobFila / fobTotal;
            const cifFila = fobFila + (fleteTotal * propor) + (seguroTotal * propor);
            const arancelFila = cifFila * (arancelPct / 100);
            const ivaFila = (cifFila + arancelFila) * (ivaPct / 100);
            totalImpuestos += arancelFila + ivaFila;
        }
    }

    const totalOtrosGastos = otrosGastos.reduce((acc, row) => acc + (Number(row.valor) || 0), 0);
    const totalOperacionCliente = totalImpuestos + gastosOp + gastosPortuariosInput + totalOtrosGastos;

    const honorarios = provConseguido === 'SI' ? fobTotal * (pComision / 100) : 0;
    const descConsultoria = tarifaCons * (descPorc / 100);
    const subtotalAsesoria = tarifaCons - descConsultoria;
    const totalUsd =
        cifTotal +
        totalImpuestos +
        gastosOp +
        gastosPortuariosInput +
        totalOtrosGastos +
        honorarios +
        subtotalAsesoria;
    const totalCop = totalUsd * trm;

    return {
        gastosOp,
        fobTotal,
        cifTotal,
        totalImpuestos,
        totalOtrosGastos,
        totalOperacionCliente,
        honorarios,
        descConsultoria,
        subtotalAsesoria,
        totalUsd,
        totalCop
    };
}
