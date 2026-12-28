export const CHECK_FIELDS_MESSAGE = 'Revisá los campos marcados.';

// `required` es { campo: mensaje }. Devuelve los de los campos vacíos, o null si están todos.
export function missingFields(formData, required) {
  const missing = Object.entries(required).filter(([name]) => String(formData[name] ?? '').trim() === '');
  return missing.length > 0 ? Object.fromEntries(missing) : null;
}
