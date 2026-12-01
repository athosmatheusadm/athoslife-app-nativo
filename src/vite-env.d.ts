/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Só em `npm run dev`: 'true' mostra a interface como plano pago (ver access.ts). */
  readonly VITE_DEV_PREMIUM?: string
  /** Chave pública Android do RevenueCat (goog_...). Vazia = assinatura desligada. */
  readonly VITE_RC_GOOGLE_KEY?: string
  /** ID do cliente Web do Google (login com Google). Vazio = sem botão. */
  readonly VITE_GOOGLE_WEB_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.png' {
  const src: string
  export default src
}

/** android/app/google-services.json existe neste build (vite.config.ts). */
declare const __PUSH_PRONTO__: boolean
