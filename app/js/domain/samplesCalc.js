const HONORARIOS_MINIMO_COP = 500000;
const HONORARIOS_PORCENTAJE = 0.05;

/**
 * Calcula la cotización completa de muestras courier e impuestos dinámicos.
 * Función pura sin dependencias del DOM.
 */
export function calculateSamplesQuote({ tarifaKg, trm, muestras, impuestos }) {
    let totalFobMuestras = 0;
    let totalPesoCobrableMuestras = 0;

    const muestrasCalculadas = muestras.map((m) => {
        const cant = Number(m.cant) || 0;
        const valorUnit = Number(m.valorUnit) || 0;
        const largo = Number(m.largo) || 0;
        const ancho = Number(m.ancho) || 0;
        const alto = Number(m.alto) || 0;
        const pesoReal = Number(m.pesoReal) || 0;

        const subtotal = cant * valorUnit;
        totalFobMuestras += subtotal;

        const cbmTotal = ((largo * ancho * alto) / 1000000) * cant;
        const pesoVolTotal = ((largo * ancho * alto) / 5000) * cant;
        const pesoCobrado = Math.max(pesoReal * cant, pesoVolTotal);
        totalPesoCobrableMuestras += pesoCobrado;

        return {
            subtotal,
            cbmTotal,
            pesoVolTotal,
            pesoCobrado
        };
    });

    let totalImpuestosYCargosMuestras = 0;
    const impuestosCalculados = impuestos.map((imp) => {
        const base = Number(imp.base) || 0;
        const pct = Number(imp.pct) || 0;
        const resultado = base * (pct / 100);
        totalImpuestosYCargosMuestras += resultado;
        return { resultado };
    });

    const fleteCourierTotal = totalPesoCobrableMuestras * tarifaKg;
    const honorariosCalculadosCop = (totalFobMuestras * trm) * HONORARIOS_PORCENTAJE;
    const honorariosFinalCop = Math.max(honorariosCalculadosCop, HONORARIOS_MINIMO_COP);
    const honorariosEmpresaUsd = trm > 0 ? honorariosFinalCop / trm : 0;
    const totalInversionUsd =
        totalFobMuestras + fleteCourierTotal + totalImpuestosYCargosMuestras + honorariosEmpresaUsd;
    const totalInversionCop = totalInversionUsd * trm;

    return {
        muestrasCalculadas,
        impuestosCalculados,
        totalFobMuestras,
        totalPesoCobrableMuestras,
        fleteCourierTotal,
        totalImpuestosYCargosMuestras,
        honorariosFinalCop,
        honorariosEmpresaUsd,
        totalInversionUsd,
        totalInversionCop
    };
}

