import type { CapacitorConfig } from '@capacitor/cli'

// APK de teste com atualização ao vivo: quando CAP_SERVER_URL existe na hora
// do `cap sync`, o app abre as telas direto do `npm run dev` do PC em vez das
// que vão dentro do APK. Só a automação "APK de teste" define essa variável —
// o build da Play Store nunca passa por aqui.
const servidorDev = process.env.CAP_SERVER_URL

const config: CapacitorConfig = {
  appId: 'br.com.athoslife.app',
  appName: 'ATHOSlife',
  webDir: 'dist',
  ...(servidorDev ? { server: { url: servidorDev, cleartext: true } } : {}),
  android: {
    backgroundColor: '#161616',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#161616',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#161616',
    },
    // Story → Instagram (android/.../story/AthosInstagramPlugin.java). Sem o
    // ID do app da Meta (developers.facebook.com), "Postar nos Stories" abre o
    // menu de compartilhar do sistema em vez do editor do Instagram.
    AthosInstagram: {
      facebookAppId: '',
    },
    // Login com Google (01/12). Só o Google entra no APK; os outros
    // provedores do plugin ficam de fora (Play Store, sem Apple/Facebook).
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
      logLevel: 1,
    },
    LocalNotifications: {
      // Ícone da barra de status: o Life em branco (22/11; antes caía no
      // halter). Fica em android/res/drawable/ic_stat_life.xml.
      smallIcon: 'ic_stat_life',
      iconColor: '#64c27b',
    },
  },
}

export default config
