// Testes das regras do Life adaptativo (funções puras). Rodar: deno test -A supabase/functions/ai-proxy/life.test.ts
import { deepStrictEqual as igual, ok } from 'node:assert'
import {
  blocoMemoria, blocoPadroes, diasFirme, escolherAbertura, estiloDaPessoa, extrairMarcasMemoria, memoriaPermitida,
  respostaCheckinPadrao, resumoCheckin, validarCheckin, type DadosAbertura,
} from './life.ts'

Deno.test('marcas de memória saem do texto e viram lembranças', () => {
  const r = extrairMarcasMemoria('Boa! Prova de 10 km é demais 🏃\n[[LEMBRAR: evento | Prova de 10 km do bairro | 2026-10-20]]')
  igual(r.texto, 'Boa! Prova de 10 km é demais 🏃')
  igual(r.lembrar, [{ categoria: 'evento', texto: 'Prova de 10 km do bairro', data: '2026-10-20' }])
  const e = extrairMarcasMemoria('Pronto, esqueci. [[ESQUECER: coentro]]')
  igual([e.texto, e.esquecer], ['Pronto, esqueci.', ['coentro']])
})

Deno.test('marca com categoria inválida é descartada, mas some do texto', () => {
  const r = extrairMarcasMemoria('Ok [[LEMBRAR: senha | 1234]] [[LEMBRAR quebrada]]')
  igual(r.texto, 'Ok')
  igual(r.lembrar.length, 0)
})

Deno.test('no máximo 2 lembranças por resposta', () => {
  const r = extrairMarcasMemoria('[[LEMBRAR: gosto | a1 x]] [[LEMBRAR: gosto | a2 x]] [[LEMBRAR: gosto | a3 x]]')
  igual(r.lembrar.length, 2)
})

Deno.test('memória sensível não é guardada', () => {
  const m = (texto: string) => memoriaPermitida({ categoria: 'contexto', texto, data: null })
  ok(m('Gosta de treinar de manhã cedo'))
  ok(m('Tem uma filha de 3 anos'))
  ok(!m('Toma fluoxetina todo dia'))
  ok(!m('Tem diagnóstico de depressão'))
  ok(!m('É evangélica e vai à igreja'))
  ok(!m('Mora na Rua das Flores'))
  ok(!m('O CPF é 12345678900'))
  ok(!m('Está grávida de 3 meses'))
  ok(!m('Takes medication for anxiety'))
})

Deno.test('bloco de memória: desligada avisa o modelo para não prometer', () => {
  ok(blocoMemoria([], false).includes('desligada por esta pessoa'))
  ok(blocoMemoria([], null).includes('ainda não decidiu') && blocoMemoria([], null).includes('NUNCA diga que vai lembrar'))
  const b = blocoMemoria([{ texto: 'Prova de 10 km do bairro', categoria: 'evento', data_referencia: '2026-10-20', fixada: false }], true)
  ok(b.includes('- Prova de 10 km do bairro (data: 2026-10-20)'))
  igual(blocoPadroes([]), '')
})

Deno.test('jeito de falar: curto, sem emoji, com humor', () => {
  igual(estiloDaPessoa([]), null)
  const curto = estiloDaPessoa(['oi', 'blz kkkk', 'treinei hj', 'tô cansado', 'kkkkk vdd', 'sim'])!
  ok(curto.includes('COMO_FALAR_COM_ELA') && curto.includes('curto') && curto.includes('sem emoji') && curto.includes('brincadeira'), curto)
  ok(curto.includes('Tende a'), curto) // 6 mensagens: tendência, não regra
  const emoji = estiloDaPessoa(['bom dia ☀️', 'treino feito 💪', 'amei 😍', 'comi salada 🥗', 'boa noite 🌙'])!
  ok(emoji.includes('1 emoji combina'), emoji)
})

Deno.test('jeito de falar: desde a 1ª mensagem, como palpite', () => {
  const um = estiloDaPessoa(['oi, vc pode me ajudar c a dieta? tô perdido'])!
  ok(um.includes('Primeiro palpite') && um.includes('parece preferir') && um.includes('informal'), um)
  ok(!um.includes('sem emoji'), um) // 1 mensagem não basta pra dizer que não usa emoji
  const formal = estiloDaPessoa(['Boa tarde. Gostaria de saber como organizar minhas refeições durante a semana, considerando que trabalho em horário comercial.'])!
  ok(formal.includes('formal') && !formal.includes('informal'), formal)
  const muitas = Array.from({ length: 12 }, (_, i) => `ok ${i}`)
  const regra = estiloDaPessoa(muitas)!
  ok(!regra.includes('Tende') && !regra.includes('palpite') && regra.includes('Curto'), regra)
  igual(estiloDaPessoa(['a semana foi corrida mas consegui treinar três vezes, o que pra mim já é uma vitória e tanto']), null)
})

Deno.test('jeito de falar: pedido explícito vale na hora e o último vence', () => {
  const direto = estiloDaPessoa(['oi', 'pode ser direto, não precisa explicar'])!
  ok(direto.includes('Pediu respostas diretas') && direto.includes('vale sempre'), direto)
  const depois = estiloDaPessoa(['pode ser direto', 'hmm', 'explica melhor isso'])!
  ok(depois.includes('Pediu explicação') && !depois.includes('Pediu respostas diretas'), depois)
  const semEmoji = estiloDaPessoa(['bom dia 😀', 'oi 😀', 'para de mandar emoji'])!
  ok(semEmoji.includes('Pediu sem emoji') && !semEmoji.includes('1 emoji'), semEmoji)
  ok(estiloDaPessoa(['Be more direct please'])!.includes('Pediu respostas diretas'))
  ok(estiloDaPessoa(['sé directo'])!.includes('Pediu respostas diretas'))
})

Deno.test('jeito de falar: "só quero conversar" vale só no momento', () => {
  ok(estiloDaPessoa(['não quero organizar nada, só quero conversar'])!.includes('quer ser ouvida'))
  const passou = estiloDaPessoa(['só quero desabafar', 'a', 'b', 'c'])
  ok(!passou || !passou.includes('quer ser ouvida'), passou ?? '')
})

Deno.test('check-in: vocabulário fixo, energia vem do servidor, etiquetas filtradas', () => {
  const c = validarCheckin({ palavra: 'Ansioso', etiquetas: ['trabalho', 'trabalho', 'hackear'], nota: '  prova amanhã  ', energia: 4 }, 8)!
  igual([c.palavra, c.energia, c.agradavel, c.momento, c.etiquetas, c.nota], ['ansioso', 3, 2, 'manha', ['trabalho'], 'prova amanhã'])
  igual(validarCheckin({ palavra: 'em paz' }, 21)!.momento, 'noite')
  igual(validarCheckin({ palavra: 'em paz' }, 21)!.palavra, 'em_paz')
  igual(validarCheckin({ palavra: 'qualquer' }, 8), null)
  igual(resumoCheckin(c), 'Check-in da manhã: ansioso · trabalho ou estudo')
  igual(resumoCheckin(c, 'en'), 'Morning check-in: anxious · work or study')
})

Deno.test('resposta pronta do check-in combina com o sentimento', () => {
  const pesado = validarCheckin({ palavra: 'esgotado' }, 9)!
  ok(respostaCheckinPadrao(pesado, 'pt-BR').includes('Tô por aqui'))
  const bom = validarCheckin({ palavra: 'animado' }, 9)!
  ok(respostaCheckinPadrao(bom, 'pt-BR').includes('energia'))
  ok(respostaCheckinPadrao(bom, 'en').includes('energy'))
})

const base: DadosAbertura = {
  hoje: '2026-10-16', idioma: 'pt-BR', nome: 'Matheus Silva', pausadoHoje: false, puxarConversa: true, jaFalouHoje: false,
  motivosRecentes: [], eventos: [], habitos: [], agradavelUltimosDias: [], ultimaAtividade: '2026-10-15',
}

Deno.test('abertura: respeita pausa, preferência e uma por dia', () => {
  const ev = { ...base, eventos: [{ texto: 'Prova de 10 km do bairro', data: '2026-10-16' }] }
  ok(escolherAbertura(ev))
  igual(escolherAbertura({ ...ev, pausadoHoje: true }), null)
  igual(escolherAbertura({ ...ev, puxarConversa: false }), null)
  igual(escolherAbertura({ ...ev, jaFalouHoje: true }), null)
})

Deno.test('abertura: evento hoje, amanhã e "como foi?" no dia seguinte', () => {
  igual(escolherAbertura({ ...base, eventos: [{ texto: 'Prova de 10 km do bairro', data: '2026-10-16' }] })!.texto,
    'Hoje é o dia: prova de 10 km do bairro! Tô torcendo por você 🍀')
  ok(escolherAbertura({ ...base, eventos: [{ texto: 'Viagem para a praia', data: '2026-10-17' }] })!.texto.startsWith('Amanhã é o dia: viagem'))
  const depois = escolherAbertura({ ...base, eventos: [{ texto: 'Prova de 10 km do bairro', data: '2026-10-15' }] })!
  igual(depois.texto, 'E aí, como foi ontem (prova de 10 km do bairro)? Quero saber!')
  igual(escolherAbertura({ ...base, eventos: [{ texto: 'Prova de 10 km do bairro', data: '2026-10-15' }], motivosRecentes: [{ motivo: depois.motivo, dia: '2026-10-16' }], jaFalouHoje: false }), null)
})

Deno.test('abertura: marco de hábito, dias pesados e volta depois de sumiço', () => {
  ok(escolherAbertura({ ...base, habitos: [{ nome: 'Sem doce', dias: 30 }] })!.texto.startsWith('30 dias firme em "Sem doce"'))
  igual(escolherAbertura({ ...base, habitos: [{ nome: 'Sem doce', dias: 31 }] }), null)
  const pesado = escolherAbertura({ ...base, agradavelUltimosDias: [{ data: '2026-10-15', agradavel: 1 }, { data: '2026-10-16', agradavel: 2 }] })!
  igual(pesado.motivo, 'pesado')
  igual(escolherAbertura({ ...base, agradavelUltimosDias: [{ data: '2026-10-15', agradavel: 1 }, { data: '2026-10-16', agradavel: 4 }] }), null)
  igual(escolherAbertura({ ...base, ultimaAtividade: '2026-10-10' })!.texto, 'Matheus, que bom te ver por aqui! No seu ritmo: bora começar leve hoje?')
  igual(escolherAbertura({ ...base, ultimaAtividade: '2026-10-10', motivosRecentes: [{ motivo: 'voltou', dia: '2026-10-12' }] }), null)
})

Deno.test('dias firmes: mesma regra do contexto do Life', () => {
  igual(diasFirme({ nome: 'Ler', categoria: 'leitura', streak_atual: 14, ultimo_checkin: '2026-10-15', criado_em: '2026-09-01T00:00:00Z', ultima_recaida: null }, '2026-10-16'), 14)
  igual(diasFirme({ nome: 'Ler', categoria: 'leitura', streak_atual: 14, ultimo_checkin: '2026-10-10', criado_em: '2026-09-01T00:00:00Z', ultima_recaida: null }, '2026-10-16'), 0)
  igual(diasFirme({ nome: 'Doce', categoria: 'doce', streak_atual: 0, ultimo_checkin: null, criado_em: '2026-09-01T00:00:00Z', ultima_recaida: '2026-09-16T10:00:00Z' }, '2026-10-16'), 30)
})

Deno.test('marca de memória cortada no fim não aparece no chat', () => {
  const r = extrairMarcasMemoria('Boa, bora nessa! [[LEMBRAR: rotina | Trabalha de madru')
  igual(r.texto, 'Boa, bora nessa!')
  igual(r.lembrar.length, 0)
})

Deno.test('linha Agora: data, dia da semana e hora no fuso da pessoa', async () => {
  const { linhaAgora } = await import('./life.ts')
  // domingo, 1/11/2026 18:30 UTC = 15:30 em São Paulo
  const l = linhaAgora('America/Sao_Paulo', new Date('2026-11-01T18:30:00Z'))
  ok(l.startsWith('Agora: domingo, 01/11/2026'), l)
  ok(l.includes('15:30'), l)
  ok(l.includes('(America/Sao_Paulo)'), l)
  // fuso inválido não derruba o chat
  ok(linhaAgora('Nada/Disso', new Date('2026-11-01T18:30:00Z')).includes('America/Sao_Paulo'))
})

Deno.test('últimas respostas: só as 3 últimas do Life, numa linha cada', async () => {
  const { blocoUltimasRespostas } = await import('./life.ts')
  igual(blocoUltimasRespostas([{ autor: 'usuario', texto: 'oi' }]), '')
  const b = blocoUltimasRespostas([
    { autor: 'life', texto: 'r1' }, { autor: 'usuario', texto: 'u' }, { autor: 'life', texto: 'r2\ncom quebra' },
    { autor: 'life', texto: 'r3' }, { autor: 'life', texto: 'r4' },
  ])
  ok(!b.includes('r1'))
  ok(b.includes('- r2 com quebra') && b.includes('- r4'))
})

Deno.test('evento de hoje/amanhã só se vem pela frente; estado nunca vira festa (22/11)', async () => {
  const { eventoValeAbertura } = await import('./life.ts')
  const hoje = '2026-11-22'
  igual(eventoValeAbertura('Passou o dia bolada com a correria do dia a dia', hoje, '2026-11-21T22:00:00Z', hoje), false)
  igual(eventoValeAbertura('Prova de cálculo', hoje, '2026-11-20T10:00:00Z', hoje), true)
  igual(eventoValeAbertura('Entrevista de emprego', '2026-11-23', '2026-11-22T10:00:00Z', hoje), true)
  igual(eventoValeAbertura('Reunião importante', hoje, '2026-11-22T08:00:00Z', hoje), false)
  igual(eventoValeAbertura('Dia puxado no serviço', '2026-11-21', '2026-11-21T20:00:00Z', hoje), true)
})
