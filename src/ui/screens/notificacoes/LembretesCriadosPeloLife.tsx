import { useEffect, useState } from 'react'
import { useI18n } from '@/i18n/I18nProvider'
import { lembretesLifeRepository } from '@data/repositories/lembretesLifeRepository'
import {
  avisarLembretesLifeMudaram,
  desligarLembretesLife,
  EVENTO_LEMBRETES_LIFE,
  lembretesLifeDesligados,
} from '@data/notifications/lembretesLife'
import { dataISO, type LembreteLife } from '@domain/rules/lembretesLife'
import { Cartao, Chave, Linha } from './LembretesDoDia'

/**
 * "Criados pelo Life no chat" (03/12): o que ela combinou com o Life na
 * conversa, separado dos lembretes do dia que ela mesma escolhe. Cada um liga,
 * desliga e sai; a chave geral cala todos de uma vez (fica no aparelho).
 */
export function LembretesCriadosPeloLife() {
  const { m, idioma } = useI18n()
  const t = m.lembretesLife.config
  const c = m.lembretesLife.cartao
  const [lista, setLista] = useState<LembreteLife[] | null>(null)
  const [desligado, setDesligado] = useState(false)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let vivo = true
    const ler = () => {
      void Promise.all([lembretesLifeRepository.listar(), lembretesLifeDesligados()])
        .then(([l, d]) => {
          if (!vivo) return
          setLista(l)
          setDesligado(d)
        })
        .catch(() => vivo && setLista([]))
    }
    ler()
    window.addEventListener(EVENTO_LEMBRETES_LIFE, ler)
    return () => {
      vivo = false
      window.removeEventListener(EVENTO_LEMBRETES_LIFE, ler)
    }
  }, [])

  async function mudar(fn: () => Promise<void>) {
    setErro(false)
    try {
      await fn()
      avisarLembretesLifeMudaram()
    } catch {
      setErro(true)
    }
  }

  const hoje = dataISO(new Date())
  const amanha = dataISO(new Date(Date.now() + 86_400_000))
  const repeticao = (l: LembreteLife) => {
    if (l.repeticao === 'todo_dia') return c.todoDia
    if (l.repeticao === 'dias_uteis') return c.diasUteis
    if (l.dia === hoje) return c.soHoje
    if (l.dia === amanha) return c.soAmanha
    const [, mes, d] = (l.dia ?? '').split('-')
    return c.soDia(idioma === 'en' ? `${mes}/${d}` : `${d}/${mes}`)
  }
  const sub = (l: LembreteLife) =>
    l.tipo === 'agua'
      ? `${c.aguaSub(m.lembretes.tela.intervalo(l.intervaloMin ?? 90), l.ate ?? '')} · ${repeticao(l)}`
      : `${l.hora} · ${repeticao(l)}`

  return (
    <section className="mx-5 mt-8">
      <h2 className="mb-1 text-sm font-bold text-content-hi">{t.secao}</h2>
      <p className="mb-3 text-micro text-content-low">{t.intro}</p>

      {lista === null ? (
        <div role="status" aria-label={t.carregando} className="h-16 animate-pulse rounded-2xl border border-surface-4 bg-surface-2" />
      ) : (
        <div className="space-y-2">
          <Cartao>
            <Linha
              titulo={t.geral}
              subtitulo={lista.length ? `${t.geralSub} ${c.ativosResumo(lista.filter((l) => l.ligado).length)}` : t.geralSub}
              ativo={!desligado}
              onMudar={(v) => {
                setDesligado(!v)
                void mudar(() => desligarLembretesLife(!v))
              }}
            />
          </Cartao>

          {lista.length === 0 ? (
            <p className="px-1 text-micro text-content-low">{t.vazio}</p>
          ) : (
            <Cartao>
              <ul className={`divide-y divide-surface-4 ${desligado ? 'opacity-50' : ''}`}>
                {lista.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-content-hi">{l.titulo}</span>
                      <span className="mt-0.5 block truncate text-micro text-content-low">{sub(l)}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={t.excluirAria(l.titulo)}
                      onClick={() => {
                        setLista((x) => x?.filter((y) => y.id !== l.id) ?? null)
                        void mudar(() => lembretesLifeRepository.apagar(l.id))
                      }}
                      className="min-h-11 rounded-lg px-2.5 text-micro font-semibold text-content-low active:bg-content-hi/5"
                    >
                      {t.excluir}
                    </button>
                    <Chave
                      ativo={l.ligado}
                      rotulo={l.titulo}
                      onMudar={(v) => {
                        setLista((x) => x?.map((y) => (y.id === l.id ? { ...y, ligado: v } : y)) ?? null)
                        void mudar(() => lembretesLifeRepository.alternar(l.id, v))
                      }}
                    />
                  </li>
                ))}
              </ul>
            </Cartao>
          )}

          <p className="px-1 text-micro text-content-low">{t.silencio}</p>
          {erro && <p role="alert" className="px-1 text-micro text-accent-danger">{t.erro}</p>}
        </div>
      )}
    </section>
  )
}
