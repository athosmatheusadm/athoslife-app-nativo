import { SocialLogin } from '@capgo/capacitor-social-login'

/**
 * Login com Google (01/12/2026). Usa o seletor de contas nativo do Android
 * (Credential Manager) via @capgo/capacitor-social-login.
 *
 * VITE_GOOGLE_WEB_CLIENT_ID é o ID do cliente **Web** do Google Cloud (o
 * mesmo cadastrado no Supabase → Auth → Google; criado pelo Firebase
 * athoslife-89511, 01/12). Não é segredo, por isso fica no código. O cliente Android (pacote + SHA-1) fica só no
 * Google Cloud, não entra aqui.
 */
const WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '1024491310815-lcvj1g7geu972qdf1uq01ume7318mlf1.apps.googleusercontent.com'

export const googleDisponivel = WEB_CLIENT_ID !== ''

/** A pessoa fechou o seletor de contas: não é erro pra mostrar. */
export class LoginCancelado extends Error {}

let iniciado: Promise<void> | null = null
function iniciar(): Promise<void> {
  iniciado ??= SocialLogin.initialize({ google: { webClientId: WEB_CLIENT_ID, mode: 'online' } }).catch((e: unknown) => {
    iniciado = null
    throw e
  })
  return iniciado
}

async function sha256Hex(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function entrarGoogleNativo(): Promise<{ idToken: string; nonce: string }> {
  await iniciar()
  const nonce = crypto.randomUUID()
  let resposta
  try {
    resposta = await SocialLogin.login({ provider: 'google', options: { nonce: await sha256Hex(nonce) } })
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
    if (msg.includes('cancel')) throw new LoginCancelado()
    throw e
  }
  const r = resposta.result as { idToken?: string | null }
  if (!r.idToken) throw new Error('google: sem idToken')
  return { idToken: r.idToken, nonce }
}
