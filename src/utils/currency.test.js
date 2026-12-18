import { describe, it, expect } from 'vitest';
import { createPriceFormatter } from './currency';

const normalize = (text) => text.replace(/\s/g, ' ');

describe('createPriceFormatter', () => {
  it.each([undefined, '', '  ', 'pesos', 'AR'])('sin un código válido (%s) usa "$" y dos decimales', (code) => {
    expect(createPriceFormatter(code)(1234.5)).toBe('$1234.50');
  });

  it('con un código ISO muestra el código y el formato es-AR', () => {
    expect(normalize(createPriceFormatter(' ars ')(1234.5))).toBe('ARS 1.234,50');
  });

  it('trata montos ausentes como cero', () => {
    expect(createPriceFormatter()(undefined)).toBe('$0.00');
  });
});
