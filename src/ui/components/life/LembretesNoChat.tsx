import { useRef, useState } from 'react'
import type { AcaoLife, LembretePropostoLife } from '@data/ai/aiProxy'
import { lembretesLifeRepository } from '@data/repositories/lembretesLifeRepository'
import { planejadasRepository } from '@data/repositories/planejadasRepository'
import { avisarLembretesLifeMudaram } from '@data/notifications/lembretesLife'
import { nativo, pedirPermissaoLembretes } from '@data/notifications/lembretesDiarios'
import { avisarRegistroDoDia } from '@data/registroDoDia'
import { escalarMacros } from '@domain/rules/foodReconciliation'
import {
  dataISO,
  horaLife,
  INTERVALOS_AGUA_LIFE,
  minutosLife,
  moverHora,
  noHorarioDoLife,
  SILENCIO_FIM_MIN,
  SILENCIO_INICIO_MIN,
  type RepeticaoLembrete,
} from '@domain/rules/lembretesLife'
import { useFecharNoVoltar } from '@app/voltarAndroid'
import { useI18n } from '@/i18n/I18nProvider'

type AcaoLembretes = Extract<AcaoLife, { tipo: 'lembretes_propostos' }>
type Estado = 'conferir' | 'salvando' | 'feito' | 'desfazendo' | 'desfeito' | 'recusado'
const REPETICOES: readonly RepeticaoLembrete[] = ['uma_vez', 'todo_dia', 'dias_uteis']
const HORA_MIN = horaLife(SILENCIO_FIM_MIN)
const HORA_MAX = horaLife(SILENCIO_INICIO_MIN - 15)

/** Hora digitada no seletor do sistema → dentro do horário do Life (7h–21h45). */
const dentroDoLife = (h: string) => moverHora(h, 0)

/**
 * Cartão "Lembretes de hoje" (03/12, modelo do dono): o Life propõe, a pessoa
 * ajusta (tocar abre a folha com o seletor de hora do sistema, −15/+15,
 * repetição, intervalo da água e "acompanhar refeição") e confirma. Só então
 * grava em life_lembretes (e a comida dita em refeicoes_planejadas) e agenda.
 * Depois de confirmar, fica com "Ativos" e o Desfazer.
 */
export function LembretesNoChat(props: {
  acao: AcaoLembretes
  onPronto: (texto: string) => void
  onDesfeito: (texto: string) => void
  onCancelar: (texto: string) => void
}) {
  const { m, idioma } = useI18n()
  const t = m.lembretesLife.cartao
  const [itens, setItens] = useState<LembretePropostoLife[]>(() => props.acao.lembretes)
  const [estado, setEstado] = useState<Estado>('conferir')
  const [editando, setEditando] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const lotes = useRef<{ lembretes: string | null; comida: string | null; dias: string[] }>({ lembretes: null, comida: null, dias: [] })

  const hoje = dataISO(new Date())
  const amanha = dataISO(new Date(Date.now() + 86_400_000))
  const diaCurto = (dia: string) => {
    const [, mes, d] = dia.split('-')
    return idioma === 'en' ? `${mes}/${d}` : `${d}/${mes}`
  }
  const rotuloRepeticao = (l: LembretePropostoLife) =>
    l.repeticao === 'todo_dia' ? t.todoDia
      : l.repeticao === 'dias_uteis' ? t.diasUteis
      : l.dia === hoje ? t.soHoje : l.dia === amanha ? t.soAmanha : t.soDia(diaCurto(l.dia))
  const linhaDetalhe = (l: LembretePropostoLife) => {
    if (l.tipo === 'agua') return `${t.aguaSub(m.lembretes.tela.intervalo(l.intervaloMin ?? 90), l.ate ?? '')} · ${rotuloRepeticao(l)}`
    const base = l.podeAcompanhar && !l.acompanhar ? t.soLembrete : l.detalhe || (l.aprendido ? t.noSeuHorario : '')
    return base ? `${base} · ${rotuloRepeticao(l)}` : rotuloRepeticao(l)
  }
  const diasDoCartao = new Set(itens.map((l) => l.dia))
  const titulo = diasDoCartao.size === 1 && diasDoCartao.has(hoje) ? t.tituloHoje
    : diasDoCartao.size === 1 && diasDoCartao.has(amanha) ? t.tituloAmanha : t.titulo
  const ativo = estado === 'feito' || estado === 'desfazendo'
  const mudar = (chave: string, novo: Partial<LembretePropostoLife>) =>
    setItens((l) => l.map((x) => (x.chave === chave ? { ...x, ...novo } : x)))

  async function confirmar() {
    if (estado !== 'conferir' || !itens.length) return
    setEstado('salvando')
    setErro(false)
    try {
      // Comida dita no pedido + "acompanhar": deixa a refeição no lugar (aparece apagadinha na Dieta).
      const comida = itens.filter((l) => l.acompanhar && l.planejar?.length && l.tipo !== 'agua' && l.tipo !== 'treino' && l.tipo !== 'livre')
      if (comida.length) {
        const linhas = comida.flatMap((l) => (l.planejar ?? []).map((i) => ({
          data: l.dia,
          tipo: l.tipo as 'cafe' | 'almoco' | 'lanche' | 'jantar',
          nome: i.nome,
          quantidade: `${i.gramas} g`,
          ...escalarMacros({ id: i.alimentoId, nome: i.nome, porcaoG: i.porcaoG, calorias: i.calorias, proteina: i.proteina, carboidrato: i.carboidrato, gordura: i.gordura, categoria: null }, i.gramas),
        })))
        lotes.current.comida = await planejadasRepository.adicionarLote(linhas)
        lotes.current.dias = [...new Set(comida.map((l) => l.dia))]
        avisarRegistroDoDia()
      }
      lotes.current.lembretes = await lembretesLifeRepository.adicionarLote(itens.map((l) => ({
        tipo: l.tipo, titulo: l.titulo, detalhe: l.acompanhar ? l.detalhe : '', hora: l.hora, ate: l.ate, intervaloMin: l.intervaloMin,
        repeticao: l.repeticao, dia: l.dia, acompanhar: l.acompanhar,
      })))
      const permitido = !nativo || (await pedirPermissaoLembretes().catch(() => false))
      avisarLembretesLifeMudaram()
      setEstado('feito')
      const primeira = [...itens].sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora))[0]!
      props.onPronto(permitido ? t.pronto(primeira.hora) : t.semPermissao)
    } catch {
      setErro(true)
      setEstado('conferir')
    }
  }

  async function desfazer() {
    if (estado !== 'feito' || !lotes.current.lembretes) return
    setEstado('desfazendo')
    try {
      await lembretesLifeRepository.apagarLote(lotes.current.lembretes)
      if (lotes.current.comida) {
        await planejadasRepository.apagarLote(lotes.current.comida, lotes.current.dias)
        avisarRegistroDoDia()
      }
      avisarLembretesLifeMudaram()
      setEstado('desfeito')
      props.onDesfeito(t.desfeito)
    } catch {
      setEstado('feito')
      setErro(true)
    }
  }

  if (estado === 'desfeito' || estado === 'recusado') return null
  const emEdicao = itens.find((l) => l.chave === editando) ?? null

  return (
    <div className="max-w-[92%] rounded-2xl border border-surface-4 bg-surface-2 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconeSino />
          <p className="text-sm font-bold text-content-hi">{titulo}</p>
        </div>
        <span className={`rounded-pill px-2.5 py-1 text-micro font-semibold ${ativo ? 'bg-brand text-brand-ink' : 'bg-surface-4 text-content-mid'}`}>
          {ativo ? t.ativos : t.faltaOk}
        </span>
      </div>

      <ul className="mt-2.5 space-y-2">
        {itens.map((l) => (
          <li key={l.chave}>
            <button
              type="button"
              disabled={estado !== 'conferir'}
              onClick={() => setEditando(l.chave)}
              aria-label={t.ajustar(l.titulo)}
              className="flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-surface-4 bg-surface-3 px-3 py-2.5 text-left active:scale-[0.99] disabled:active:scale-100"
            >
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-brand/10">
                <IconeTipo tipo={l.tipo} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-content-hi">{l.titulo}</span>
                <span className="block truncate text-micro text-content-low">{linhaDetalhe(l)}</span>
              </span>
              <span className={`flex-none text-xl font-bold tabular-nums ${ativo ? 'text-brand' : 'text-content-hi'}`}>{l.hora}</span>
            </button>
          </li>
        ))}
      </ul>

      {erro && <p role="alert" className="mt-2 text-micro text-accent-danger">{t.falhou}</p>}

      {ativo ? (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={estado === 'desfazendo'}
            onClick={() => void desfazer()}
            className="min-h-11 rounded-xl border border-surface-4 px-4 text-sm font-semibold text-content-mid active:bg-content-hi/5 disabled:opacity-50"
          >
            {t.desfazer}
          </button>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={estado === 'salvando'}
            onClick={() => void confirmar()}
            className="min-h-12 flex-1 rounded-xl bg-brand text-[15px] font-bold text-brand-ink active:scale-[0.98] disabled:opacity-50"
          >
            {t.confirmar}
          </button>
          <button
            type="button"
            disabled={estado === 'salvando'}
            onClick={() => {
              setEstado('recusado')
              props.onCancelar(t.recusado)
            }}
            className="min-h-12 rounded-xl border border-surface-4 px-4 text-sm font-semibold text-content-mid active:bg-content-hi/5 disabled:opacity-50"
          >
            {t.agoraNao}
          </button>
        </div>
      )}

      {emEdicao && (
        <FolhaAjuste
          item={emEdicao}
          onMudar={(novo) => mudar(emEdicao.chave, novo)}
          onFechar={() => setEditando(null)}
          rotuloRepeticao={(r) => rotuloRepeticao({ ...emEdicao, repeticao: r })}
        />
      )}
    </div>
  )
}

function FolhaAjuste(props: {
  item: LembretePropostoLife
  onMudar: (novo: Partial<LembretePropostoLife>) => void
  onFechar: () => void
  rotuloRepeticao: (r: RepeticaoLembrete) => string
}) {
  const { m } = useI18n()
  const t = m.lembretesLife.cartao
  const l = props.item
  useFecharNoVoltar(true, props.onFechar)
  const refeicao = l.tipo !== 'agua' && l.tipo !== 'treino' && l.tipo !== 'livre'
  const fora = !noHorarioDoLife(minutosLife(l.hora) ?? 0)

  return (
    <div className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/55" role="dialog" aria-modal="true" aria-label={t.ajustar(l.titulo)}>
      <button type="button" aria-label={t.fechar} onClick={props.onFechar} className="flex-1" />
      <div className="space-y-4 rounded-t-[28px] border-t border-surface-4 bg-surface-2 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3">
        <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-surface-4" />
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold text-content-hi">{l.titulo}</p>
          <p className="text-micro text-content-low">{l.tipo === 'agua' ? t.comecaAs : t.horario}</p>
        </div>

        <div className="flex items-center gap-2">
          <BotaoPasso rotulo={t.menos15} aria={t.menos15Aria} onClick={() => props.onMudar({ hora: moverHora(l.hora, -15) })} />
          <CampoHoraGrande valor={l.hora} rotulo={l.tipo === 'agua' ? t.comecaAs : t.horario} onMudar={(h) => props.onMudar({ hora: dentroDoLife(h) })} />
          <BotaoPasso rotulo={t.mais15} aria={t.mais15Aria} onClick={() => props.onMudar({ hora: moverHora(l.hora, 15) })} />
        </div>

        {l.tipo === 'agua' && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-micro font-semibold text-content-low">{t.ate}</span>
              <input
                type="time"
                min={HORA_MIN}
                max={HORA_MAX}
                value={l.ate ?? ''}
                onChange={(e) => {
                  const v = e.target.value
                  if (!v) return
                  const fim = dentroDoLife(v)
                  // Fim antes do começo: empurra pra 1 h depois.
                  props.onMudar({ ate: (minutosLife(fim) ?? 0) > (minutosLife(l.hora) ?? 0) ? fim : moverHora(l.hora, 60) })
                }}
                className="min-h-11 rounded-lg border border-surface-4 bg-surface-3 px-2 text-base text-content-hi"
              />
            </div>
            <Chips
              titulo={t.aCada}
              opcoes={INTERVALOS_AGUA_LIFE.map((min) => ({ valor: String(min), rotulo: m.lembretes.tela.intervalo(min) }))}
              ativo={String(l.intervaloMin ?? 90)}
              onEscolher={(v) => props.onMudar({ intervaloMin: Number(v) })}
            />
          </>
        )}

        <Chips
          titulo={t.repetir}
          opcoes={REPETICOES.map((r) => ({ valor: r, rotulo: props.rotuloRepeticao(r) }))}
          ativo={l.repeticao}
          onEscolher={(v) => props.onMudar({ repeticao: v as RepeticaoLembrete })}
        />

        {refeicao && l.podeAcompanhar && (
          <button
            type="button"
            role="switch"
            aria-checked={l.acompanhar}
            onClick={() => props.onMudar({ acompanhar: !l.acompanhar })}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-surface-4 bg-surface-3 px-3 py-2 text-left"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-content-hi">{t.acompanhar}</span>
              <span className="block truncate text-micro text-content-low">{l.acompanhar ? l.detalhe || t.acompanharSub : t.acompanharOff}</span>
            </span>
            <span aria-hidden="true" className={`relative h-7 w-[46px] flex-none rounded-full transition-colors ${l.acompanhar ? 'bg-brand' : 'bg-surface-4'}`}>
              <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-transform ${l.acompanhar ? 'translate-x-[21px]' : 'translate-x-[3px]'}`} />
            </span>
          </button>
        )}

        <p className={`text-micro ${fora ? 'text-accent-gold' : 'text-content-low'}`}>{t.silencio} {t.teto}</p>

        <button
          type="button"
          onClick={props.onFechar}
          className="min-h-[50px] w-full rounded-xl bg-brand text-[15px] font-bold text-brand-ink active:scale-[0.98]"
        >
          {t.salvar}
        </button>
      </div>
    </div>
  )
}

/** Horário grande; tocar abre o seletor de hora do próprio sistema (sem roda nossa). */
function CampoHoraGrande(props: { valor: string; rotulo: string; onMudar: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <label className="relative flex min-h-16 flex-1 items-center justify-center rounded-2xl border border-brand/40 bg-surface-3">
      <span className="sr-only">{props.rotulo}</span>
      <input
        ref={ref}
        type="time"
        min={HORA_MIN}
        max={HORA_MAX}
        value={props.valor}
        onClick={() => {
          try {
            ref.current?.showPicker?.()
          } catch {
            /* WebView antigo: o toque no campo já abre o seletor */
          }
        }}
        onChange={(e) => e.target.value && props.onMudar(e.target.value)}
        className="w-full bg-transparent text-center text-3xl font-bold tabular-nums text-content-hi [color-scheme:dark] focus:outline-none"
      />
    </label>
  )
}

function BotaoPasso(props: { rotulo: string; aria: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={props.aria}
      onClick={props.onClick}
      className="flex h-16 w-14 flex-none items-center justify-center rounded-2xl border border-surface-4 text-sm font-bold text-content-mid active:scale-95"
    >
      {props.rotulo}
    </button>
  )
}

function Chips(props: { titulo: string; opcoes: { valor: string; rotulo: string }[]; ativo: string; onEscolher: (v: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-micro font-semibold text-content-low">{props.titulo}</p>
      <div className="flex gap-2">
        {props.opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={props.ativo === o.valor}
            onClick={() => props.onEscolher(o.valor)}
            className={`min-h-11 flex-1 rounded-xl border px-1 text-[13px] font-semibold active:scale-95 ${
              props.ativo === o.valor ? 'border-brand bg-brand/10 text-brand' : 'border-surface-4 text-content-mid'
            }`}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  )
}

function IconeSino() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  )
}

function IconeTipo(props: { tipo: LembretePropostoLife['tipo'] }) {
  const comum = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  if (props.tipo === 'agua') {
    return <svg {...comum} className="text-accent-water"><path d="M12 2.7s6 6.3 6 11.3a6 6 0 0 1-12 0c0-5 6-11.3 6-11.3z" /></svg>
  }
  if (props.tipo === 'treino') {
    return <svg {...comum} className="text-accent-energy"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11" /></svg>
  }
  if (props.tipo === 'livre') {
    return <svg {...comum} className="text-brand"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  }
  return (
    <svg {...comum} className="text-brand">
      <path d="M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2" />
      <path d="M6 2v20" />
      <path d="M19 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" />
    </svg>
  )
}
