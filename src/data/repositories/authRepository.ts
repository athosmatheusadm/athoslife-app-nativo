import { esquecerPush } from '@data/notifications/pushLife'
import { supabase } from '@data/supabase/client'
import { apagarPorPrefixo } from '@data/offline/armazem'
import { ehFalhaDeRede, valeTentarRede } from '@data/offline/conexao'
import { usuarioAtualSincrono } from '@data/offline/usuario'
import { entrarGoogleNativo } from '@data/auth/googleLogin'

/**
 * Único ponto do app que conhece `supabase.auth`.
 * Login e logout passam sempre por aqui — a UI nunca chama o cliente direto.
 */
export const authRepository = {
  async entrar(email: string, senha: string): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) throw error
  },

  /**
   * Entrar ou criar conta com Google (01/12). O seletor de contas do Android
   * devolve um idToken; o Supabase confere e abre a sessão (conta nova é
   * criada na hora). O nonce cru vai pro Supabase e o hash dele pro Google.
   */
  async entrarComGoogle(): Promise<void> {
    const { idToken, nonce } = await entrarGoogleNativo()
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce })
    if (error) throw error
  },

  /**
   * Cria a conta no Supabase Auth. Retorna se já veio com sessão ativa
   * (confirmação de email desligada no projeto) ou se falta confirmar
   * o email antes de conseguir entrar.
   */
  async criarConta(email: string, senha: string): Promise<{ sessaoAtiva: boolean }> {
    const { data, error } = await supabase.auth.signUp({ email, password: senha })
    if (error) throw error
    return { sessaoAtiva: data.session !== null }
  },

  /**
   * Confirma o cadastro com o código do e-mail (10/11). Por código e não por
   * link, pelo mesmo motivo da recuperação: o app nativo não tem deep link
   * de volta. Dá certo = já abre a sessão. O template "Confirm signup" do
   * Supabase precisa exibir {{ .Token }}.
   */
  async confirmarCadastro(email: string, codigo: string): Promise<void> {
    const { error } = await supabase.auth.verifyOtp({ email, token: codigo, type: 'signup' })
    if (error) throw error
  },

  async reenviarCodigoCadastro(email: string): Promise<void> {
    const { error } = await supabase.auth.resend({ type: 'signup', email })
    if (error) throw error
  },

  /**
   * Manda o e-mail de recuperação com um código numérico. Por código e não
   * por link: o app nativo não tem deep link de volta (detectSessionInUrl
   * desligado). O template "Reset Password" do Supabase precisa exibir
   * {{ .Token }} pra esse código aparecer no e-mail.
   */
  async pedirCodigoRecuperacao(email: string): Promise<void> {
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) throw error
  },

  /** Valida o código (isso já abre sessão) e grava a senha nova. */
  async redefinirSenha(email: string, codigo: string, novaSenha: string): Promise<void> {
    const { error: erroCodigo } = await supabase.auth.verifyOtp({
      email,
      token: codigo,
      type: 'recovery',
    })
    if (erroCodigo) throw erroCodigo
    const { error } = await supabase.auth.updateUser({ password: novaSenha })
    if (error) throw error
  },

  /**
   * Sai e apaga do aparelho a cópia local e a fila offline desta conta
   * (celular compartilhado não deve mostrar os dados de quem saiu). Quem
   * chama confere antes se há registro offline esperando (fila.pendentes).
   * Sem rede, a saída vale só neste aparelho.
   */
  async sair(): Promise<void> {
    const uid = usuarioAtualSincrono()
    // Celular compartilhado: o push desta conta para de chegar aqui.
    await esquecerPush().catch(() => {})
    if (valeTentarRede()) {
      const { error } = await supabase.auth.signOut()
      if (error && !ehFalhaDeRede(error)) throw error
      if (error) await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    } else {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    }
    if (uid) await apagarPorPrefixo(`${uid}:`)
  },

  /** Depois de excluir a conta: a sessão no servidor já não existe, só limpa a local. */
  async limparSessaoLocal(): Promise<void> {
    const uid = usuarioAtualSincrono()
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    if (uid) await apagarPorPrefixo(`${uid}:`)
  },
}
