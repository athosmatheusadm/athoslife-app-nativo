import { supabase } from '@data/supabase/client'
import { lerComCache, mexerNoCache } from '@data/offline/cache'
import { escrever, inserir, novoId } from '@data/offline/fila'
import { usuarioId } from '@data/offline/usuario'
import type { LembreteLife, RepeticaoLembrete, TipoLembreteLife } from '@domain/rules/lembretesLife'

/**
 * Lembretes que o Life combinou no chat (db/athoslife_lembretes_life_migration.sql).
 * Grava pela fila do aparelho (sem internet também); o aviso é agendado no
 * aparelho a partir daqui (data/notifications/lembretesLife.ts). O servidor lê
 * a tabela pro teto de 6 avisos por dia e pra saber o que ela vem ignorando.
 */
interface Row {
  id: string
  tipo: TipoLembreteLife
  titulo: string
  detalhe: string
  hora: string
  ate: string | null
  intervalo_min: number | null
  repeticao: RepeticaoLembrete
  dia: string | null
  acompanhar: boolean
  ligado: boolean
  origem: 'life' | 'pessoa'
  lote: string | null
}

const COLUNAS = 'id, tipo, titulo, detalhe, hora, ate, intervalo_min, repeticao, dia, acompanhar, ligado, origem, lote'
const CHAVE = 'lembretes-life'

const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)
const paraDominio = (r: Row): LembreteLife => ({
  id: r.id, tipo: r.tipo, titulo: r.titulo, detalhe: r.detalhe ?? '', hora: hhmm(r.hora) ?? '12:00', ate: hhmm(r.ate),
  intervaloMin: r.intervalo_min, repeticao: r.repeticao, dia: r.dia, acompanhar: r.acompanhar, ligado: r.ligado, origem: r.origem,
})

export type NovoLembrete = Omit<LembreteLife, 'id' | 'ligado' | 'origem'>

export const lembretesLifeRepository = {
  async listar(): Promise<LembreteLife[]> {
    const userId = await usuarioId()
    const rows = await lerComCache(CHAVE, async () => {
      const { data, error } = await supabase.from('life_lembretes').select(COLUNAS)
        .eq('user_id', userId).order('hora', { ascending: true }).limit(40).returns<Row[]>()
      // Tabela ainda não criada (banco antes do JS): nenhum lembrete.
      if (error) {
        if ((error as { code?: string }).code === '42P01') return []
        throw error
      }
      return data ?? []
    }, { padrao: [] })
    const hoje = new Date()
    const corte = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`
    // "Só hoje" de dias que já passaram não aparece mais (o banco limpa depois de 7 dias).
    return rows.map(paraDominio).filter((l) => l.repeticao !== 'uma_vez' || (l.dia ?? '') >= corte)
  },

  /** Grava um cartão confirmado (um lote). */
  async adicionarLote(itens: readonly NovoLembrete[]): Promise<string> {
    const userId = await usuarioId()
    const lote = novoId()
    const rows: Row[] = itens.map((l) => ({
      id: novoId(), tipo: l.tipo, titulo: l.titulo.slice(0, 60), detalhe: l.detalhe.slice(0, 120), hora: l.hora,
      ate: l.tipo === 'agua' ? l.ate : null, intervalo_min: l.tipo === 'agua' ? l.intervaloMin : null,
      repeticao: l.repeticao, dia: l.repeticao === 'uma_vez' ? l.dia : null, acompanhar: l.acompanhar,
      ligado: true, origem: 'life', lote,
    }))
    await escrever(
      inserir('life_lembretes', rows.map((r) => ({ ...r, user_id: userId }))),
      () => mexerNoCache<Row[]>(CHAVE, (atual = []) => [...atual, ...rows]),
    )
    return lote
  },

  async alternar(id: string, ligado: boolean): Promise<void> {
    await escrever({ op: 'update', tabela: 'life_lembretes', valores: { ligado }, filtros: [['id', id]] }, () =>
      mexerNoCache<Row[]>(CHAVE, (atual) => atual?.map((r) => (r.id === id ? { ...r, ligado } : r))),
    )
  },

  async apagar(id: string): Promise<void> {
    await escrever({ op: 'delete', tabela: 'life_lembretes', filtros: [['id', id]] }, () =>
      mexerNoCache<Row[]>(CHAVE, (atual) => atual?.filter((r) => r.id !== id)),
    )
  },

  /** Desfazer do chat: apaga o cartão inteiro. */
  async apagarLote(lote: string): Promise<void> {
    await escrever({ op: 'delete', tabela: 'life_lembretes', filtros: [['lote', lote]] }, () =>
      mexerNoCache<Row[]>(CHAVE, (atual) => atual?.filter((r) => r.lote !== lote)),
    )
  },

  /** Tocou na notificação (ou no ✓ dela): o servidor aprende o que ela ignora. */
  async registrarToque(t: { lembreteId: string; tipo: TipoLembreteLife; dia: string; acao: 'abriu' | 'comi' }): Promise<void> {
    const userId = await usuarioId()
    await escrever(
      inserir('life_lembretes_toques', { id: novoId(), user_id: userId, lembrete_id: t.lembreteId, tipo: t.tipo, dia: t.dia, acao: t.acao }),
      () => {},
    )
  },
}
