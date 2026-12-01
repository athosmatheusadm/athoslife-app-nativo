/**
 * Último jeito de entrar que a pessoa usou neste aparelho (selo "Último
 * usado" na tela de entrada). Fica só no aparelho; some se limpar os dados.
 */
export type MetodoLogin = 'google' | 'email'

const CHAVE = 'athos.ultimoLogin'

export function ultimoLogin(): MetodoLogin | null {
  try {
    const v = localStorage.getItem(CHAVE)
    return v === 'google' || v === 'email' ? v : null
  } catch {
    return null
  }
}

export function lembrarLogin(metodo: MetodoLogin): void {
  try {
    localStorage.setItem(CHAVE, metodo)
  } catch {
    // sem armazenamento: só não mostra o selo
  }
}
