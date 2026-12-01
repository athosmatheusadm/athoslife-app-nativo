import { useState } from 'react'
import { Link } from 'react-router-dom'
import { authRepository } from '@data/repositories/authRepository'
import { LoginCancelado } from '@data/auth/googleLogin'
import { lembrarLogin, ultimoLogin, type MetodoLogin } from '@data/auth/ultimoLogin'
import { useI18n } from '@/i18n/I18nProvider'

/**
 * Tela de entrada (dono, 01/12/2026), igual à montagem dele: a arte dos 3
 * Lifes com o logo, "Comece do seu jeito.", "Continuar com Google" e o link
 * "Continuar com e-mail" (abre /login/email), rodapé com Termos e Política.
 * Uma tela só pra entrar e criar conta. Sem Apple: o app é só da Play Store.
 *
 * Sem navegação manual pro /home: o SessionProvider recebe a sessão e o
 * RequireAnon redireciona sozinho.
 *
 * Arte: public/assets/login-hero.webp, recorte da imagem do dono até o logo.
 * Título e frase são texto (6 idiomas), não fazem parte da imagem.
 */
export function Login() {
  const { m } = useI18n()
  const t = m.entrar.inicio
  const [ultimo] = useState<MetodoLogin | null>(() => ultimoLogin())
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
    <span className="pointer-events-none absolute -top-2.5 right-5 rounded-md bg-white px-2 py-0.5 text-micro font-semibold text-login-fundo shadow-sm ring-2 ring-login-fundo">
      {t.ultimo}
    </span>
  )
  const botao = 'relative flex h-[52px] w-full items-center justify-center gap-3 rounded-pill px-4 text-base font-semibold transition-transform active:scale-[0.98] disabled:opacity-60'

  return (
    <main className="relative flex min-h-full flex-col overflow-hidden bg-login-fundo text-white">
      {/* Brilho verde no canto de baixo, como na arte. */}
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-login-lima/15 blur-3xl" aria-hidden="true" />

      {/* Arte do dono (01/12) já com o logo ATHOSlife; termina no verde do fundo. */}
      <img
        src="/assets/login-hero.webp"
        alt="ATHOSlife"
        width={940}
        height={900}
        className="block h-auto w-full flex-none"
      />

      <div className="relative flex flex-1 flex-col px-6 pb-safe-b">
        <h1 className="mt-4 text-center text-[2rem] font-extrabold leading-tight animate-rise">
          {t.tituloAntes}{' '}
          <span className="italic text-login-lima underline decoration-login-lima decoration-[3px] underline-offset-[6px]">{t.tituloDestaque}</span>
        </h1>
        <p className="mt-3 text-center text-base text-white/70">{t.subtitulo}</p>

        <div className="mt-8 flex flex-col gap-3">
          <button type="button" disabled={carregando} onClick={() => void entrarGoogle()} className={`${botao} bg-white text-login-fundo`}>
            <IconeGoogle />
            {carregando ? t.entrando : t.google}
            {ultimo === 'google' && selo}
          </button>
          <Link to="/login/email" className="relative mx-auto flex min-h-12 items-center px-4 text-base font-semibold text-white active:text-white/70">
            {t.email}
            {ultimo === 'email' && <span className="ml-2 rounded-md bg-white px-2 py-0.5 text-micro font-semibold text-login-fundo">{t.ultimo}</span>}
          </Link>
          {erro && <p role="alert" className="text-center text-sm font-medium text-accent-danger">{erro}</p>}
        </div>

        <footer className="mt-auto pb-4 pt-8 text-center text-micro leading-5 text-white/60">
          {t.rodapeAntes}{' '}
          <Link to="/termos" className="inline-block py-1 text-login-lima">{t.termos}</Link>{' '}
          {t.rodapeE}{' '}
          <Link to="/politica-de-privacidade" className="inline-block py-1 text-login-lima">{t.politica}</Link>
          {t.rodapeDepois}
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
