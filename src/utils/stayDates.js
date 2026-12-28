export function validateStayDates({ startDate, endDate }) {
  if (!startDate) return { field: 'startDate', message: 'Elegí la fecha de entrada.' };
  if (!endDate) return { field: 'endDate', message: 'Elegí la fecha de salida.' };
  if (endDate <= startDate) return { field: 'endDate', message: 'La salida debe ser posterior a la entrada.' };
  return null;
}
