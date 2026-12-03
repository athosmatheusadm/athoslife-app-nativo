import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Preferences } from '@capacitor/preferences'
import { lembretesLifeRepository } from '@data/repositories/lembretesLifeRepository'
import { planejadasRepository } from '@data/repositories/planejadasRepository'
import { itensRefeicaoRepository } from '@data/repositories/itensRefeicaoRepository'
import { avisarRegistroDoDia } from '@data/registroDoDia'
import {
  dataISO,
  planejarAvisosLife,
  tiposCobertosPorDia,
  TIPOS_REFEICAO_LIFE,
  type AvisoLife,
  type LembreteLife,
  type TipoLembreteLife,
  type TipoRefeicaoLife,
} from '@domain/rules/lembretesLife'
import type { Mensagens } from '@/i18n/mensagens/tipo'
import { mensagensAtuais } from '@/i18n/dicionarios'

/**
 * Agenda no aparelho os lembretes que o Life combinou no chat
 * (domain/rules/lembretesLife.ts decide quando). Faixa de ids própria
 * (960000–969999): refazer apaga só os daqui. Chamado junto com os
 * lembretes do dia (lembretesDiarios.ts), então refaz ao abrir o app, ao
 * voltar pra ele, depois de qualquer registro e quando a pausa muda.
 */
export const ID_LIFE_MIN = 960_000
export const ID_LIFE_MAX = 970_000
/** Botão ✓ "Comi" na notificação da refeição acompanhada. */
export const ACAO_REFEICAO = 'life-refeicao'
export const ACAO_COMI = 'comi'
const CHAVE_DESLIGADO = 'athoslife:lembretes-life-desligado'
/** Evento: os lembretes do Life mudaram (cartão confirmado, tela de Notificações, servidor). */
export const EVENTO_LEMBRETES_LIFE = 'athos:lembretes-life-mudaram'

const nativo = Capacitor.isNativePlatform()

export function avisarLembretesLifeMudaram(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_LEMBRETES_LIFE))
}

/** Chave geral "Lembretes do Life no chat" (fica no aparelho, como a dos lembretes do dia). */
export async function lembretesLifeDesligados(): Promise<boolean> {
  const { value } = await Preferences.get({ key: CHAVE_DESLIGADO }).catch(() => ({ value: null }))
  return value === '1'
}

export async function desligarLembretesLife(desligado: boolean): Promise<void> {
  if (desligado) await Preferences.set({ key: CHAVE_DESLIGADO, value: '1' })
  else await Preferences.remove({ key: CHAVE_DESLIGADO })
  avisarLembretesLifeMudaram()
}

let tiposRegistrados = false
async function registrarBotaoComi(m: Mensagens): Promise<void> {
  if (tiposRegistrados) return
  tiposRegistrados = true
  await LocalNotifications.registerActionTypes({
    types: [{ id: ACAO_REFEICAO, actions: [{ id: ACAO_COMI, title: m.lembretesLife.aviso.comi, foreground: true }] }],
  }).catch(() => { tiposRegistrados = false })
}

/** Id estável por lembrete + dia + aviso (o mesmo aviso não duplica ao refazer). */
function idDo(a: AvisoLife): number {
  const chave = `${a.lembrete.id}:${dataISO(a.quando)}:${a.indice}`
  let h = 0
  for (let i = 0; i < chave.length; i++) h = (h * 31 + chave.charCodeAt(i)) | 0
  return ID_LIFE_MIN + (Math.abs(h) % (ID_LIFE_MAX - ID_LIFE_MIN))
}

const ehRefeicao = (t: TipoLembreteLife): t is TipoRefeicaoLife => (TIPOS_REFEICAO_LIFE as readonly string[]).includes(t)

function textoDoAviso(m: Mensagens, a: AvisoLife): string {
  const t = m.lembretesLife.aviso
  const l = a.lembrete
  const n = a.quando.getDate() + a.indice
  if (l.tipo === 'agua') return t.agua[n % t.agua.length] ?? t.agua[0]!
  if (l.tipo === 'treino') return t.treino[n % t.treino.length] ?? t.treino[0]!
  if (l.tipo === 'livre') return t.livre(l.titulo)
  const nome = m.lembretesLife.refeicoes[l.tipo]
  return l.detalhe ? t.refeicaoCom(nome, l.detalhe, n) : t.refeicao(nome, n)
}

const ROTA: Record<TipoLembreteLife, string> = {
  agua: '/home', cafe: '/dieta', almoco: '/dieta', lanche: '/dieta', jantar: '/dieta', treino: '/treinos', livre: '/home',
}

async function cancelarTodos(): Promise<void> {
  const { notifications } = await LocalNotifications.getPending()
  const nossos = notifications.filter((n) => n.id >= ID_LIFE_MIN && n.id < ID_LIFE_MAX).map((n) => ({ id: n.id }))
  if (nossos.length) await LocalNotifications.cancel({ notifications: nossos })
}

/**
 * Refaz os avisos do Life. Devolve, por dia, os tipos que ele cobre — os
 * lembretes do dia do mesmo tipo saem nesses dias (sem aviso dobrado).
 */
export async function agendarLembretesLife(p: {
  pausadoHoje: boolean
  ultimaAgua: Date | null
  feitasHoje: ReadonlySet<string>
}): Promise<Map<string, Set<string>>> {
  if (!nativo) return new Map()
  const [lembretes, desligado] = await Promise.all([
    lembretesLifeRepository.listar().catch(() => [] as LembreteLife[]),
    lembretesLifeDesligados(),
  ])
  await cancelarTodos()
  const agora = new Date()
  const cobertos = tiposCobertosPorDia(lembretes, agora, desligado)
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return cobertos
  const avisos = planejarAvisosLife({ lembretes, agora, desligado, pausadoHoje: p.pausadoHoje, ultimaAgua: p.ultimaAgua, feitasHoje: p.feitasHoje })
  if (!avisos.length) return cobertos
  const m = mensagensAtuais()
  if (avisos.some((a) => a.lembrete.acompanhar)) await registrarBotaoComi(m)
  await LocalNotifications.schedule({
    notifications: avisos.slice(0, 40).map((a) => ({
      id: idDo(a),
      title: a.lembrete.tipo === 'livre' ? a.lembrete.titulo : m.lembretes.titulo,
      body: textoDoAviso(m, a),
      schedule: { at: a.quando, allowWhileIdle: true },
      ...(a.lembrete.acompanhar && ehRefeicao(a.lembrete.tipo) ? { actionTypeId: ACAO_REFEICAO } : {}),
      extra: {
        lembreteId: a.lembrete.id,
        tipoLembrete: a.lembrete.tipo,
        dia: dataISO(a.quando),
        rota: ROTA[a.lembrete.tipo],
        acompanhar: a.lembrete.acompanhar,
      },
    })),
  })
  return cobertos
}

/**
 * ✓ "Comi" na notificação: registra o que o Life deixou no lugar nessa
 * refeição (como o ✓ da Dieta) e tira do planejado. Nada planejado: false
 * (quem chamou abre a Dieta pra ela registrar).
 */
export async function registrarRefeicaoDoLembrete(tipo: TipoLembreteLife, dia: string): Promise<boolean> {
  if (!ehRefeicao(tipo)) return false
  const planejadas = (await planejadasRepository.doDia(dia)).filter((p) => p.tipo === tipo)
  if (!planejadas.length) return false
  const [a, mes, d] = dia.split('-').map(Number)
  const data = new Date(a!, mes! - 1, d!)
  for (const p of planejadas) {
    await itensRefeicaoRepository.adicionar({ tipo }, data, {
      nome: p.nome, quantidade: p.quantidade, calorias: p.calorias, proteina: p.proteina, carboidrato: p.carboidrato, gordura: p.gordura,
    })
  }
  await planejadasRepository.apagar(planejadas.map((p) => p.id), dia)
  avisarRegistroDoDia()
  return true
}
