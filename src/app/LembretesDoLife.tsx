import { useEffect } from 'react'
import { App as CapApp } from '@capacitor/app'
import { LocalNotifications } from '@capacitor/local-notifications'
import { useNavigate } from 'react-router-dom'
import { useSession } from './SessionProvider'
import { aoAplicarPlano, pedirAbrirLife } from './eventosLife'
import { aoMudarPausa } from '@data/lifePausa'
import { aoRegistrarNoDia } from '@data/registroDoDia'
import { nativo, replanejarLembretes } from '@data/notifications/lembretesDiarios'
import { EVENTO_AVISOS, sincronizarAvisos } from '@data/notifications/avisosLife'
import { buscarAberturaLife } from '@data/ai/aiProxy'
import { aoTocarNoPush, registrarPush } from '@data/notifications/pushLife'
import { ACAO_COMI, EVENTO_LEMBRETES_LIFE, registrarRefeicaoDoLembrete } from '@data/notifications/lembretesLife'
import { lembretesLifeRepository } from '@data/repositories/lembretesLifeRepository'
import type { TipoLembreteLife } from '@domain/rules/lembretesLife'

const ROTAS = new Set(['/home', '/dieta', '/treinos', '/habitos'])

/**
 * Mantém os lembretes do dia em dia (sem UI): refaz a lista ao abrir, ao
 * voltar pro app e logo depois de qualquer registro (água, refeição, peso,
 * treino), pra o Life não cobrar o que já foi feito. Tocar no aviso abre
 * a tela certa.
 */
export function LembretesDoLife() {
  const { session, profile } = useSession()
  const navigate = useNavigate()
  const metaMl = profile?.metas.aguaMl ?? 2500
  const logado = !!session && !!profile?.onboardingCompleto

  useEffect(() => {
    if (!nativo || !logado) return
    void replanejarLembretes(metaMl)
    // Push do servidor: renova o endereço do aparelho (só se a permissão já foi dada).
    void registrarPush({ pedir: false }).catch(() => {})
    // Alôs do Life (Fase 5): agenda os que o servidor marcou.
    const sincronizar = () => void sincronizarAvisos().catch(() => {})
    sincronizar()
    window.addEventListener(EVENTO_AVISOS, sincronizar)

    let espera: ReturnType<typeof setTimeout> | null = null
    // Vários registros seguidos (ex.: "adicionar tudo") viram um replanejamento só.
    const logoMais = () => {
      if (espera) clearTimeout(espera)
      espera = setTimeout(() => void replanejarLembretes(metaMl), 1500)
    }
    const tirarRegistro = aoRegistrarNoDia(logoMais)
    const tirarPlano = aoAplicarPlano(logoMais)
    // Pausou/retomou ou mudou o "Life puxa conversa": refaz na hora.
    const tirarPausa = aoMudarPausa(logoMais)
    // Lembretes combinados com o Life no chat mudaram (cartão, Notificações, servidor).
    window.addEventListener(EVENTO_LEMBRETES_LIFE, logoMais)
    const app = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void replanejarLembretes(metaMl)
        sincronizar()
      }
    })
    return () => {
      if (espera) clearTimeout(espera)
      tirarRegistro()
      tirarPlano()
      tirarPausa()
      window.removeEventListener(EVENTO_LEMBRETES_LIFE, logoMais)
      window.removeEventListener(EVENTO_AVISOS, sincronizar)
      void app.then((h) => h.remove())
    }
  }, [logado, metaMl])

  useEffect(() => {
    if (!nativo) return
    const h = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification, actionId }) => {
      // Lembrete combinado com o Life no chat (03/12): anota o toque (o servidor
      // aprende o que ela ignora) e, no ✓ "Comi", registra a refeição programada.
      const lembreteId: unknown = notification.extra?.lembreteId
      const tipoLembrete = notification.extra?.tipoLembrete as TipoLembreteLife | undefined
      const dia: unknown = notification.extra?.dia
      if (typeof lembreteId === 'string' && tipoLembrete && typeof dia === 'string') {
        const comi = actionId === ACAO_COMI
        void lembretesLifeRepository.registrarToque({ lembreteId, tipo: tipoLembrete, dia, acao: comi ? 'comi' : 'abriu' }).catch(() => {})
        if (comi) {
          void registrarRefeicaoDoLembrete(tipoLembrete, dia)
            .then((ok) => navigate(ok ? '/home' : '/dieta'))
            .catch(() => navigate('/dieta'))
          return
        }
      }
      const rota: unknown = notification.extra?.rota
      if (typeof rota === 'string' && ROTAS.has(rota)) navigate(rota)
      // Check-in do Life: abre o chat (o Life do canto da Home escuta o pedido).
      if (notification.extra?.abrirLife === true) setTimeout(pedirAbrirLife, 400)
      // Alô do Life (Fase 5): vai pra Hábitos, o servidor põe o papo leve no chat e ele abre.
      const avisoId: unknown = notification.extra?.avisoId
      if (typeof avisoId === 'string') {
        navigate('/habitos')
        void buscarAberturaLife(avisoId).catch(() => null).finally(() => setTimeout(pedirAbrirLife, 400))
      }
    })
    // Push do servidor: abre a tela e o chat do Life (a frase já está no chat).
    const tirarPush = aoTocarNoPush(({ rota, abrirLife }) => {
      if (rota && ROTAS.has(rota)) navigate(rota)
      if (abrirLife) setTimeout(pedirAbrirLife, 400)
    })
    return () => {
      void h.then((x) => x.remove())
      tirarPush()
    }
  }, [navigate])

  return null
}
