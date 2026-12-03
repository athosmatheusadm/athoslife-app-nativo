// Lembretes criados pelo Life no chat (03/12/2026, conta knt).
//
// "Hoje tô na correria, me lembra das refeições e da água": o Life chama
// criar_lembrete, o servidor monta a proposta (horários aprendidos, água pela
// meta e pelo copo) e o app mostra o cartão. Nada é gravado antes do
// "Confirmar tudo": quem grava em life_lembretes e agenda os avisos é o app.
// Aqui ficam as partes puras (testáveis); a execução está no index.ts.

import type { Idioma } from './life.ts'

export type TipoLembrete = 'agua' | 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'treino' | 'livre'
export type TipoRefeicao = 'cafe' | 'almoco' | 'lanche' | 'jantar'
export type Repeticao = 'uma_vez' | 'todo_dia' | 'dias_uteis'
export const TIPOS_REFEICAO: readonly TipoRefeicao[] = ['cafe', 'almoco', 'lanche', 'jantar']
const TIPOS: readonly TipoLembrete[] = ['agua', 'cafe', 'almoco', 'lanche', 'jantar', 'treino', 'livre']

/** Silêncio do Life: nada antes das 7h nem a partir das 22h. */
export const SILENCIO_FIM = 7 * 60
export const SILENCIO_INICIO = 22 * 60
/** Teto de avisos do Life por dia (lembretes do chat + push), somando tudo. */
export const MAX_AVISOS_DIA = 6
/** Lembretes num cartão só. */
export const MAX_POR_CARTAO = 8
/** Pelo menos tantos registros (dias) da refeição em 14 dias pra valer o horário dela. */
export const MIN_REGISTROS_HORARIO = 5

/**
 * Sem histórico: as mesmas faixas do scanner (refeicaoPeloHorario: café até
 * 10h, almoço até 15h, lanche até 18h, jantar depois), um horário típico de cada.
 */
export const HORA_PADRAO: Record<TipoRefeicao | 'treino', number> = {
  cafe: 8 * 60, almoco: 12 * 60, lanche: 15 * 60 + 30, jantar: 19 * 60 + 30, treino: 18 * 60,
}
const FAIXA: Record<TipoRefeicao, [number, number]> = {
  cafe: [5 * 60, 10 * 60], almoco: [10 * 60, 15 * 60], lanche: [15 * 60, 18 * 60], jantar: [18 * 60, 24 * 60],
}

const sem = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

export function somarDias(dia: string, n: number): string {
  return new Date(Date.parse(dia + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
}

/** "HH:MM" → minutos; inválido → null. */
export function lerHora(v: unknown): number | null {
  const m = /^(\d{1,2})[:h](\d{2})?$/.exec(String(v ?? '').trim())
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2] ?? 0)
  return h > 23 || min > 59 ? null : h * 60 + min
}

export function hhmm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Dentro do horário em que o Life pode chamar (7h–21h59). */
export function foraDoSilencio(min: number): boolean {
  return min >= SILENCIO_FIM && min < SILENCIO_INICIO
}

/** Empurra pra dentro do horário permitido (7h–21h45). */
export function ajustarAoSilencio(min: number): number {
  return Math.min(Math.max(min, SILENCIO_FIM), SILENCIO_INICIO - 15)
}

const arred = (min: number, passo: number) => Math.round(min / passo) * passo

/**
 * Horário da refeição pelo histórico: minuto em que ela costuma registrar
 * (um por dia, dentro da faixa da refeição), 10 a 15 min antes. Menos de 5
 * dias com registro: null (vale o padrão).
 */
export function horaAprendida(tipo: TipoRefeicao, minutosPorDia: readonly number[]): number | null {
  const tipica = horaTipica(tipo, minutosPorDia)
  return tipica === null ? null : ajustarAoSilencio(arred(tipica - 12, 5))
}

/** Minuto típico (mediana) em que ela registra a refeição; menos de 5 dias na faixa: null. */
export function horaTipica(tipo: TipoRefeicao, minutosPorDia: readonly number[]): number | null {
  const [de, ate] = FAIXA[tipo]
  const ok = minutosPorDia.filter((m) => m >= de && m < ate).sort((a, b) => a - b)
  if (ok.length < MIN_REGISTROS_HORARIO) return null
  const meio = Math.floor(ok.length / 2)
  return ok.length % 2 ? ok[meio]! : (ok[meio - 1]! + ok[meio]!) / 2
}

/**
 * Quantos avisos um lembrete dá neste dia (água: um por horário da janela).
 * `l` no formato da tabela (hora/ate "HH:MM[:SS]").
 */
export function avisosNoDia(l: { tipo: string; hora: string; ate: string | null; intervalo_min: number | null; repeticao: string; dia: string | null; ligado?: boolean }, dia: string): number {
  if (l.ligado === false) return 0
  if (l.repeticao === 'uma_vez' && l.dia !== dia) return 0
  if (l.repeticao === 'dias_uteis') { const d = new Date(dia + 'T12:00:00Z').getUTCDay(); if (d === 0 || d === 6) return 0 }
  if (l.tipo !== 'agua') return 1
  const ini = lerHora(l.hora.slice(0, 5)), fim = lerHora((l.ate ?? '').slice(0, 5))
  return ini === null || fim === null ? 1 : horariosAgua(ini, fim, l.intervalo_min ?? 90).length
}

/** Copo/garrafa de sempre: o tamanho que ela mais registra (100–1000 ml); sem histórico, 250 ml. */
export function copoTipico(registrosMl: readonly number[]): number {
  const conta = new Map<number, number>()
  for (const ml of registrosMl) if (ml >= 100 && ml <= 1000) conta.set(ml, (conta.get(ml) ?? 0) + 1)
  let melhor = 250, vezes = 0
  for (const [ml, n] of conta) if (n > vezes || (n === vezes && ml < melhor)) { melhor = ml; vezes = n }
  return melhor
}

/**
 * Intervalo da água: o que falta da meta, em copos dela, espalhado na
 * janela. Nunca mais de 1 aviso por hora nem menos de 1 a cada 3 h; sem
 * meta, 1h30.
 */
export function intervaloAgua(p: { metaMl: number | null; bebidoMl: number; copoMl: number; inicio: number; fim: number }): number {
  const janela = p.fim - p.inicio
  if (!p.metaMl || p.metaMl <= 0 || janela <= 0) return 90
  const falta = Math.max(p.metaMl - p.bebidoMl, p.copoMl)
  const copos = Math.max(1, Math.ceil(falta / Math.max(p.copoMl, 100)))
  return Math.min(Math.max(arred(janela / copos, 15), 60), 180)
}

/** Horários dos avisos de água na janela [inicio, fim]. */
export function horariosAgua(inicio: number, fim: number, intervalo: number): number[] {
  const out: number[] = []
  for (let t = inicio; t <= fim && out.length < 16; t += Math.max(intervalo, 60)) out.push(t)
  return out
}

export function lerTipo(v: unknown): TipoLembrete | null {
  const t = sem(String(v ?? ''))
  const sin: Record<string, TipoLembrete> = {
    agua: 'agua', water: 'agua', hidratacao: 'agua', eau: 'agua',
    cafe: 'cafe', 'cafe da manha': 'cafe', breakfast: 'cafe', desayuno: 'cafe', 'petit dejeuner': 'cafe', 'petit-dejeuner': 'cafe',
    almoco: 'almoco', lunch: 'almoco', almuerzo: 'almoco', dejeuner: 'almoco',
    lanche: 'lanche', 'lanche da tarde': 'lanche', snack: 'lanche', merienda: 'lanche', gouter: 'lanche',
    jantar: 'jantar', janta: 'jantar', dinner: 'jantar', cena: 'jantar', diner: 'jantar',
    treino: 'treino', workout: 'treino', entrenamiento: 'treino', entrainement: 'treino', academia: 'treino',
    livre: 'livre', outro: 'livre', other: 'livre',
  }
  return sin[t] ?? (TIPOS.includes(t as TipoLembrete) ? t as TipoLembrete : null)
}

export function lerRepeticao(v: unknown): Repeticao {
  const t = sem(String(v ?? '')).replace(/[\s-]+/g, '_')
  if (['todo_dia', 'todos_os_dias', 'diario', 'every_day', 'daily', 'todos_los_dias', 'tous_les_jours'].includes(t)) return 'todo_dia'
  if (['dias_uteis', 'dia_util', 'weekdays', 'dias_laborables', 'semana', 'jours_ouvres'].includes(t)) return 'dias_uteis'
  return 'uma_vez'
}

/** 'hoje' / 'amanha' / AAAA-MM-DD → data entre hoje e +14; vazio = hoje. */
export function lerDia(v: unknown, hoje: string): string | null {
  const t = sem(String(v ?? ''))
  if (!t || ['hoje', 'today', 'hoy', "aujourd'hui", 'aujourd hui', 'aaj'].includes(t)) return hoje
  if (['amanha', 'tomorrow', 'manana', 'demain', 'kal'].includes(t)) return somarDias(hoje, 1)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t))) return null
  const dist = Math.round((Date.parse(t + 'T12:00:00Z') - Date.parse(hoje + 'T12:00:00Z')) / 86_400_000)
  return dist >= 0 && dist <= 14 ? t : null
}

/** Texto curto, sem quebra nem marcação. */
export function limparTexto(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[<>[\]{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
}

/** O pedido de um lembrete como o modelo mandou, já conferido. */
export interface PedidoLembrete {
  tipo: TipoLembrete
  dia: string
  repeticao: Repeticao
  /** Minuto do dia pedido (ou null = o servidor escolhe). */
  hora: number | null
  /** Água: fim da janela pedido. */
  ate: number | null
  titulo: string
  itens: string[]
}

/**
 * Lê a lista do modelo. "Daqui a 5 minutos" vira hora de hoje. Repetido
 * (mesmo tipo e dia, fora "livre") fica só o primeiro.
 */
export function lerPedidos(arg: unknown, hoje: string, agoraMin: number): PedidoLembrete[] {
  const lista = Array.isArray(arg) ? arg : []
  const vistos = new Set<string>()
  const out: PedidoLembrete[] = []
  for (const x of lista.slice(0, MAX_POR_CARTAO * 2)) {
    const o = (x ?? {}) as Record<string, unknown>
    const tipo = lerTipo(o.tipo)
    if (!tipo) continue
    const daqui = Number(o.daqui_minutos)
    const relativo = Number.isFinite(daqui) && daqui >= 1 && daqui <= 720
    const dia = relativo ? hoje : lerDia(o.dia, hoje)
    if (!dia) continue
    const hora = relativo ? agoraMin + Math.round(daqui) : lerHora(o.hora)
    if (relativo && hora! >= 1440) continue
    const chave = `${tipo}:${dia}`
    if (tipo !== 'livre' && vistos.has(chave)) continue
    vistos.add(chave)
    const itens = Array.isArray(o.itens) ? o.itens.map((i) => limparTexto(i, 40)).filter(Boolean).slice(0, 6) : []
    out.push({
      tipo, dia, hora, repeticao: relativo ? 'uma_vez' : lerRepeticao(o.repeticao),
      ate: lerHora(o.ate), titulo: limparTexto(o.titulo, 40), itens,
    })
    if (out.length >= MAX_POR_CARTAO) break
  }
  return out
}

const NOME_TIPO: Record<Idioma, Record<TipoLembrete, string>> = {
  'pt-BR': { agua: 'Água', cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche da tarde', jantar: 'Jantar', treino: 'Treino', livre: 'Lembrete' },
  en: { agua: 'Water', cafe: 'Breakfast', almoco: 'Lunch', lanche: 'Afternoon snack', jantar: 'Dinner', treino: 'Workout', livre: 'Reminder' },
  es: { agua: 'Agua', cafe: 'Desayuno', almoco: 'Almuerzo', lanche: 'Merienda', jantar: 'Cena', treino: 'Entrenamiento', livre: 'Recordatorio' },
  fr: { agua: 'Eau', cafe: 'Petit-déjeuner', almoco: 'Déjeuner', lanche: 'Goûter', jantar: 'Dîner', treino: 'Entraînement', livre: 'Rappel' },
  hi: { agua: 'पानी', cafe: 'नाश्ता', almoco: 'दोपहर का खाना', lanche: 'शाम का स्नैक', jantar: 'रात का खाना', treino: 'वर्कआउट', livre: 'रिमाइंडर' },
}
export function nomeTipo(tipo: TipoLembrete, idioma: Idioma): string {
  return NOME_TIPO[idioma][tipo]
}

/** O que o app mostra no cartão (horários em "HH:MM"). */
export interface LembreteProposto {
  chave: string
  tipo: TipoLembrete
  titulo: string
  /** Refeição: o que ela vai comer ("Frango + arroz"). Água/treino: vazio. */
  detalhe: string
  dia: string
  hora: string
  ate: string | null
  intervaloMin: number | null
  repeticao: Repeticao
  acompanhar: boolean
  /** Refeição: dá pra ligar à refeição programada (já tem comida lá ou vai ter). */
  podeAcompanhar: boolean
  /** Hora veio do histórico dela (o app mostra "no seu horário"). */
  aprendido: boolean
}

/** Respostas do servidor (o texto do modelo vale quando não promete o que não fez). */
export const TXT_LEMBRETE: Record<Idioma, {
  confira: (n: number, x?: number) => string
  nada: string
  passou: string
  menosOferta: (tipos: string) => string
  menosOk: (tipos: string) => string
  desligouOk: (tipos: string) => string
  menosNada: string
  perguntaMenos: (tipos: string) => string
  perguntaDesligar: (tipos: string) => string
  pode: string
  podeDesligar: string
  deixa: string
  /** Linha do contexto do chat: o que já está combinado. */
  ativos: string
  nenhum: string
  semCartao: string
  /** Linha do contexto: tipos que ela vem ignorando. */
  ignorados: (tipos: string) => string
}> = {
  'pt-BR': {
    confira: (n, x = Math.random()) => escolher(n > 1
      ? ['Montei os lembretes aqui embaixo. Toca em qualquer um pra ajustar o horário e confirma.', 'Separei os horários aqui embaixo. Se quiser mudar algum, é só tocar nele.', 'Olha os lembretes aqui embaixo e me dá o ok.']
      : ['Deixei o lembrete aqui embaixo. Toca nele se quiser ajustar o horário.', 'Tá aqui embaixo, é só confirmar. Se quiser outro horário, toca nele.'], x),
    nada: 'Me diz do que quer que eu te lembre e a hora, que eu monto aqui.',
    passou: 'Esse horário de hoje já passou. Me fala outro, ou quer pra amanhã?',
    menosOferta: (t) => `Percebi que os lembretes de ${t} estão passando batido. Quer que eu te chame menos?`,
    menosOk: (t) => `Combinado, vou te chamar menos pra ${t}.`,
    desligouOk: (t) => `Fechado, desliguei os lembretes de ${t}. Se quiser de volta, é só me pedir ou ligar em Notificações.`,
    menosNada: 'Não achei lembrete meu ligado pra isso.',
    perguntaMenos: (t) => `Chamo menos pra ${t}, então?`,
    perguntaDesligar: (t) => `Desligo os lembretes de ${t}?`,
    podeDesligar: 'Pode desligar',
    pode: 'Pode diminuir',
    deixa: 'Deixa como está',
    ativos: 'LEMBRETES DO LIFE JÁ COMBINADOS COM ELA (ativos; não proponha de novo, só se ela pedir pra mudar)',
    nenhum: 'nenhum ainda',
    semCartao: 'Não abri nenhum cartão agora. Se quiser um lembrete, me diz o quê e o horário que eu monto.',
    ignorados: (t) => `LEMBRETES QUE ELA VEM IGNORANDO: os de ${t} passaram batido 3 dias seguidos. Ofereça UMA vez, numa frase e sem cobrar, chamar menos; se ela aceitar, use ajustar_lembretes com acao menos.`,
  },
  en: {
    confira: (n, x = Math.random()) => escolher(n > 1
      ? ['I set up the reminders below. Tap any of them to change the time, then confirm.', 'Here are the times below. Want to change one? Just tap it.', 'Check the reminders below and give me the ok.']
      : ['The reminder is below. Tap it if you want another time.', "It's below, just confirm. Tap it for another time."], x),
    nada: "Tell me what you want me to remind you of and when, and I'll set it up here.",
    passou: 'That time has already passed today. Give me another one, or tomorrow?',
    menosOferta: (t) => `I noticed the ${t} reminders keep slipping by. Want me to nudge you less?`,
    menosOk: (t) => `Deal, I'll nudge you less for ${t}.`,
    desligouOk: (t) => `Done, I turned off the ${t} reminders. Want them back? Just ask me or turn them on in Notifications.`,
    menosNada: "I couldn't find a reminder of mine turned on for that.",
    perguntaMenos: (t) => `Nudge you less for ${t}, then?`,
    perguntaDesligar: (t) => `Turn off the ${t} reminders?`,
    podeDesligar: 'Turn them off',
    pode: 'Fewer, please',
    deixa: 'Keep as is',
    ativos: 'LEMBRETES DO LIFE JÁ COMBINADOS COM ELA (ativos; não proponha de novo, só se ela pedir pra mudar)',
    nenhum: 'nenhum ainda',
    semCartao: 'I didn’t open a card just now. If you want a reminder, tell me what and when and I’ll set it up.',
    ignorados: (t) => `LEMBRETES QUE ELA VEM IGNORANDO: os de ${t} passaram batido 3 dias seguidos. Ofereça UMA vez, numa frase e sem cobrar, chamar menos; se ela aceitar, use ajustar_lembretes com acao menos.`,
  },
  es: {
    confira: (n, x = Math.random()) => escolher(n > 1
      ? ['Armé los recordatorios aquí abajo. Toca cualquiera para ajustar la hora y confirma.', 'Aquí abajo están los horarios. Si quieres cambiar alguno, tócalo.', 'Mira los recordatorios aquí abajo y dame el ok.']
      : ['El recordatorio está aquí abajo. Tócalo si quieres otra hora.', 'Está aquí abajo, solo confirma. Tócalo para otra hora.'], x),
    nada: 'Dime de qué quieres que te recuerde y a qué hora, y lo armo aquí.',
    passou: 'Esa hora de hoy ya pasó. ¿Me dices otra, o lo dejamos para mañana?',
    menosOferta: (t) => `Noté que los recordatorios de ${t} están pasando de largo. ¿Quieres que te avise menos?`,
    menosOk: (t) => `Hecho, te aviso menos para ${t}.`,
    desligouOk: (t) => `Listo, apagué los recordatorios de ${t}. Si los quieres de vuelta, pídemelo o actívalos en Notificaciones.`,
    menosNada: 'No encontré un recordatorio mío activo para eso.',
    perguntaMenos: (t) => `¿Te aviso menos para ${t}, entonces?`,
    perguntaDesligar: (t) => `¿Apago los recordatorios de ${t}?`,
    podeDesligar: 'Apágalos',
    pode: 'Avísame menos',
    deixa: 'Déjalo así',
    ativos: 'LEMBRETES DO LIFE JÁ COMBINADOS COM ELA (ativos; não proponha de novo, só se ela pedir pra mudar)',
    nenhum: 'nenhum ainda',
    semCartao: 'No abrí ninguna tarjeta ahora. Si quieres un recordatorio, dime qué y a qué hora y lo armo.',
    ignorados: (t) => `LEMBRETES QUE ELA VEM IGNORANDO: os de ${t} passaram batido 3 dias seguidos. Ofereça UMA vez, numa frase e sem cobrar, chamar menos; se ela aceitar, use ajustar_lembretes com acao menos.`,
  },
  fr: {
    confira: (n, x = Math.random()) => escolher(n > 1
      ? ["J'ai préparé les rappels juste en dessous. Touche-en un pour changer l'heure, puis confirme.", 'Voici les horaires en dessous. Pour en changer un, touche-le.', 'Regarde les rappels en dessous et donne-moi ton ok.']
      : ["Le rappel est juste en dessous. Touche-le si tu veux une autre heure.", "C'est en dessous, il suffit de confirmer. Touche-le pour une autre heure."], x),
    nada: "Dis-moi de quoi tu veux que je te rappelle et à quelle heure, je le prépare ici.",
    passou: "Cette heure est déjà passée aujourd'hui. Une autre, ou pour demain ?",
    menosOferta: (t) => `J'ai remarqué que les rappels pour ${t} passent inaperçus. Tu veux que je te relance moins ?`,
    menosOk: (t) => `D'accord, je te relance moins pour ${t}.`,
    desligouOk: (t) => `C'est fait, j'ai coupé les rappels pour ${t}. Pour les remettre, demande-moi ou active-les dans Notifications.`,
    menosNada: "Je n'ai pas trouvé de rappel à moi actif pour ça.",
    perguntaMenos: (t) => `Je te relance moins pour ${t}, alors ?`,
    perguntaDesligar: (t) => `Je coupe les rappels pour ${t} ?`,
    podeDesligar: 'Coupe-les',
    pode: 'Moins souvent',
    deixa: 'Laisser comme ça',
    ativos: 'LEMBRETES DO LIFE JÁ COMBINADOS COM ELA (ativos; não proponha de novo, só se ela pedir pra mudar)',
    nenhum: 'nenhum ainda',
    semCartao: 'Je n’ai pas ouvert de carte là. Si tu veux un rappel, dis-moi quoi et à quelle heure, je le prépare.',
    ignorados: (t) => `LEMBRETES QUE ELA VEM IGNORANDO: os de ${t} passaram batido 3 dias seguidos. Ofereça UMA vez, numa frase e sem cobrar, chamar menos; se ela aceitar, use ajustar_lembretes com acao menos.`,
  },
  hi: {
    confira: (n, x = Math.random()) => escolher(n > 1
      ? ['नीचे रिमाइंडर तैयार हैं। समय बदलना हो तो किसी पर भी टैप कीजिए, फिर कन्फ़र्म कीजिए।', 'नीचे समय देख लीजिए। कोई बदलना हो तो उस पर टैप कीजिए।']
      : ['रिमाइंडर नीचे है। दूसरा समय चाहिए तो उस पर टैप कीजिए।', 'नीचे है, बस कन्फ़र्म कीजिए।'], x),
    nada: 'बताइए किस चीज़ की और कब याद दिलाऊँ, मैं यहीं तैयार कर दूँगा।',
    passou: 'आज का यह समय निकल चुका है। कोई और समय बताइए, या कल के लिए?',
    menosOferta: (t) => `मैंने देखा कि ${t} के रिमाइंडर छूट रहे हैं। क्या मैं कम याद दिलाऊँ?`,
    menosOk: (t) => `ठीक है, ${t} के लिए कम याद दिलाऊँगा।`,
    desligouOk: (t) => `हो गया, ${t} के रिमाइंडर बंद कर दिए। वापस चाहिए तो मुझसे कहिए या नोटिफ़िकेशन में चालू कीजिए।`,
    menosNada: 'इसके लिए मेरा कोई चालू रिमाइंडर नहीं मिला।',
    perguntaMenos: (t) => `तो ${t} के लिए कम याद दिलाऊँ?`,
    perguntaDesligar: (t) => `${t} के रिमाइंडर बंद कर दूँ?`,
    podeDesligar: 'बंद कर दो',
    pode: 'कम कर दो',
    deixa: 'जैसा है रहने दो',
    ativos: 'LEMBRETES DO LIFE JÁ COMBINADOS COM ELA (ativos; não proponha de novo, só se ela pedir pra mudar)',
    nenhum: 'nenhum ainda',
    semCartao: 'अभी कोई कार्ड नहीं खोला। रिमाइंडर चाहिए तो बताइए क्या और किस समय, मैं बना दूँगा।',
    ignorados: (t) => `LEMBRETES QUE ELA VEM IGNORANDO: os de ${t} passaram batido 3 dias seguidos. Ofereça UMA vez, numa frase e sem cobrar, chamar menos; se ela aceitar, use ajustar_lembretes com acao menos.`,
  },
}

function escolher(opcoes: string[], x: number): string {
  return opcoes[Math.min(Math.floor(x * opcoes.length), opcoes.length - 1)]!
}

/** "água e almoço" no idioma (nomes em minúsculas, como numa frase). */
export function nomesTipos(tipos: readonly TipoLembrete[], idioma: Idioma): string {
  const nomes = tipos.map((t) => idioma === 'hi' ? NOME_TIPO.hi[t] : NOME_TIPO[idioma][t].toLocaleLowerCase(idioma))
  if (nomes.length <= 1) return nomes[0] ?? ''
  const e = { 'pt-BR': 'e', en: 'and', es: 'y', fr: 'et', hi: 'और' }[idioma]
  return `${nomes.slice(0, -1).join(', ')} ${e} ${nomes[nomes.length - 1]}`
}

/**
 * O texto do modelo junto do cartão: vale se não diz que já criou/agendou
 * nem que não consegue (03/12: "não consigo criar um lembrete por aqui").
 */
export function textoDoModeloServe(t: string): boolean {
  const s = sem(t)
  if (s.length < 8 || s.length > 400) return false
  return !/\b(criei|agendei|programei|coloquei|salvei|anotei|pronto|ja (esta|ficou|ta) (agendad|salv|criad|programad)\w*|i( have| ve)? (set|created|scheduled|saved)|cree|programe|agende|guarde|j ai (cree|programme|enregistre)|nao (consigo|da pra|posso)|can t|cannot|no puedo|je ne peux pas)\b/.test(s.replace(/[’']/g, ' '))
}

/**
 * Menos avisos: água espaça (até 4 h); refeição todo dia vira dias úteis;
 * o que já está no mínimo é desligado. Devolve o que mudar em cada linha.
 */
export function regraMenos(l: { tipo: TipoLembrete; repeticao: Repeticao; intervalo_min: number | null }):
  { intervalo_min?: number; repeticao?: Repeticao; ligado?: boolean } {
  if (l.tipo === 'agua') {
    const atual = l.intervalo_min ?? 90
    return atual >= 240 ? { ligado: false } : { intervalo_min: Math.min(240, arred(atual * 1.5, 15)) }
  }
  if (l.repeticao === 'todo_dia') return { repeticao: 'dias_uteis' }
  return { ligado: false }
}

/** Texto que fala de um cartão "aqui embaixo" pra confirmar (sem cartão nenhum, é promessa vazia). */
export function prometeCartao(t: string): boolean {
  return /(aqui embaixo|aqui em baixo|é só confirmar|me d[áa] o ok|toca nele|below|just confirm|aquí abajo|solo confirma|ci-dessous|नीचे)/i.test(t)
}
