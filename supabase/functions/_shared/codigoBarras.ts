// ATHOSlife — código de barras de verdade (EAN-8, UPC-A, EAN-13, GTIN-14).
// 27/11: "00000000" virou "Maola Milk" da USDA porque, tirando os zeros da
// frente, o código vazio batia com qualquer produto zerado. Código só de
// zeros, de tamanho estranho ou com o dígito verificador errado não vale.

export function codigoValido(limpo: string): boolean {
  if (![8, 12, 13, 14].includes(limpo.length) || !/^[0-9]+$/.test(limpo)) return false
  if (/^0+$/.test(limpo)) return false
  const digitos = limpo.split('').map(Number)
  const verificador = digitos.pop()!
  // Da direita pra esquerda, pesos 3, 1, 3, 1...
  const soma = digitos.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (soma % 10)) % 10 === verificador
}

/** Mesmo código em 14 dígitos (GTIN-14), pra comparar bases diferentes. */
export function gtin14(limpo: string): string {
  return limpo.padStart(14, '0')
}
