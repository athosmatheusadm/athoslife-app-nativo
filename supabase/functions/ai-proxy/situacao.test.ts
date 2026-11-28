import { assertEquals } from 'jsr:@std/assert@1'
import { type HabitoLeitura, lerMomento, roxoDoHabito } from './situacao.ts'

const choc: HabitoLeitura = { nome: 'chocolate', evitar: true, intensidade: 'forte', diasFirme: 20, melhorSequencia: 20, cedeuHoje: false, roxo: 0, gatilhos: ['cansaço'] }
const refri: HabitoLeitura = { ...choc, nome: 'refrigerante', intensidade: 'medio', diasFirme: 6, melhorSequencia: 6 }
const ler = (mensagem: string, habitos: HabitoLeitura[] = [], extra = {}) =>
  lerMomento({ mensagem, habitos, sensivel: false, checkinPesado: false, ...extra })

Deno.test('tropeço só com hábito ligado; sem hábito é escapada', () => {
  assertEquals(ler('comi chocolate agora 😔', [choc]).situacao, 'tropeco_habito')
  assertEquals(ler('comi chocolate agora 😔', [choc]).detalhe, 'chocolate, 20 dias firme, intensidade forte')
  assertEquals(ler('furei a dieta, comi um chocolate inteiro').situacao, 'escapada_dieta')
  assertEquals(ler('comi uma pizza inteira ontem kkkk').situacao, 'escapada_dieta')
  assertEquals(ler('tomei refri de novo', [refri]).situacao, 'tropeco_habito')
})

Deno.test('vontade não é tropeço', () => {
  assertEquals(ler('tô morrendo de vontade de chocolate', [choc]).situacao, 'vontade_habito')
})

Deno.test('desabafo, conquista, pedido, registro, papo', () => {
  assertEquals(ler('briguei em casa e perdi a fome').situacao, 'desabafo')
  assertEquals(ler('passei o dia bolada com a correria').situacao, 'desabafo')
  assertEquals(ler('meu avô morreu ontem').situacao, 'desabafo')
  assertEquals(ler('treinei 5 dias seguidos!!').situacao, 'conquista')
  assertEquals(ler('o que eu janto hoje?').situacao, 'pedido_ajuda')
  assertEquals(ler('me dá uma ideia de lanche').situacao, 'pedido_ajuda')
  assertEquals(ler('almocei arroz, feijão e frango grelhado').situacao, 'registro')
  assertEquals(ler('oi, tudo bem?').situacao, 'papo_leve')
  assertEquals(ler('Bom dia Life!').situacao, 'papo_leve')
  assertEquals(ler('até amanhã', [choc]).situacao, 'conversa')
})

Deno.test('termômetro alto: acolhimento mesmo em outro assunto', () => {
  const cedeu = { ...choc, cedeuHoje: true, diasFirme: 0, roxo: 30 }
  const l = ler('tô pensando no que jantar', [cedeu])
  assertEquals(l.situacao, 'tropeco_habito')
  assertEquals(l.acolher, true)
  assertEquals(ler('o que eu janto hoje?', [cedeu]).acolher, true)
  assertEquals(ler('o que eu janto hoje?', [choc]).acolher, false)
})

Deno.test('check-in pesado vira desabafo; sinal sensível também', () => {
  assertEquals(ler('pois é', [], { checkinPesado: true }).situacao, 'desabafo')
  assertEquals(ler('sei lá', [], { sensivel: true }).situacao, 'desabafo')
})

Deno.test('roxo igual à tela de Hábitos', () => {
  assertEquals(roxoDoHabito(20, true, 1), 0)
  assertEquals(roxoDoHabito(0, true, 1), 30)
  assertEquals(roxoDoHabito(0, true, 4), 100)
  assertEquals(roxoDoHabito(7, true, 2), 28)
  assertEquals(roxoDoHabito(0, false, 0), 0)
})

Deno.test('pensando alto vira pedido de ajuda; desabafo gruda', () => {
  assertEquals(ler('Life , eu não tenho tomado café , e meu almoço tá sendo pouquinho , aí chega de noite eu tô com uma fome do caramba').situacao, 'pedido_ajuda')
  assertEquals(ler('foi com a minha mãe, ela vive me cobrando', [], { anterior: 'briguei em casa e perdi a fome' }).situacao, 'desabafo')
  assertEquals(ler('foi com a minha mãe, ela vive me cobrando').situacao, 'conversa')
})
