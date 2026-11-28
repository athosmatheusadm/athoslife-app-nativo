import { assert, assertEquals } from 'jsr:@std/assert@1'
import { codigoValido, gtin14 } from './codigoBarras.ts'

Deno.test('códigos reais valem', () => {
  for (const c of ['5449000000996', '7898923217208', '3017620422003', '7894900097542', '96385074', '036000291452']) {
    assert(codigoValido(c), c)
  }
})

Deno.test('zeros, tamanho estranho e dígito errado não valem', () => {
  for (const c of ['00000000', '0000000000000', '5449000000997', '123', '1234567890', '54490000009961']) {
    assert(!codigoValido(c), c)
  }
})

Deno.test('gtin14 completa com zeros', () => {
  assertEquals(gtin14('036000291452'), '00036000291452')
  assertEquals(gtin14('0036000291452'), '00036000291452')
})
