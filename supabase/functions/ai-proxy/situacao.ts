// Leitura do momento (camada 1 do "Cérebro do Life", dono 28/11).
//
// Os módulos (assuntos.ts) separam por ASSUNTO e decidem quais ferramentas
// entram; a leitura separa por SITUAÇÃO e decide como o Life se comporta.
// "Chocolate" puxa o módulo de comida, mas pra quem está há 20 dias sem
// chocolate a situação é um tropeço num hábito — e o Life brincava na hora
// errada. Por regra, sem IA: roda antes da resposta e não atrasa nada.
// Crise não passa por aqui (resposta fixa, antes de tudo).
//
// Só o roteiro da situação do momento entra no prompt (roteiros.ts).

export type Situacao =
  | 'tropeco_habito' | 'vontade_habito' | 'escapada_dieta' | 'desabafo' | 'conquista'
  | 'pedido_ajuda' | 'registro' | 'papo_leve' | 'conversa'

export interface HabitoLeitura {
  nome: string
  /** evitar (doce, refri...) ou construir (leitura, sono...). */
  evitar: boolean
  intensidade: 'leve' | 'medio' | 'forte' | null
  diasFirme: number
  melhorSequencia: number
  cedeuHoje: boolean
  /** Roxo do termômetro da tela de Hábitos, 0 a 100 (mesma conta de nivelBemEstar). */
  roxo: number
  gatilhos: string[]
}

export interface EntradaSituacao {
  mensagem: string
  habitos: HabitoLeitura[]
  /** Termo sensível na mensagem (TERMOS_SENSIVEIS) ou check-in pesado hoje. */
  sensivel: boolean
  checkinPesado: boolean
  /** Mensagem anterior da pessoa: desabafo "gruda" na resposta seguinte. */
  anterior?: string
}

export interface Leitura {
  situacao: Situacao
  /** O que entra entre parênteses na linha do prompt. */
  detalhe: string | null
  /** Termômetro alto: o roteiro de acolhimento vale mesmo em outro assunto. */
  acolher: boolean
}

const sem = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

/** Mesmo tamanho da conta de `ROXO_POR_TROPECOS` em src/domain/entities/habito.ts. */
const ROXO_POR_TROPECOS = [0, 30, 55, 75, 100] as const
export function roxoDoHabito(diasFirme: number, teveRecaida: boolean, tropecos14d: number): number {
  if (!teveRecaida || diasFirme >= 14) return 0
  const roxo = ROXO_POR_TROPECOS[Math.min(Math.max(tropecos14d, 1), 4)]!
  return Math.round(roxo * (1 - diasFirme / 14))
}

/** A partir daqui o Life fica no modo acolhimento (tela de Hábitos: 2+ tropeços recentes). */
export const ROXO_ALTO = 50

// Comeu/bebeu/fez o que evita: "comi", "tomei", "cedi", "não aguentei"...
const CONSUMIU = /\b(comi|comeu|comendo|tomei|bebi|fumei|joguei|cedi|cai|escorreguei|furei|nao aguentei|nao resisti|jaquei|pe na jaca|chutei o balde|de novo|had|drank|gave in|couldn t resist|comi un|me comi|tome)\b/
const VONTADE = /\b(vontade|desejo|louc[oa] por|doid[oa] por|morrendo de vontade|craving|antojo|ganas de)\b/
const ESCAPADA = /\b(furei|sai da dieta|jaquei|pe na jaca|chutei o balde|exagerei|comi demais|comi (um|uma) \w+ inteir[oa]|inteir[oa]|enfiei o pe|cheat|me pase|exagere)\b/
const SENTIMENTO = /\b(triste\w*|chatead\w*|briguei|briga|chor\w*|sozinh\w*|ansios\w*|ansiedade|desanim\w*|frustrad\w*|irritad\w*|raiva|bolad[oa]|nao to bem|nao estou bem|to mal|estou mal|dia ruim|dia dificil|pessimo|horrivel|morreu|faleceu|perdi (meu|minha)|luto|termin(ei|ou)|medo|sad|upset|lonely|triste)\b/
const CONQUISTA = /(\b\d+ (dias?|semanas?|treinos?|vezes)\b.*\b(seguid\w*|firme|sem)\b|\b(consegui|bati|batendo|recorde|meta batida|primeira vez|pela primeira|finalmente|treinei \d+|perdi \d+ ?kg|eliminei|in a row|streak)\b|!!)/
const PERGUNTA_AJUDA = /(\?|\b(o que (eu )?(como|janto|almoco|faco|posso)|me (da|de|ajuda|sugere|indica)|ideia|sugest\w*|como (eu )?(faco|posso|melhoro)|qual (e )?(melhor|o melhor)|vale a pena|monta|what should|any ideas|que (como|ceno)|dame)\b)/
const REGISTRO = /^(no |de manha |hoje )?(almocei|jantei|comi|tomei|lanchei|bebi|registra|anota|cafe da manha:|almoco:|jantar:)\b/
const PAPO = /^(oi+|ola|opa|eai|e ai|fala|bom dia|boa tarde|boa noite|tudo bem|tudo bom|td bem|beleza|blz|salve|hey|hi|hello|hola|buenas|coe|iae|eae)[\s,!.?]*(tudo (bem|bom|certo)|td bem|como (vai|voce ta|vc ta|tá)|life)?[\s,!.?😊🙂👋]*$/

/** O hábito de evitar que a mensagem cita pelo nome (ou pela categoria do nome). */
function habitoCitado(msg: string, habitos: HabitoLeitura[]): HabitoLeitura | null {
  for (const h of habitos) {
    if (!h.evitar) continue
    const nome = sem(h.nome)
    if (!nome) continue
    const raiz = nome.length > 5 ? nome.slice(0, nome.length - 2) : nome
    if (msg.includes(nome) || msg.includes(raiz)) return h
    if (/refri|refrigerante|coca/.test(nome) && /\b(refri\w*|coca|soda)\b/.test(msg)) return h
    if (/doce|acucar/.test(nome) && /\b(doce\w*|brigadeiro|bolo|sorvete|chocolate|bala)\b/.test(msg)) return h
  }
  return null
}

function descHabito(h: HabitoLeitura): string {
  const firmes = h.cedeuHoje ? `cedeu hoje; melhor sequência ${h.melhorSequencia} dias` : `${h.diasFirme} dias firme`
  return `${h.nome}, ${firmes}${h.intensidade ? `, intensidade ${h.intensidade}` : ''}${h.roxo ? `, roxo ${h.roxo}%` : ''}`
}

export function lerMomento(e: EntradaSituacao): Leitura {
  const msg = sem(e.mensagem)
  const roxoAlto = e.habitos.find((h) => h.evitar && (h.roxo >= ROXO_ALTO || h.cedeuHoje)) ?? null
  const acolher = !!roxoAlto

  const citado = habitoCitado(msg, e.habitos)
  if (citado && VONTADE.test(msg) && !CONSUMIU.test(msg.replace(VONTADE, ''))) {
    return { situacao: 'vontade_habito', detalhe: descHabito(citado), acolher }
  }
  if (citado && CONSUMIU.test(msg)) return { situacao: 'tropeco_habito', detalhe: descHabito(citado), acolher: true }

  if (e.sensivel || SENTIMENTO.test(msg)) return { situacao: 'desabafo', detalhe: null, acolher }
  if (ESCAPADA.test(msg) && !citado) return { situacao: 'escapada_dieta', detalhe: null, acolher }
  if (CONQUISTA.test(msg) && !PERGUNTA_AJUDA.test(msg.replace(/!+/g, ''))) return { situacao: 'conquista', detalhe: null, acolher }
  if (REGISTRO.test(msg) && !msg.includes('?')) return { situacao: 'registro', detalhe: null, acolher }
  if (PAPO.test(msg)) return { situacao: 'papo_leve', detalhe: null, acolher }
  if (PERGUNTA_AJUDA.test(msg)) return { situacao: 'pedido_ajuda', detalhe: null, acolher }
  // Contando um problema com detalhe ("não tomo café, almoço pouco e à noite..."):
  // pensando alto, quer conteúdo — mesmo sem ponto de interrogação.
  if (msg.split(' ').length >= 14) return { situacao: 'pedido_ajuda', detalhe: 'pensando alto', acolher }

  // Termômetro alto vale mesmo em outro assunto: começa no acolhimento.
  if (roxoAlto) return { situacao: 'tropeco_habito', detalhe: descHabito(roxoAlto), acolher: true }
  if (e.checkinPesado) return { situacao: 'desabafo', detalhe: 'check-in pesado hoje', acolher }
  if (e.anterior && lerMomento({ ...e, mensagem: e.anterior, anterior: undefined }).situacao === 'desabafo') {
    return { situacao: 'desabafo', detalhe: 'continua o desabafo', acolher }
  }
  return { situacao: 'conversa', detalhe: null, acolher }
}
