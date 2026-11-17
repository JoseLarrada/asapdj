/**
 * Evalúa una expresión aritmética estilo Excel (ej: "=0.98*200") o un número simple.
 * Solo permite dígitos, operadores aritméticos básicos, paréntesis y puntos.
 */
export function evaluateExcelFormula(rawValue) {
    const val = (rawValue || '').trim();
    if (!val) {
        return { status: 'empty', value: 0, display: '$0.00' };
    }

    if (val.startsWith('=')) {
        try {
            const expr = val.substring(1).replace(/,/g, '.');
            if (/^[0-9+\-*/().\s]+$/.test(expr)) {
                const res = Function('"use strict"; return (' + expr + ')')();
                if (!isNaN(res) && isFinite(res)) {
                    return {
                        status: 'ok',
                        value: res,
                        display: '$' + res.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                        })
                    };
                }
            }
            return { status: 'incomplete', value: null, display: null };
        } catch {
            return { status: 'error', value: null, display: 'Error' };
        }
    }

    const num = parseFloat(val);
    if (!isNaN(num)) {
        return {
            status: 'ok',
            value: num,
            display: '$' + num.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            })
        };
    }

    return { status: 'invalid', value: null, display: null };
}

