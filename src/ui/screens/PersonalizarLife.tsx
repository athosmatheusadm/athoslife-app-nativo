import { useEffect, useState } from 'react'
import { CabecalhoSubpagina } from '@ui/components/CabecalhoSubpagina'
import { LifeMascote, type AcessorioLife, type CorLife } from '@ui/components/LifeMascote'
import { useSession } from '@app/SessionProvider'
import { profileRepository } from '@data/repositories/profileRepository'
import { meuNumeroFundador } from '@data/assinatura/revenuecat'
import { useI18n } from '@/i18n/I18nProvider'

/**
 * Perfil → Personalizar o Life (dono, 18/11/2026): a pessoa escolhe a cor do
 * Life (Home e o Life de cada tela). Verde pra todo mundo; amarelo e rosa
 * clarinho são o presente da lista de espera do site (escolhe UMA, fica dela;
 * quem já usava antes de 03/12 ficou com as duas); pérola e auréola pro
 * Fundador e pra conta admin. O banco confere tudo. A auréola combina com
 * qualquer cor.
 *
 * As amostras são a cor da pele do Life no motor animado (foco.html), não
 * cores de interface — por isso ficam fora dos tokens.
 */
const CORES: readonly { valor: CorLife | null; chave: 'verde' | CorLife; amostra: string; fundador?: true }[] = [
  { valor: null, chave: 'verde', amostra: '#7ED957' },
  { valor: 'amarelo', chave: 'amarelo', amostra: '#F5E6A3' },
  { valor: 'rosa', chave: 'rosa', amostra: '#F6C9D8' },
  { valor: 'perola', chave: 'perola', amostra: '#F2EEE6', fundador: true },
]

export function PersonalizarLife() {
  const { profile, refresh } = useSession()
  const t = useI18n().m.perfil.lifeVisual
  const [cor, setCor] = useState<CorLife | null>(profile?.lifeCor ?? null)
  const [acessorio, setAcessorio] = useState<AcessorioLife | null>(profile?.lifeAcessorio ?? null)
  const [ehFundador, setEhFundador] = useState(false)
  const fundador = ehFundador || Boolean(profile?.isAdmin)
  const [erro, setErro] = useState(false)
  const [cores, setCores] = useState<{ naLista: boolean; bonus: 'amarelo' | 'rosa' | 'ambas' | null }>({ naLista: false, bonus: null })
  /** Cor da lista esperando o "Escolher" (a escolha é uma só). */
  const [aEscolher, setAEscolher] = useState<'amarelo' | 'rosa' | null>(null)
  const [escolhendo, setEscolhendo] = useState(false)

  useEffect(() => {
    void meuNumeroFundador().then((n) => setEhFundador(n !== null)).catch(() => setEhFundador(false))
    void profileRepository.minhasCoresLife().then((c) => {
      setCores(c)
      // Skin escolhida no site acabou de ser entregue (conta que já existia): o Life já veste ela.
      if ((c.bonus === 'amarelo' || c.bonus === 'rosa') && profile?.lifeCor == null) {
        setCor(c.bonus)
        void refresh()
      }
    })
  }, [])

  const admin = Boolean(profile?.isAdmin)
  const ehBonus = (c: CorLife | null): c is 'amarelo' | 'rosa' => c === 'amarelo' || c === 'rosa'
  const liberada = (c: CorLife | null) => {
    if (c === null) return true
    if (c === 'perola') return fundador
    return admin || cores.bonus === 'ambas' || cores.bonus === c || cor === c
  }
  const podeEscolher = cores.naLista && cores.bonus === null && !admin

  async function confirmarEscolha() {
    if (!aEscolher || escolhendo) return
    setEscolhendo(true)
    setErro(false)
    const r = await profileRepository.escolherCorBonus(aEscolher)
    setEscolhendo(false)
    if (r === 'ok') {
      setCores((c) => ({ ...c, bonus: aEscolher }))
      setCor(aEscolher)
      setAEscolher(null)
      await refresh()
      return
    }
    setAEscolher(null)
    if (r === 'ja_escolheu' || r === 'fora_da_lista') setCores(await profileRepository.minhasCoresLife())
    else setErro(true)
  }

  async function salvar(novaCor: CorLife | null, novoAcessorio: AcessorioLife | null) {
    const antes = { cor, acessorio }
    setCor(novaCor)
    setAcessorio(novoAcessorio)
    setErro(false)
    try {
      await profileRepository.atualizarVisualLife(novaCor, novoAcessorio)
      await refresh()
    } catch {
      setCor(antes.cor)
      setAcessorio(antes.acessorio)
      setErro(true)
    }
  }

  const opcao = (ativo: boolean) =>
    `flex min-h-16 flex-1 flex-col items-center justify-center rounded-xl border px-1 text-sm font-semibold transition-colors active:scale-[0.98] disabled:opacity-40 ${
      ativo ? 'border-brand bg-brand/10 text-brand' : 'border-surface-4 text-content-mid'
    }`

  return (
    <main className="pb-24 pt-safe-t">
      <CabecalhoSubpagina titulo={t.titulo} />

      <section className="flex flex-col items-center px-5 pt-2 text-center">
        <LifeMascote humor="normal" cor={cor ?? undefined} acessorio={acessorio ?? undefined} alt="" className="h-40" />
        <p className="mt-3 text-sm text-content-low">{t.intro}</p>
      </section>

      <section className="mx-5 mt-6">
        <h2 className="mb-2 text-sm font-bold text-content-hi">{t.cor}</h2>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t.cor}>
          {CORES.map((op) => (
            <button
              key={op.chave}
              type="button"
              role="radio"
              aria-checked={cor === op.valor}
              disabled={!liberada(op.valor) && !(podeEscolher && ehBonus(op.valor))}
              onClick={() => {
                if (!liberada(op.valor) && ehBonus(op.valor)) setAEscolher(op.valor)
                else void salvar(op.valor, acessorio)
              }}
              className={opcao(cor === op.valor)}
            >
              <span className="h-6 w-6 rounded-full border border-content-dim/40" style={{ backgroundColor: op.amostra }} aria-hidden="true" />
              <span className="mt-1 block text-micro">{t.cores[op.chave]}</span>
            </button>
          ))}
        </div>
        {aEscolher ? (
          <div className="mt-3 rounded-xl border border-brand/40 bg-surface-2 p-3.5">
            <p className="text-sm text-content-mid">{t.escolhaUma(t.cores[aEscolher])}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={escolhendo}
                onClick={() => void confirmarEscolha()}
                className="min-h-11 flex-1 rounded-xl bg-brand text-sm font-bold text-brand-ink active:scale-[0.98] disabled:opacity-50"
              >
                {t.escolher(t.cores[aEscolher])}
              </button>
              <button
                type="button"
                disabled={escolhendo}
                onClick={() => setAEscolher(null)}
                className="min-h-11 rounded-xl border border-surface-4 px-4 text-sm font-semibold text-content-mid disabled:opacity-50"
              >
                {t.agoraNao}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-micro text-content-low">
            {podeEscolher
              ? t.presenteLista
              : cores.bonus === 'amarelo' || cores.bonus === 'rosa'
                ? t.suaCor(t.cores[cores.bonus])
                : cores.bonus === 'ambas' || admin
                  ? ''
                  : t.soLista}
          </p>
        )}
      </section>

      <section className="mx-5 mt-6">
        <h2 className="mb-2 text-sm font-bold text-content-hi">{t.acessorio}</h2>
        <div className="flex gap-2" role="radiogroup" aria-label={t.acessorio}>
          <button type="button" role="radio" aria-checked={acessorio === null} onClick={() => void salvar(cor, null)} className={opcao(acessorio === null)}>
            <span className="block text-micro">{t.nenhum}</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={acessorio === 'aureola'}
            disabled={!fundador}
            onClick={() => void salvar(cor, 'aureola')}
            className={opcao(acessorio === 'aureola')}
          >
            <span className="block text-micro">{t.aureola}</span>
          </button>
        </div>
        {!fundador && <p className="mt-2 text-micro text-content-low">{t.soFundador}</p>}
        {erro && <p role="alert" className="mt-2 text-micro text-accent-danger">{t.erro}</p>}
      </section>
    </main>
  )
}
