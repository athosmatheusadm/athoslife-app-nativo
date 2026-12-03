import { diaLeveHoje } from '@data/diaLeve'
import { supabase } from '@data/supabase/client'
import { lerComCache } from '@data/offline/cache'
import { usuarioId } from '@data/offline/usuario'
import { dataLocalISO } from '@domain/rules/datas'
import { ehFalhaDeRede, marcarFalhaDeRede, marcarRespostaDoServidor, valeTentarRede } from '@data/offline/conexao'
import type { BaseScan, ResultadoVisao, VarianteOleo } from '@domain/entities/food'

/**
 * Cliente do Edge Function `ai-proxy`.
 *
 * A chave da IA NUNCA vem para o cliente — ela vive só no servidor.
 * Aqui a gente só chama o proxy (`supabase/functions/ai-proxy`), que aplica
 * a cota do plano (consumir_cota_ia), audita custo (ai_audit_logs) e fala
 * com a IA. Contrato: JSON plano `{ tipo, ...campos }`.
 */

/** Erros que o proxy pode devolver, tipados para a UI tratar sem adivinhar. */
export type AiProxyErro =
  | { tipo: 'not_authenticated' }
  | { tipo: 'limit_reached'; proximoReset: string }
  /** Recurso só do plano pago (scanner, receitas com o Life). */
  | { tipo: 'premium_required' }
  /** Muitas chamadas em menos de 1 minuto. */
  | { tipo: 'rate_limited' }
  /** Teto global de gasto do dia atingido — IA pausada pra todos até amanhã. */
  | { tipo: 'indisponivel' }
  | { tipo: 'image_too_dark' }
  | { tipo: 'image_too_large' }
  | { tipo: 'proxy_error'; detalhe: string }
  /** Sem internet: a IA só existe no servidor. */
  | { tipo: 'sem_conexao' }

export class AiProxyError extends Error {
  readonly info: AiProxyErro
  constructor(info: AiProxyErro) {
    super(info.tipo)
    this.name = 'AiProxyError'
    this.info = info
  }
}

interface RespostaVisaoCrua {
  descricao: string
  confianca: number
  observacao: string | null
  itens: Array<{
    nome: string
    quantidade_g: number
    calorias: number
    proteina: number
    carboidrato: number
    gordura: number
  }>
  totais: {
    calorias: number
    proteina: number
    carboidrato: number
    gordura: number
  }
}

type TipoChamada = 'vision' | 'scan' | 'chat' | 'recipe' | 'acao' | 'estimar' | 'checkin' | 'abertura' | 'alternativas'

export async function chamar<T>(tipo: TipoChamada, payload: Record<string, unknown>): Promise<T> {
  const res = await abrir(tipo, payload)
  if (res.ok) return res.json() as Promise<T>
  return lancarErro(res.status, await res.json().catch(() => ({})))
}

/**
 * Chat com streaming (Fase 7): o servidor manda o rascunho enquanto o Life
 * escreve (NDJSON) e, no fim, a resposta de sempre. Servidor sem streaming,
 * ou resposta sem IA (crise, comandos): vem o JSON normal e `aoRascunho` não roda.
 */
async function chamarChatStream<T>(payload: Record<string, unknown>, aoRascunho: (texto: string) => void): Promise<T> {
  const res = await abrir('chat', { ...payload, stream: true })
  const ndjson = (res.headers.get('content-type') ?? '').includes('ndjson')
  if (!ndjson || !res.body) {
    if (res.ok) return res.json() as Promise<T>
    return lancarErro(res.status, await res.json().catch(() => ({})))
  }
  const leitor = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let fim: Record<string, unknown> | null = null
  const linha = (l: string) => {
    if (!l.trim()) return
    let o: Record<string, unknown>
    try { o = JSON.parse(l) as Record<string, unknown> } catch { return }
    if (o.t === 'rascunho' && typeof o.texto === 'string') aoRascunho(o.texto)
    else if (o.t === 'fim' || o.t === 'erro') fim = o
  }
  try {
    for (;;) {
      const { value, done } = await leitor.read()
      if (value) buffer += value
      let i: number
      while ((i = buffer.indexOf('\n')) >= 0) {
        linha(buffer.slice(0, i))
        buffer = buffer.slice(i + 1)
      }
      if (done) break
    }
    linha(buffer)
  } catch {
    marcarFalhaDeRede()
    throw new AiProxyError({ tipo: 'sem_conexao' })
  }
  const f = fim as Record<string, unknown> | null
  if (!f) throw new AiProxyError({ tipo: 'sem_conexao' })
  if (f.t === 'erro') return lancarErro(Number(f.status) || 500, f)
  return f as T
}

/** O navegador lê o corpo aos poucos? (WebView do Android: sim; muito antigo: não.) */
function temStreaming(): boolean {
  return typeof ReadableStream !== 'undefined' && typeof TextDecoderStream !== 'undefined'
}

async function abrir(tipo: TipoChamada, payload: Record<string, unknown>): Promise<Response> {
  if (!valeTentarRede()) throw new AiProxyError({ tipo: 'sem_conexao' })
  const { data: sessao, error: erroSessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) {
    // Token vencido sem conseguir renovar por falta de rede ≠ deslogado.
    throw new AiProxyError({ tipo: erroSessao && ehFalhaDeRede(erroSessao) ? 'sem_conexao' : 'not_authenticated' })
  }

  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-proxy`
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tipo, ...payload }),
    })
    marcarRespostaDoServidor()
  } catch {
    marcarFalhaDeRede()
    throw new AiProxyError({ tipo: 'sem_conexao' })
  }
  return res
}

function lancarErro(status: number, corpo: unknown): never {
  const body = (corpo ?? {}) as { error?: string; next_reset?: string }
  const erro = body.error ?? 'proxy_error'
  if (status === 401) throw new AiProxyError({ tipo: 'not_authenticated' })
  if (erro === 'premium_required') throw new AiProxyError({ tipo: 'premium_required' })
  if (erro === 'limit_reached') {
    throw new AiProxyError({ tipo: 'limit_reached', proximoReset: body.next_reset ?? '' })
  }
  if (erro === 'rate_limited') throw new AiProxyError({ tipo: 'rate_limited' })
  if (erro === 'indisponivel') throw new AiProxyError({ tipo: 'indisponivel' })
  if (erro === 'image_too_dark') throw new AiProxyError({ tipo: 'image_too_dark' })
  if (erro === 'image_too_large') throw new AiProxyError({ tipo: 'image_too_large' })
  throw new AiProxyError({ tipo: 'proxy_error', detalhe: erro })
}

/**
 * Envia uma foto (base64, sem prefixo data:) para a IA de visão.
 * Devolve os itens já identificados COM macros estimados.
 * Converte snake_case do backend para o domínio na fronteira.
 */
export async function analisarFoto(base64: string, mime = 'image/jpeg'): Promise<ResultadoVisao> {
  const cru = await chamar<RespostaVisaoCrua>('vision', { image: base64, mime_type: mime })
  return {
    descricao: cru.descricao,
    confianca: cru.confianca,
    observacao: cru.observacao,
    totais: cru.totais,
    itens: cru.itens.map((i) => ({
      nome: i.nome,
      quantidadeG: i.quantidade_g,
      calorias: i.calorias,
      proteina: i.proteina,
      carboidrato: i.carboidrato,
      gordura: i.gordura,
    })),
  }
}

// ---------------------------------------------------------------- scanner v1.1

/** Item como a ai-proxy devolve (`tipo: 'scan'`). Nutrientes já arredondados. */
export interface ItemScanCru {
  itemId: string
  nomeVisto: string
  resolucao: 'matched' | 'needs_choice' | 'unresolved'
  base: BaseScan | null
  candidatos: BaseScan[]
  gramas: number | null
  faixa: { min: number; max: number } | null
  variante: VarianteOleo | null
  varianteOrigem: 'padrao' | 'visual' | null
  nutrientes: { kcal: number | null; proteina: number | null; carboidrato: number | null; gordura: number | null } | null
  motivos: string[]
  incluir: boolean
}

export interface RespostaScan {
  scan_id: string
  revisao: number
  status: 'ready' | 'needs_review' | 'committed' | 'processing'
  titulo?: string
  parcial?: boolean
  itens?: ItemScanCru[]
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Foto -> resultado editável. O mesmo `requestId` com a mesma foto devolve
 * o resultado já pronto sem gastar outro scan — então dá pra repetir com
 * segurança se a internet cair no meio. Se ainda estiver processando,
 * consulta o status por até ~25 s.
 */
export async function analisarScan(base64: string, mime: string, requestId: string): Promise<RespostaScan> {
  const enviar = () => chamar<RespostaScan>('scan', { op: 'analisar', request_id: requestId, image: base64, mime_type: mime })
  let r: RespostaScan
  try {
    r = await enviar()
  } catch (e) {
    if (e instanceof AiProxyError) throw e
    await espera(1500) // queda de rede: tenta uma vez com o mesmo pedido
    r = await enviar()
  }
  for (let i = 0; r.status === 'processing' && i < 10; i++) {
    await espera(2500)
    r = await chamar<RespostaScan>('scan', { op: 'status', scan_id: r.scan_id })
  }
  if (r.status === 'processing') throw new AiProxyError({ tipo: 'proxy_error', detalhe: 'analysis_timeout' })
  return r
}

export async function confirmarScan(params: {
  scanId: string
  revisao: number
  commitKey: string
  data: string
  alvo: { tipo: string; extraId?: string }
  itens: { itemId: string; alimentoId: string | null; gramas: number; variante: VarianteOleo | null; incluir: boolean }[]
}): Promise<number> {
  const r = await chamar<{ ok: boolean; itens: number }>('scan', {
    op: 'confirmar',
    scan_id: params.scanId,
    revisao: params.revisao,
    commit_key: params.commitKey,
    data: params.data,
    alvo: { tipo: params.alvo.tipo, extra_id: params.alvo.extraId },
    itens: params.itens.map((i) => ({ item_id: i.itemId, alimento_id: i.alimentoId, gramas: i.gramas, variante: i.variante, incluir: i.incluir })),
  })
  return r.itens
}

/** Alimento estimado pelo Life (fora da base). Macros POR PORÇÃO. */
export interface AlimentoEstimado {
  nome: string
  porcaoG: number
  calorias: number
  proteina: number
  carboidrato: number
  gordura: number
  confianca: number
}

/**
 * Life estima um alimento/produto que não está na base (busca da Dieta ou
 * código de barras desconhecido). Cota própria 'estimar': grátis 1/semana,
 * pago 20/dia (não gasta mensagem do chat).
 * `null` = não reconheceu como comida (e não gastou cota).
 */
export async function estimarAlimento(nome: string): Promise<AlimentoEstimado | null> {
  const cru = await chamar<{
    reconhecido: boolean
    nome?: string
    porcao_g?: number
    calorias?: number
    proteina?: number
    carboidrato?: number
    gordura?: number
    confianca?: number
  }>('estimar', { nome })
  if (!cru.reconhecido) return null
  return {
    nome: cru.nome ?? nome,
    porcaoG: cru.porcao_g ?? 100,
    calorias: cru.calorias ?? 0,
    proteina: cru.proteina ?? 0,
    carboidrato: cru.carboidrato ?? 0,
    gordura: cru.gordura ?? 0,
    confianca: cru.confianca ?? 0,
  }
}

export interface MensagemChat {
  autor: 'usuario' | 'life'
  texto: string
}

/**
 * Cards no fim da fala do Life (ai-proxy v3.10): `[[receita:<uuid>]]` é uma
 * receita da Cozinha que serve pra pessoa; `[[chef]]` é o botão do "Monte
 * sua receita com o Life". Ficam salvos no texto, então voltam no histórico.
 */
const MARCA_CARTAO = /\[\[(receita:[0-9a-f-]{36}|chef|montar:(?:treino|dieta))\]\]/g
/** `[[comparar:<json>]]` (09/11): dois exercícios lado a lado, com 3 benefícios de cada. */
const MARCA_COMPARAR = /\[\[comparar:([^\]\s]+)\]\]/g

export interface ComparacaoExercicios { a: string; b: string; ba: string[]; bb: string[] }

function lerComparacao(dados: string): ComparacaoExercicios | null {
  try {
    const d = JSON.parse(decodeURIComponent(dados)) as Partial<ComparacaoExercicios>
    const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 3) : [])
    if (typeof d.a !== 'string' || typeof d.b !== 'string') return null
    return { a: d.a, b: d.b, ba: lista(d.ba), bb: lista(d.bb) }
  } catch {
    return null
  }
}

export function separarCartoes(texto: string): {
  texto: string
  receitas: string[]
  chef: boolean
  comparacoes: ComparacaoExercicios[]
  /** O Life vai montar o plano aqui na conversa (12/11): o chat abre as perguntas. */
  montar: 'treino' | 'dieta' | null
} {
  const receitas: string[] = []
  const comparacoes: ComparacaoExercicios[] = []
  let chef = false
  let montar: 'treino' | 'dieta' | null = null
  const limpo = texto
    .replace(MARCA_COMPARAR, (_, dados: string) => {
      const c = lerComparacao(dados)
      if (c) comparacoes.push(c)
      return ''
    })
    .replace(MARCA_CARTAO, (_, m: string) => {
      if (m === 'chef') chef = true
      else if (m === 'montar:treino') montar = 'treino'
      else if (m === 'montar:dieta') montar = 'dieta'
      else receitas.push(m.slice('receita:'.length))
      return ''
    })
  return { texto: limpo.trim(), receitas, chef, comparacoes, montar }
}

export type EscolhaAcao = 'adicionar' | 'substituir' | 'forcar' | 'salvar' | 'cancelar'

/**
 * O que o Life FEZ no app (Life MVP 08/10) — só vem depois que o servidor
 * gravou. `escolha`: precisa da pessoa (ex.: "adicionar ou substituir?").
 */
/** Treino rápido proposto no chat: nomes já no idioma da pessoa; local é o código da ficha. */
export interface TreinoRapidoChat {
  parte: string
  dia: string
  local: 'casa' | 'academia'
  itens: { id: string; nome: string }[]
}

export type AcaoLife =
  | { tipo: 'refeicao_atualizada'; data: string }
  | { tipo: 'pausa'; dia: string }
  | {
      tipo: 'escolha'
      id: string
      opcoes: { valor: EscolhaAcao; rotulo: string }[]
      /** Treino de uma parte do corpo (15/11): vira cartão com os exercícios. */
      treino?: TreinoRapidoChat
    }
  /** Pesagem ou meta gravada pelo chat (sem IA, sem cota) — recarrega o card "Meu peso". */
  | { tipo: 'peso_atualizado' }
  /** O Life mexeu na ficha pelo chat (Fase 3): o Treino troca pro local e recarrega. */
  | { tipo: 'treino_atualizado'; local: 'casa' | 'academia' }
  /** Recurso do Premium (18/11): o chat mostra o cartão do Premium embaixo da fala. */
  | { tipo: 'convite_premium' }
  /** Água anotada ou desfeita pelo chat (Fase 4): recarrega o card de água. */
  | { tipo: 'agua_atualizada' }
  /** Os alôs mudaram (Fase 5): reagenda as notificações do Life. */
  | { tipo: 'aviso_agendado' }
  /**
   * Refeição digitada ("almocei arroz e feijão", ai-proxy v4.5): alimentos já
   * achados na base. O chat mostra o cartão de conferência; só grava quando a
   * pessoa confirma.
   */
  | {
      tipo: 'registrar_itens'
      dia: string
      refeicao: RefeicaoRegistroLife
      itens: ItemRegistroLife[]
      /** 22/11: mais refeições contadas na mesma mensagem ("de manhã X, no almoço Y"). */
      outras?: { dia: string; refeicao: RefeicaoRegistroLife; itens: ItemRegistroLife[] }[]
    }
  /**
   * Refeições planejadas (02/11): o Life deixa comida no lugar em hoje ou nos
   * próximos dias. O chat mostra o cartão; ao confirmar, o app grava em
   * refeicoes_planejadas (aparece apagadinho na Dieta até o ✓).
   */
  /**
   * Lembretes do Life (03/12): o chat mostra o cartão; ao confirmar, o app
   * grava em life_lembretes (e a comida de `planejar` em refeicoes_planejadas)
   * e agenda os avisos no aparelho.
   */
  | { tipo: 'lembretes_propostos'; lembretes: LembretePropostoLife[] }
  /** O servidor mudou os lembretes do Life (ex.: "chama menos"): reagendar. */
  | { tipo: 'lembretes_mudaram' }
  | {
      tipo: 'programar_itens'
      dias: string[]
      refeicoes: { tipo: 'cafe' | 'almoco' | 'lanche' | 'jantar'; itens: ItemRegistroLife[] }[]
      origem: 'life' | 'dia'
    }

/** Um lembrete do cartão (horas em "HH:MM"). */
export interface LembretePropostoLife {
  chave: string
  tipo: 'agua' | 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'treino' | 'livre'
  titulo: string
  detalhe: string
  dia: string
  hora: string
  ate: string | null
  intervaloMin: number | null
  repeticao: 'uma_vez' | 'todo_dia' | 'dias_uteis'
  acompanhar: boolean
  podeAcompanhar: boolean
  aprendido: boolean
  /** Comida que ela disse pra essa refeição: com "acompanhar", vai pra refeicoes_planejadas. */
  planejar?: ItemRegistroLife[]
}

export interface RefeicaoRegistroLife {
  tipo: 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'extra'
  extraId: string | null
  nome: string
}

/** Um alimento do cartão de conferência (macros da base valem pra `porcaoG`). */
export interface ItemRegistroLife {
  alimentoId: string
  nome: string
  gramas: number
  porcaoG: number
  calorias: number
  proteina: number
  carboidrato: number
  gordura: number
  unidadeG: number | null
  /** Não estava na base: o Life estimou (22/11). */
  estimado?: boolean
}

export interface RespostaChat {
  resposta: string
  /** Mensagens que ainda restam hoje; null quando a resposta não gastou cota. */
  restantes: number | null
  acao: AcaoLife | null
  /** A pessoa contou algo que valia lembrar e ainda não decidiu sobre a memória (v4.0). */
  sugerirMemoria: boolean
  /** O que motivou o convite: o app guarda se ela aceitar (v4.5). */
  memoriaPendente: readonly LembrancaPendente[]
  /** Fase 8: rosto do Life no cabeçalho, conforme a resposta (null = mantém). */
  humor: HumorChat | null
  /** Fase 8: desabafo além da cota — o app esconde o contador. */
  contadorOculto: boolean
}

export type HumorChat = 'normal' | 'escutando' | 'feliz' | 'cozinhando' | 'treino'
const HUMORES_CHAT: readonly HumorChat[] = ['normal', 'escutando', 'feliz', 'cozinhando', 'treino']

const CATEGORIAS_LEMBRANCA = ['gosto', 'rotina', 'objetivo', 'evento', 'pessoa', 'estilo', 'contexto'] as const
export interface LembrancaPendente {
  readonly categoria: (typeof CATEGORIAS_LEMBRANCA)[number]
  readonly texto: string
  readonly data: string | null
}

function lerPendentes(v: unknown): LembrancaPendente[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>
    const categoria = CATEGORIAS_LEMBRANCA.find((c) => c === o.categoria)
    const texto = typeof o.texto === 'string' ? o.texto.trim().slice(0, 200) : ''
    if (!categoria || texto.length < 3) return []
    return [{ categoria, texto, data: typeof o.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.data) ? o.data : null }]
  }).slice(0, 2)
}

/**
 * Chat com o Life. Só a mensagem nova vai pro proxy — o histórico mora no
 * servidor (life_chat_mensagens) e é lido de lá, então o cliente não consegue
 * forjar falas do Life. Cota diária por plano (grátis 4, pago 40).
 */
/** De qual tela o chat foi aberto — cada Life puxa pro assunto da sua tela. */
export type FocoLife = 'home' | 'dieta' | 'treino' | 'habitos'

/**
 * `idEnvio`: um por mensagem. Reenviar a MESMA mensagem (depois de erro de
 * rede) com o mesmo id faz o servidor devolver a ação que já aconteceu em
 * vez de repetir a refeição de novo.
 */
export async function enviarMensagemChat(
  mensagem: string,
  foco: FocoLife = 'home',
  idEnvio: string = crypto.randomUUID(),
  /** Fase 7: o texto do Life enquanto ele escreve (a resposta final substitui). */
  aoRascunho?: (texto: string) => void,
): Promise<RespostaChat> {
  const diaLeve = await diaLeveHoje()
  type Cru = {
    resposta: string
    restantes: number | null
    acao?: AcaoLife
    sugerir_memoria?: boolean
    memoria_pendente?: unknown
    humor?: unknown
    contador_oculto?: boolean
  }
  const payload = {
    mensagem,
    foco,
    id_envio: idEnvio,
    ...(diaLeve ? { dia_leve: diaLeve } : {}),
    // O que este app sabe mostrar (02/11): o servidor só oferece a ação se o app tiver o cartão.
    recursos: ['programar', 'comparar', 'montar', 'cartao_treino', 'lembretes'],
  }
  const cru = aoRascunho && temStreaming()
    ? await chamarChatStream<Cru>(payload, aoRascunho)
    : await chamar<Cru>('chat', payload)
  return {
    resposta: cru.resposta,
    restantes: cru.restantes,
    acao: cru.acao ?? null,
    sugerirMemoria: cru.sugerir_memoria === true,
    memoriaPendente: lerPendentes(cru.memoria_pendente),
    humor: HUMORES_CHAT.find((h) => h === cru.humor) ?? null,
    contadorOculto: cru.contador_oculto === true,
  }
}

/** Check-in v3 (ai-proxy v4.0): o servidor grava e o Life responde numa frase. Sem cota do chat. */
export async function enviarCheckin(c: {
  palavra: string
  etiquetas: readonly string[]
  nota: string | null
  momento: 'manha' | 'tarde' | 'noite'
}): Promise<{ resposta: string; conviteConversa: boolean }> {
  const cru = await chamar<{ resposta: string; convite_conversa: boolean }>('checkin', {
    palavra: c.palavra,
    etiquetas: c.etiquetas,
    nota: c.nota ?? undefined,
    momento: c.momento,
  })
  return { resposta: cru.resposta, conviteConversa: cru.convite_conversa }
}

/**
 * O Life puxa assunto (máx. 1 por dia, regras fixas, sem IA). O servidor
 * entrega a mensagem uma vez só e ela já fica no histórico do chat.
 */
/** `avisoId`: a pessoa tocou na notificação do alô (Fase 5) — vem o papo leve. */
export async function buscarAberturaLife(avisoId?: string): Promise<string | null> {
  const cru = await chamar<{ mensagem: string | null }>('abertura', avisoId ? { aviso_id: avisoId } : {})
  return cru.mensagem ?? null
}

/** Resposta a um botão de escolha do Life. Não usa IA nem gasta mensagem. */
/** Séries e reps (ou segundos) que a pessoa mudou no cartão do treino rápido, por exercício. */
export interface AjusteTreino { series: number; reps?: number; segundos?: number }

export async function responderAcaoLife(
  id: string, escolha: EscolhaAcao, ajustes?: Record<string, AjusteTreino>,
): Promise<{ resposta: string; acao: AcaoLife | null }> {
  const cru = await chamar<{ resposta: string; acao?: AcaoLife | null }>('acao', { id, escolha, ...(ajustes && Object.keys(ajustes).length ? { ajustes } : {}) })
  return { resposta: cru.resposta, acao: cru.acao ?? null }
}

/**
 * Mensagens de HOJE da conversa (RLS: só as do próprio usuário). O chat
 * abre limpo a cada dia (dono, 30/10: "não precisa ficar mostrando msg
 * passadas"); o Life continua lembrando — o ai-proxy lê o histórico e o
 * resumo direto do banco.
 */
export async function carregarHistoricoChat(limite = 30): Promise<MensagemChat[]> {
  const userId = await usuarioId().catch(() => null)
  if (!userId) return []
  const inicioDoDia = new Date()
  inicioDoDia.setHours(0, 0, 0, 0)
  // Guardado no aparelho: sem rede, a conversa de hoje continua aparecendo.
  const data = await lerComCache(
    `life:chat:${dataLocalISO(inicioDoDia)}:${limite}`,
    async () => {
      const { data: rows, error } = await supabase
        .from('life_chat_mensagens')
        .select('autor, texto')
        .eq('user_id', userId)
        .gte('criado_em', inicioDoDia.toISOString())
        .order('criado_em', { ascending: false })
        .limit(limite)
        .returns<MensagemChat[]>()
      if (error) throw error
      return rows ?? []
    },
    { padrao: [] },
  )
  return [...data].reverse()
}

/** Quanto do chat ainda dá pra usar hoje, pra mostrar antes de enviar. */
export async function cotaChatHoje(): Promise<{ usados: number; limite: number } | null> {
  return cotaIaHoje('chat')
}

/** Uso de hoje de um recurso de IA (chat, vision = scanner). */
export async function cotaIaHoje(tipo: 'chat' | 'vision' | 'estimar'): Promise<{ usados: number; limite: number } | null> {
  const { data, error } = await supabase.rpc('cota_ia_status', { p_tipo: tipo })
  const linha = (data as { usados_hoje: number; limite_hoje: number }[] | null)?.[0]
  if (error || !linha) return null
  return { usados: linha.usados_hoje, limite: linha.limite_hoje }
}

/**
 * Código de barras — NÃO IMPLEMENTADO na v1.
 *
 * Falta o que não existe no app hoje:
 *  1) leitura do código pela câmera (biblioteca nativa — ex.: ML Kit),
 *     que transforma a imagem no número do código;
 *  2) uma base de produtos por trás (o campo `fonte`, ex.: OpenFoodFacts).
 *
 * Mantido como contrato para não travar a arquitetura, mas a UI não deve
 * oferecer isso como recurso enquanto (1) e (2) não existirem.
 */
export async function consultarCodigoBarras(_code: string): Promise<never> {
  throw new AiProxyError({
    tipo: 'proxy_error',
    detalhe: 'barcode_nao_implementado_v1',
  })
}

/** Trocas sob medida na hora da vontade (09/11). Falhou: quem chama mostra a lista fixa. */
export async function alternativasDaVontade(vicioId: string, gatilho: string | null): Promise<{ texto: string; receitaId: string | null }[]> {
  const r = await chamar<{ alternativas?: { texto?: unknown; receita_id?: unknown }[] }>('alternativas', { vicio_id: vicioId, gatilho })
  return (r.alternativas ?? []).flatMap((a) =>
    typeof a.texto === 'string' && a.texto ? [{ texto: a.texto, receitaId: typeof a.receita_id === 'string' ? a.receita_id : null }] : [],
  )
}
