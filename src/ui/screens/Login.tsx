import { useState } from 'react'
import { Link } from 'react-router-dom'
import { authRepository } from '@data/repositories/authRepository'
import { googleDisponivel, LoginCancelado } from '@data/auth/googleLogin'
import { lembrarLogin, ultimoLogin, type MetodoLogin } from '@data/auth/ultimoLogin'
import { useI18n } from '@/i18n/I18nProvider'

/**
 * Tela de entrada (dono, 01/12/2026). Uma tela só pra entrar e pra criar
 * conta: ilustração de ponta a ponta (~55%), logo, "Continuar com Google" e
 * o link "Continuar com e-mail" (abre /login/email). Sem Apple: o app é só
 * da Play Store.
 *
 * Sem navegação manual pro /home: o SessionProvider recebe a sessão e o
 * RequireAnon redireciona sozinho.
 *
 * Imagem: public/assets/login-hero.png (do dono). Enquanto não existir, cai
 * no Life sobre o brilho da marca.
 */
export function Login() {
  const { m } = useI18n()
  const t = m.entrar.inicio
  const [ultimo] = useState<MetodoLogin | null>(() => ultimoLogin())
  const [heroFalhou, setHeroFalhou] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function entrarGoogle() {
    setErro(null)
    setCarregando(true)
    try {
      await authRepository.entrarComGoogle()
      lembrarLogin('google')
    } catch (e) {
      if (!(e instanceof LoginCancelado)) {
        console.warn('auth google:', e)
        setErro(t.erroGoogle)
      }
      setCarregando(false)
    }
  }

  const selo = (
    <span className="pointer-events-none absolute -top-2.5 right-3 rounded-md bg-content-hi px-2 py-0.5 text-micro font-semibold text-surface-1 shadow-sm ring-2 ring-surface-1">
      {t.ultimo}
    </span>
  )
  const botao = 'relative flex h-[52px] w-full items-center justify-center gap-3 rounded-[14px] px-4 text-base font-semibold transition-transform active:scale-[0.98] disabled:opacity-60'

  return (
    <main className="flex min-h-full flex-col bg-surface-1">
      <div className="relative h-[55svh] w-full flex-none overflow-hidden">
        {heroFalhou ? (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_45%,rgb(var(--c-brand)/0.28),transparent_65%)] pt-safe-t">
            <img src="/life/normal.webp" alt="" className="h-3/5 object-contain animate-rise" />
          </div>
        ) : (
          <img src="/assets/login-hero.png" alt="" onError={() => setHeroFalhou(true)} className="h-full w-full object-cover" />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-b from-transparent to-surface-1" aria-hidden="true" />
      </div>

      <div className="flex flex-1 flex-col px-6 pb-safe-b">
        <h1 className="-mt-4 flex items-center justify-center gap-2.5 text-3xl font-bold text-content-hi animate-rise">
          <img src="/assets/icone-app.png" alt="" className="h-10 w-10 rounded-[22%]" />
          <span>
            athos<span className="text-brand">life</span>
          </span>
        </h1>

        <div className="mt-8 flex flex-col gap-3">
          {googleDisponivel ? (
            <>
              <button type="button" disabled={carregando} onClick={() => void entrarGoogle()} className={`${botao} bg-content-hi text-surface-1`}>
                <IconeGoogle />
                {carregando ? t.entrando : t.google}
                {ultimo === 'google' && selo}
              </button>
              <Link
                to="/login/email"
                className="relative mx-auto flex min-h-12 items-center px-4 text-base font-semibold text-content-mid active:text-content-hi"
              >
                {t.email}
                {ultimo === 'email' && <span className="ml-2 rounded-md bg-content-hi px-2 py-0.5 text-micro font-semibold text-surface-1">{t.ultimo}</span>}
              </Link>
            </>
          ) : (
            <Link to="/login/email" className={`${botao} bg-content-hi text-surface-1`}>
              {t.email}
              {ultimo === 'email' && selo}
            </Link>
          )}
          {erro && <p role="alert" className="text-center text-sm font-medium text-accent-danger">{erro}</p>}
        </div>

        <footer className="mt-auto flex items-center justify-center gap-1 pb-3 pt-8 text-micro text-content-hi opacity-50">
          <Link to="/politica-de-privacidade" className="px-1 py-3">{t.politica}</Link>
          <span aria-hidden="true">·</span>
          <Link to="/termos" className="px-1 py-3">{t.termos}</Link>
        </footer>
      </div>
    </main>
  )
}

/** "G" oficial do Google (cores da marca deles, fora dos tokens de propósito). */
function IconeGoogle() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  )
}
