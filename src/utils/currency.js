// Formatea montos con la moneda del hotel (VITE_HOTEL_CURRENCY, código ISO 4217).
// Sin un código válido se mantiene el formato histórico: "$" y dos decimales.
export function createPriceFormatter(code) {
  const currency = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const formatter = /^[A-Z]{3}$/.test(currency)
    ? new Intl.NumberFormat('es-AR', { style: 'currency', currency, currencyDisplay: 'code' })
    : null;
  return (amount) => {
    const value = Number(amount) || 0;
    return formatter ? formatter.format(value) : `$${value.toFixed(2)}`;
  };
}

export const formatPrice = createPriceFormatter(import.meta.env.VITE_HOTEL_CURRENCY);
