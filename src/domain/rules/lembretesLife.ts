/**
 * Lembretes que o Life combinou no chat (03/12, conta knt). A pessoa confirma
 * o cartão, o app grava em life_lembretes e agenda no aparelho. Esta função só
 * calcula QUANDO avisar; quem agenda é data/notifications/lembretesLife.ts.
 *
 * Travas (regra fixa, nunca a IA):
 *  - no máximo 6 avisos do Life por dia (o push do servidor conta os daqui e
 *    respeita o mesmo teto); refeição, treino e "livre" vêm antes da água;
 *  - silêncio das 22h às 7h;
 *  - água: bebeu há pouco (45 min), o próximo aviso cai;
 *  - dia pausado: nada hoje.
 */

export type TipoLembreteLife = 'agua' | 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'treino' | 'livre'
export type RepeticaoLembrete = 'uma_vez' | 'todo_dia' | 'dias_uteis'
export const TIPOS_REFEICAO_LIFE = ['cafe', 'almoco', 'lanche', 'jantar'] as const
export type TipoRefeicaoLife = (typeof TIPOS_REFEICAO_LIFE)[number]

export interface LembreteLife {
  readonly id: string
  readonly tipo: TipoLembreteLife
  readonly titulo: string
  readonly detalhe: string
  /** "HH:MM". Água: começo da janela. */
  readonly hora: string
  /** Água: fim da janela "HH:MM". */
  readonly ate: string | null
  readonly intervaloMin: number | null
  readonly repeticao: RepeticaoLembrete
  /** AAAA-MM-DD — só quando `uma_vez`. */
  readonly dia: string | null
  readonly acompanhar: boolean
  readonly ligado: boolean
  readonly origem: 'life' | 'pessoa'
}

export const MAX_AVISOS_LIFE_DIA = 6
export const SILENCIO_FIM_MIN = 7 * 60
export const SILENCIO_INICIO_MIN = 22 * 60
/** Bebeu água há menos que isso: o aviso de água cai. */
export const AGUA_RECENTE_MIN = 45
export const DIAS_A_FRENTE_LIFE = 7
export const INTERVALOS_AGUA_LIFE: readonly number[] = [60, 90, 120]

export function minutosLife(hora: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hora ?? '')
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h > 23 || min > 59 ? null : h * 60 + min
}

export function horaLife(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function noHorarioDoLife(min: number): boolean {
  return min >= SILENCIO_FIM_MIN && min < SILENCIO_INICIO_MIN
}

/** −15/+15 do cartão: anda de 15 em 15 e nunca entra no silêncio. */
export function moverHora(hora: string, delta: number): string {
  const atual = minutosLife(hora) ?? 12 * 60
  return horaLife(Math.min(Math.max(atual + delta, SILENCIO_FIM_MIN), SILENCIO_INICIO_MIN - 15))
}

export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** O lembrete vale nesse dia? (mesma regra do banco: life_lembrete_vale) */
export function valeNoDia(l: Pick<LembreteLife, 'ligado' | 'repeticao' | 'dia'>, dia: Date): boolean {
  if (!l.ligado) return false
  if (l.repeticao === 'uma_vez') return l.dia === dataISO(dia)
  if (l.repeticao === 'dias_uteis') return dia.getDay() >= 1 && dia.getDay() <= 5
  return true
}

/** Horários (minutos do dia) de um lembrete: água repete na janela, o resto é um só. */
export function horariosDoLembrete(l: Pick<LembreteLife, 'tipo' | 'hora' | 'ate' | 'intervaloMin'>): number[] {
  const ini = minutosLife(l.hora)
  if (ini === null) return []
  if (l.tipo !== 'agua') return noHorarioDoLife(ini) ? [ini] : []
  const fim = Math.min(minutosLife(l.ate) ?? ini, SILENCIO_INICIO_MIN - 1)
  const passo = Math.max(l.intervaloMin ?? 90, 60)
  const out: number[] = []
  for (let t = Math.max(ini, SILENCIO_FIM_MIN); t <= fim && out.length < 16; t += passo) out.push(t)
  return out
}

export interface AvisoLife {
  readonly lembrete: LembreteLife
  readonly quando: Date
  /** Qual aviso do lembrete no dia (água: 0, 1, 2…) — muda a frase. */
  readonly indice: number
}

const PRIORIDADE: Record<TipoLembreteLife, number> = { cafe: 0, almoco: 0, lanche: 0, jantar: 0, treino: 1, livre: 1, agua: 2 }

export function planejarAvisosLife(p: {
  readonly lembretes: readonly LembreteLife[]
  readonly agora: Date
  /** Desligou "Lembretes do Life" em Notificações. */
  readonly desligado?: boolean
  readonly pausadoHoje?: boolean
  /** Último registro de água (qualquer dia). */
  readonly ultimaAgua?: Date | null
  /** Refeições já registradas HOJE: o aviso de hoje delas cai. */
  readonly feitasHoje?: ReadonlySet<string>
}): AvisoLife[] {
  if (p.desligado) return []
  const todos: AvisoLife[] = []
  for (let i = 0; i < DIAS_A_FRENTE_LIFE; i++) {
    const dia = new Date(p.agora.getFullYear(), p.agora.getMonth(), p.agora.getDate() + i)
    const hoje = i === 0
    if (hoje && p.pausadoHoje) continue
    const doDia: AvisoLife[] = []
    for (const l of p.lembretes) {
      if (!valeNoDia(l, dia)) continue
      if (hoje && p.feitasHoje?.has(l.tipo)) continue
      horariosDoLembrete(l).forEach((min, indice) => {
        const quando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, min)
        doDia.push({ lembrete: l, quando, indice })
      })
    }
    // Teto do dia contando também os que já tocaram hoje; refeição antes de água.
    const escolhidos = doDia
      .sort((a, b) => PRIORIDADE[a.lembrete.tipo] - PRIORIDADE[b.lembrete.tipo] || a.quando.getTime() - b.quando.getTime())
      .slice(0, MAX_AVISOS_LIFE_DIA)
    for (const a of escolhidos) {
      if (a.quando.getTime() <= p.agora.getTime() + 30_000) continue
      if (a.lembrete.tipo === 'agua' && p.ultimaAgua) {
        const desde = a.quando.getTime() - p.ultimaAgua.getTime()
        if (desde >= 0 && desde < AGUA_RECENTE_MIN * 60_000) continue
      }
      todos.push(a)
    }
  }
  return todos.sort((a, b) => a.quando.getTime() - b.quando.getTime())
}

/** Tipos com lembrete do Life em cada dia (AAAA-MM-DD) — o lembrete fixo do mesmo tipo não dobra. */
export function tiposCobertosPorDia(lembretes: readonly LembreteLife[], agora: Date, desligado = false): Map<string, Set<string>> {
  const mapa = new Map<string, Set<string>>()
  if (desligado) return mapa
  for (let i = 0; i < DIAS_A_FRENTE_LIFE; i++) {
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i)
    const tipos = new Set(lembretes.filter((l) => valeNoDia(l, dia)).map((l) => l.tipo))
    if (tipos.size) mapa.set(dataISO(dia), tipos)
  }
  return mapa
}
