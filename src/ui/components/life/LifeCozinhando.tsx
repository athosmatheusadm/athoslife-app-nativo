import { LifeMascote } from '@ui/components/LifeMascote'

/**
 * O Life cozinhando: a espera enquanto a IA olha a foto, busca o código de
 * barras ou estima um alimento.
 *
 * 04/12 (dono): era o vídeo de fundo preto num quadro arredondado ("feio,
 * sensação de mal acabado"). Agora é o Life chef animado, sem fundo — o
 * mesmo do canto da Dieta, que vira a panqueca sozinho. Com "reduzir
 * movimento" o próprio Life animado fica quieto.
 */
export function LifeCozinhando({ className = 'h-36' }: { className?: string }) {
  return <LifeMascote humor="chef" alt="" className={className} />
}
