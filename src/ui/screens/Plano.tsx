import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '@app/SessionProvider'
import { diasRestantesTrial, temAcessoPremium } from '@domain/rules/access'
import {
  assinar,
  carregarPlanos,
  ErroAssinatura,
  gerenciarAssinatura,
  lojaDisponivel,
  meuNumeroFundador,
  restaurar,
  vagasFundador,
  type PlanoLoja,
  type ResultadoSync,
} from '@data/assinatura/revenuecat'
import { CabecalhoSubpagina } from '@ui/components/CabecalhoSubpagina'
import { avisar, vibrar } from '@ui/feedback'
import { useI18n } from '@/i18n/I18nProvider'

/**
 * Sub-página "Plano" do Perfil — status real (plano atual, contagem do
 * trial) e, quando a loja está configurada (RevenueCat com produtos), os
 * botões de assinar/restaurar. Sem loja (web, ou sem VITE_RC_GOOGLE_KEY, ou
 * sem produtos no RevenueCat) continua o aviso de "em breve" — mostrar um
 * botão que não compra nada seria fingir uma feature pronta.
 */
export function Plano() {
  const { profile, statusTeste, refresh } = useSession()
  const { m } = useI18n()
  const t = m.perfil.plano
  const [planos, setPlanos] = useState<PlanoLoja[]>([])
  const [vagas, setVagas] = useState<number | null>(null)
  const [fundador, setFundador] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!lojaDisponivel()) return
    let ativo = true
    void Promise.all([carregarPlanos(), vagasFundador(), meuNumeroFundador()]).then(([p, v, f]) => {
      if (!ativo) return
      setPlanos(p)
      setVagas(v)
      setFundador(f)
    })
    return () => {
      ativo = false
    }
  }, [profile?.plano])

  if (!profile) return null

  const premium = temAcessoPremium(profile)
  const dias = diasRestantesTrial(profile)
  const nomePlano = t.nomes[profile.plano] ?? profile.plano
  const aviso = statusTeste && statusTeste in t.avisos ? t.avisos[statusTeste as keyof typeof t.avisos] : null
  const pago = profile.plano === 'premium' || profile.plano === 'fundador'
  const vende = planos.length > 0 && !pago && profile.plano !== 'vip' && profile.plano !== 'vitalicio'

  // Quanto o anual sai mais barato que 12 mensais (preço da loja, na moeda da pessoa).
  const precoDe = (id: PlanoLoja['plano']) => planos.find((p) => p.plano === id)?.pacote.product.price ?? 0
  const economia = precoDe('mensal') > 0 && precoDe('anual') > 0 ? Math.round((1 - precoDe('anual') / (precoDe('mensal') * 12)) * 100) : 0

  async function executar(acao: () => Promise<ResultadoSync>, ok: string) {
    if (ocupado) return
    setOcupado(true)
    try {
      const r = await acao()
      if (r.direito.fundador_numero) setFundador(r.direito.fundador_numero)
      await refresh()
      vibrar.sucesso()
      avisar.ok(ok)
    } catch (e) {
      const codigo = e instanceof ErroAssinatura ? e.codigo : 'generico'
      if (codigo !== 'cancelado') avisar.erro(t.loja.erros[codigo])
    } finally {
      setOcupado(false)
    }
  }

  return (
    <main className="pb-24 pt-safe-t">
      <CabecalhoSubpagina titulo={t.titulo} />

      {/* Arte do dono (01/12): os 3 Lifes nos arcos. Clara de propósito (o app
          também tem modo claro); no escuro vira um cartão-janela. */}
      <section className="mx-5 mt-1">
        <img
          src="/assets/planos-lifes.webp"
          alt=""
          width={1200}
          height={600}
          className="block aspect-[2/1] w-full rounded-2xl object-cover"
        />
        <h2 className="mt-4 text-center text-2xl font-extrabold leading-tight text-content-hi">{t.comparativo.heroTitulo}</h2>
        <p className="mt-1 text-center text-sm text-content-mid">{t.comparativo.heroSub}</p>
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-brand/60" aria-hidden="true" />
      </section>

      <section className="mx-5 mt-2 rounded-2xl border border-brand/30 bg-gradient-to-br from-brand/[0.12] to-transparent p-5">
        <p className="text-micro font-bold uppercase tracking-wide text-brand">{t.seuPlano}</p>
        <p className="mt-1 text-2xl font-extrabold text-content-hi">{nomePlano}</p>
        {pago && fundador !== null && (
          <p className="mt-1 text-sm font-semibold text-brand">{t.loja.fundadorNumero(fundador)}</p>
        )}
        {profile.plano === 'trial' && dias !== null && (
          <p className="mt-1 text-sm text-content-low">{t.diasRestantes(dias)}</p>
        )}
        {!premium && (
          <p className="mt-1 text-sm text-content-low">{t.limitado}</p>
        )}
        {!premium && aviso && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-micro text-content-mid">{aviso}</p>}
      </section>

      {/* Paywall (dono, 28/11; estilo da imagem dele em 01/12): o que muda do
          grátis pro Premium, com os números reais das cotas (limite_ia no
          banco). Um cartão por benefício, Premium em destaque. */}
      <section className="mx-5 mt-5">
        <h2 className="mb-2 text-sm font-bold text-content-hi">{t.comparativo.titulo}</h2>
        <ul className="space-y-2">
          {t.comparativo.linhas.map((l, i) => (
            <li key={l.o} className="flex items-stretch gap-2 rounded-2xl border border-surface-4 bg-surface-2 p-2 pl-3">
              <span className="flex w-7 flex-none items-center text-brand">{ICONES_BENEFICIO[i] ?? null}</span>
              <span className="min-w-0 flex-1 self-center py-1">
                <span className="block text-sm font-bold leading-snug text-content-hi">{l.o}</span>
                <span className="mt-0.5 block text-micro text-content-low">{l.d}</span>
              </span>
              <Celula rotulo={t.comparativo.gratis} valor={l.gratis} unidade={l.gratisUn} destaque={false} />
              <Celula rotulo={t.comparativo.premium} valor={l.premium} unidade={l.premiumUn} destaque />
            </li>
          ))}
        </ul>
      </section>

      {vende && (
        <section className="mx-5 mt-6 space-y-3">
          {/* Fundador vale no mensal e no anual (dono, 15/11): as vagas ficam acima dos dois. */}
          {vagas !== null && vagas > 0 && (
            <p className="px-1 text-sm font-semibold text-brand">{t.loja.vagasFundador(vagas)}</p>
          )}
          {planos.map((p) => (
            <button
              key={p.plano}
              type="button"
              disabled={ocupado}
              onClick={() => void executar(() => assinar(p), t.loja.sucesso)}
              className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-surface-4 bg-surface-2 px-4 py-3 text-left active:scale-[0.98] disabled:opacity-60"
            >
              <span>
                <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-content-hi">
                  {p.plano === 'anual' ? t.loja.anual : t.loja.mensal}
                  {p.plano === 'anual' && economia > 0 && (
                    <span className="rounded-pill bg-brand/15 px-2 py-0.5 text-micro font-bold text-brand">{t.loja.economia(economia)}</span>
                  )}
                </span>
                <span className="mt-0.5 block text-micro text-content-low">
                  {p.plano === 'anual' ? t.loja.porAno(p.preco) : t.loja.porMes(p.preco)}
                </span>
              </span>
              <span className="flex-none rounded-pill bg-brand px-4 py-2 text-sm font-bold text-brand-ink">{t.loja.assinar}</span>
            </button>
          ))}
          {/* A Play pede: renovação automática, como cancelar e os termos perto do botão. */}
          <p className="px-1 text-micro leading-relaxed text-content-low">{t.loja.renovacao}</p>
          <p className="flex flex-wrap gap-x-4 px-1 text-micro">
            <Link to="/termos" className="flex min-h-11 items-center text-brand underline underline-offset-2">{m.perfil.sobre.termos}</Link>
            <Link to="/politica-de-privacidade" className="flex min-h-11 items-center text-brand underline underline-offset-2">{m.perfil.sobre.politica}</Link>
          </p>
        </section>
      )}

      {planos.length > 0 && (
        <div className="mx-5 mt-4 flex flex-col items-center gap-1">
          {pago && (
            <button type="button" onClick={() => void gerenciarAssinatura()} className="min-h-11 text-sm font-semibold text-brand">
              {t.loja.gerenciar}
            </button>
          )}
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void executar(restaurar, t.loja.restaurado)}
            className="min-h-11 text-sm text-content-low disabled:opacity-60"
          >
            {t.loja.restaurar}
          </button>
        </div>
      )}

      {!premium && planos.length === 0 && (
        <p className="mx-5 mt-6 rounded-xl border border-surface-4 bg-surface-2 p-3.5 text-micro text-content-low">{t.emBreve}</p>
      )}
    </main>
  )
}

/** Uma coluna do comparativo: rótulo do plano, valor grande e a unidade. */
function Celula(props: { rotulo: string; valor: string; unidade: string; destaque: boolean }) {
  const curto = props.valor.length <= 3
  return (
    <span
      className={`flex w-[4.25rem] flex-none flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center ${
        props.destaque ? 'bg-brand/15 text-content-hi' : 'bg-surface-3 text-content-mid'
      }`}
    >
      <span className={`text-micro font-semibold ${props.destaque ? 'text-brand' : 'text-content-low'}`}>{props.rotulo}</span>
      <span className={`font-extrabold leading-tight ${curto ? 'text-xl' : 'text-sm'}`}>{props.valor}</span>
      {props.unidade && <span className="text-micro leading-tight">{props.unidade}</span>}
    </span>
  )
}

/** Ícones de traço (Lucide, ISC), na ordem das linhas do comparativo. */
const ic = (filhos: React.ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {filhos}
  </svg>
)
const ICONES_BENEFICIO = [
  ic(<><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /><path d="M8 12h.01" /><path d="M12 12h.01" /><path d="M16 12h.01" /></>),
  ic(<><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></>),
  ic(<><path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" /><path d="M6 17h12" /></>),
  ic(<><path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" /><path d="M10 2c1 .5 2 2 2 5" /></>),
  ic(<><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>),
  ic(<><path d="M14.4 14.4 9.6 9.6" /><path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" /><path d="m21.5 21.5-1.4-1.4" /><path d="M3.9 3.9 2.5 2.5" /><path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" /></>),
  ic(<><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></>),
]
