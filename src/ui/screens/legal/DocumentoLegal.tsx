import { useNavigate } from 'react-router-dom'
import { useI18n } from '@/i18n/I18nProvider'
import { POLITICA, TERMOS } from './documentos'

// Site do Athos Life: privacidade e exclusão de conta em pt-BR (LGPD), pt-PT e
// es (RGPD) e en (GDPR/EUA). O app manda o idioma escolhido; fr/hi caem no en.
const SITE = 'https://athoslife.higgsfield.app'
const IDIOMA_SITE: Record<string, string> = { 'pt-BR': 'pt-BR', 'pt-PT': 'pt-PT', en: 'en', es: 'es' }
export const linkDoSite = (caminho: '/privacidade' | '/excluir-conta', idioma: string) =>
  `${SITE}${caminho}?lang=${IDIOMA_SITE[idioma] ?? 'en'}`

/**
 * Termos / Política dentro do app — rota pública (abre do Consentimento,
 * antes de qualquer aceite, e do Perfil > Sobre).
 */
export function DocumentoLegal({ tipo }: { tipo: 'termos' | 'politica' }) {
  const { idioma, m } = useI18n()
  const navigate = useNavigate()
  const doc = (tipo === 'termos' ? TERMOS : POLITICA)[idioma]

  return (
    <main className="min-h-full bg-surface-1 pt-safe-t">
      <div className="mx-auto max-w-[640px] animate-rise px-5 pb-10 pt-4">
        <button type="button" onClick={() => navigate(-1)} className="-ml-2 min-h-11 px-2 text-sm text-content-low active:text-content-hi">
          ← {m.comum.voltar}
        </button>
        <h1 className="mt-2 text-2xl font-extrabold text-content-hi">{doc.titulo}</h1>
        <p className="mt-1 text-micro text-content-low">{doc.atualizado}</p>
        {tipo === 'politica' && (
          <button
            type="button"
            onClick={() => window.open(linkDoSite('/privacidade', idioma), '_system')}
            className="mt-3 min-h-11 text-left text-sm text-brand underline underline-offset-2"
          >
            {m.perfil.sobre.noSite}
          </button>
        )}
        {doc.secoes.map((s) => (
          <section key={s.titulo} className="mt-6">
            <h2 className="text-base font-bold text-content-hi">{s.titulo}</h2>
            {s.paragrafos.map((p) => (
              <p key={p} className="mt-2 text-sm leading-relaxed text-content-mid">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
    </main>
  )
}
