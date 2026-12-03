// Testes dos lembretes do Life no chat. Rodar: npx deno test -A --no-check --node-modules-dir=none supabase/functions/ai-proxy/lembretes.test.ts
import { deepStrictEqual as igual, ok } from 'node:assert'
import {
  ajustarAoSilencio, copoTipico, horaAprendida, horariosAgua, hhmm, intervaloAgua, lerDia, lerHora, lerPedidos, lerRepeticao,
  lerTipo, nomesTipos, prometeCartao, regraMenos, textoDoModeloServe, TXT_LEMBRETE,
} from './lembretes.ts'

const HOJE = '2026-12-03' // quinta

Deno.test('hora: lê HH:MM e 13h, recusa lixo', () => {
  igual(lerHora('12:30'), 750)
  igual(lerHora('13h'), 780)
  igual(lerHora('7:05'), 425)
  igual(lerHora('25:00'), null)
  igual(lerHora(''), null)
  igual(hhmm(750), '12:30')
})

Deno.test('silêncio: nada antes das 7h nem a partir das 22h', () => {
  igual(ajustarAoSilencio(5 * 60), 7 * 60)
  igual(ajustarAoSilencio(23 * 60), 21 * 60 + 45)
  igual(ajustarAoSilencio(12 * 60), 12 * 60)
})

Deno.test('horário aprendido: 5+ dias na faixa, mediana menos ~12 min', () => {
  // almoço registrado ~12:40 em 6 dias → 12:30 (arredondado de 5 em 5)
  igual(horaAprendida('almoco', [760, 755, 765, 760, 770, 750]), 750)
  // só 4 dias: não vale (usa o padrão)
  igual(horaAprendida('almoco', [760, 755, 765, 760]), null)
  // registros fora da faixa do almoço (jantar às 20h) não contam
  igual(horaAprendida('almoco', [760, 1200, 1210, 1205, 755]), null)
})

Deno.test('copo: o tamanho que ela mais registra; sem histórico 250 ml', () => {
  igual(copoTipico([]), 250)
  igual(copoTipico([500, 500, 300, 500]), 500)
  igual(copoTipico([50, 5000]), 250)
})

Deno.test('água: intervalo pela meta e pelo copo, entre 1 h e 3 h', () => {
  // 2 L, copo de 250, janela 13h–18h (300 min) → 8 copos → 37 min → mínimo 1 h
  igual(intervaloAgua({ metaMl: 2000, bebidoMl: 0, copoMl: 250, inicio: 780, fim: 1080 }), 60)
  // garrafa de 500, já bebeu 1 L de 2 L → 2 garrafas em 300 min → 150
  igual(intervaloAgua({ metaMl: 2000, bebidoMl: 1000, copoMl: 500, inicio: 780, fim: 1080 }), 150)
  // sem meta: 1h30
  igual(intervaloAgua({ metaMl: null, bebidoMl: 0, copoMl: 250, inicio: 780, fim: 1080 }), 90)
  // nunca mais de 1 por hora
  igual(horariosAgua(780, 1080, 30), [780, 840, 900, 960, 1020, 1080])
})

Deno.test('pedidos: tipos, dia, repetição e "daqui a 5 minutos"', () => {
  const p = lerPedidos([
    { tipo: 'almoço', hora: '' },
    { tipo: 'agua', hora: '13:00', ate: '18:00' },
    { tipo: 'jantar', dia: 'amanha', repeticao: 'todo dia', itens: ['omelete', 'salada'] },
    { tipo: 'almoco' }, // repetido no mesmo dia: sai
    { tipo: 'livre', titulo: 'Tomar o remédio', daqui_minutos: 5 },
    { tipo: 'banana' }, // tipo inválido: sai
  ], HOJE, 14 * 60)
  igual(p.map((x) => x.tipo), ['almoco', 'agua', 'jantar', 'livre'])
  igual(p[0]!.hora, null)
  igual(p[1]!.ate, 18 * 60)
  igual(p[2]!.dia, '2026-12-04')
  igual(p[2]!.repeticao, 'todo_dia')
  igual(p[2]!.itens, ['omelete', 'salada'])
  igual(p[3]!.hora, 14 * 60 + 5)
  igual(p[3]!.repeticao, 'uma_vez')
  igual(p[3]!.titulo, 'Tomar o remédio')
})

Deno.test('dia e repetição: padrão hoje / uma vez; passado e longe demais saem', () => {
  igual(lerDia('', HOJE), HOJE)
  igual(lerDia('tomorrow', HOJE), '2026-12-04')
  igual(lerDia('2026-12-02', HOJE), null)
  igual(lerDia('2026-12-30', HOJE), null)
  igual(lerRepeticao('dias úteis'), 'dias_uteis')
  igual(lerRepeticao(undefined), 'uma_vez')
  igual(lerTipo('café da manhã'), 'cafe')
  igual(lerTipo('water'), 'agua')
})

Deno.test('texto do modelo: fica se não promete nem diz que não consegue', () => {
  ok(textoDoModeloServe('Fechado, Nunes. Do almoço até a noite eu tô contigo.'))
  ok(!textoDoModeloServe('Pronto, criei os lembretes pra você.'))
  ok(!textoDoModeloServe('Não consigo criar um lembrete por aqui.'))
  ok(!textoDoModeloServe("I've set your reminders."))
  ok(!textoDoModeloServe('Já está agendado, fica tranquilo.'))
})

Deno.test('menos: água espaça até 4 h; refeição todo dia vira dias úteis; depois desliga', () => {
  igual(regraMenos({ tipo: 'agua', repeticao: 'uma_vez', intervalo_min: 90 }), { intervalo_min: 135 })
  igual(regraMenos({ tipo: 'agua', repeticao: 'todo_dia', intervalo_min: 240 }), { ligado: false })
  igual(regraMenos({ tipo: 'almoco', repeticao: 'todo_dia', intervalo_min: null }), { repeticao: 'dias_uteis' })
  igual(regraMenos({ tipo: 'almoco', repeticao: 'dias_uteis', intervalo_min: null }), { ligado: false })
})

Deno.test('textos em todos os idiomas', () => {
  for (const t of Object.values(TXT_LEMBRETE)) {
    ok(t.confira(3, 0).length > 10 && t.confira(1, 0.9).length > 10)
    ok(t.menosOferta('água').includes('água'))
  }
  igual(nomesTipos(['agua', 'almoco'], 'pt-BR'), 'água e almoço')
})

Deno.test('promessa de cartão sem cartão é pega', () => {
  ok(prometeCartao('Tá aqui embaixo, é só confirmar. Se quiser outro horário, toca nele.'))
  ok(!prometeCartao('Hoje estão marcados: remédio às 12h46 e jantar às 19h30.'))
  for (const t of Object.values(TXT_LEMBRETE)) ok(!prometeCartao(t.semCartao))
})
