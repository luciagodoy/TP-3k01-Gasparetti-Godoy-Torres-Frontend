import { useEffect, useRef, useState } from 'react';

/**
 * Errores por campo de un formulario: `{ campo: mensaje }`, como los devuelve la API en `err.fields`.
 * `showErrors(errores)` reemplaza los que haya y enfoca el primer campo marcado (en el orden de la
 * pantalla); sin argumentos los borra. `formRef` va en el `<form>`.
 */
export default function useFieldErrors() {
  const formRef = useRef(null);
  const shouldFocus = useRef(false);
  const [errors, setErrors] = useState({});

  // El campo recién queda marcado después del render: por eso el foco va en un efecto. Corregir
  // un campo también cambia `errors`, y ahí el foco no se tiene que mover.
  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const showErrors = (next = {}) => {
    shouldFocus.current = true;
    setErrors(next);
  };

  const clearError = (name) => setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));

  return { formRef, errors, showErrors, clearError };
}
