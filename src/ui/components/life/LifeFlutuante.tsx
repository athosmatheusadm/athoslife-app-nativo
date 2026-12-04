import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { aoPedirAbrirLife } from '@app/eventosLife'
import type { FocoLife } from '@data/ai/aiProxy'
import { LifeMascote, type HumorLife } from '@ui/components/LifeMascote'
import { useI18n } from '@/i18n/I18nProvider'
import { useSession } from '@app/SessionProvider'
import { LifeChatSheet } from './LifeChatSheet'

/**
 * O Life de cada tela, no canto inferior esquerdo, acima do BottomNav
 * (decisão do dono, 29/09 — já era assim em Hábitos desde 19/09). Tocar
 * abre o chat com o foco da tela.
 *
 * Tamanho igual ao do topo da Home (h-32 — o dono achou o h-24 pequeno).
 * Fica SEMPRE à vista, mesmo rolando (dono, 03/10: antes saía da tela ao
 * rolar pra baixo). Pra não tapar o fim da página, deixa um espaço vazio
 * no fim do conteúdo — por isso vai sempre como último filho da tela.
 * Botões da tela (ex.: "Montar plano") abrem este chat via pedirAbrirLife().
 *
 * aparecerDepoisDe: só aparece depois de rolar tantos px (Home no 1º acesso
 * do dia, quando o Life grande já está no topo da página).
 *
 * Relatório do teste do APK (24/10): ele tapava conteúdo e pegava o toque
 * de botões embaixo dele ("Adicionar exercício"). Agora só o corpo dele
 * (não a caixa transparente da imagem) abre o chat, e enquanto a pessoa
 * rola ele fica translúcido e deixa o toque passar — continua à vista.
 */
export interface PropsLifeDaTela {
  humor: HumorLife
  foco: FocoLife
  corBrilho?: string | undefined
  aparecerDepoisDe?: number | undefined
  /** Hábitos: o Life fica roxo dos pés pra cima conforme o nível (0–100). */
  nivelHabitos?: number | undefined
  /** Home: cada aumento toca a animação dourada da conquista. */
  celebrar?: number | undefined
}

// ---- Um Life só nas abas (04/12) ----
// Antes cada aba montava o próprio Life animado (WebGL) e destruía o da aba
// anterior: trocar de aba travava o app por segundos (Dieta/Treinos
// "demorando" mesmo no Wi-Fi). Agora a aba só diz qual Life quer e o
// LifeFlutuanteFixo, que mora no AppShell, troca a versão sem recarregar.
let atual: { dono: object; props: PropsLifeDaTela } | null = null
const ouvintes = new Set<() => void>()
const avisarTodos = () => ouvintes.forEach((f) => f())
function ouvir(f: () => void) {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}
const ler = () => atual

/**
 * O Life da tela: vai no fim do conteúdo da aba (deixa o espaço pra ele não
 * tapar o fim da página) e diz ao Life fixo qual versão mostrar.
 */
export function LifeFlutuante(props: PropsLifeDaTela) {
  const dono = useRef({}).current
  const { humor, foco, corBrilho, aparecerDepoisDe, nivelHabitos, celebrar } = props
  useEffect(() => {
    atual = { dono, props: { humor, foco, corBrilho, aparecerDepoisDe, nivelHabitos, celebrar } }
    avisarTodos()
  }, [dono, humor, foco, corBrilho, aparecerDepoisDe, nivelHabitos, celebrar])
  useEffect(
    () => () => {
      // Espera a próxima aba se registrar: sem isso o Life sumiria e voltaria a cada troca.
      window.setTimeout(() => {
        if (atual?.dono === dono) {
          atual = null
          avisarTodos()
        }
      }, 0)
    },
    [dono],
  )
  return <div className="h-28" aria-hidden="true" />
}

/** O Life fixo das abas (AppShell): fica montado e só some nas abas sem Life (Scanner). */
export function LifeFlutuanteFixo() {
  const registro = useSyncExternalStore(ouvir, ler)
  const ultimo = useRef<PropsLifeDaTela | null>(null)
  if (registro) ultimo.current = registro.props
  const props = ultimo.current
  if (!props) return null
  return <LifeFlutuanteVivo {...props} naTela={registro !== null} />
}

function LifeFlutuanteVivo(props: PropsLifeDaTela & { naTela: boolean }) {
  const { m } = useI18n()
  const { profile } = useSession()
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState<string | undefined>(undefined)
  const visivel = useRolouAlem(props.aparecerDepoisDe ?? 0)
  const rolando = useRolando()

  const naTela = useRef(props.naTela)
  naTela.current = props.naTela
  useEffect(
    () =>
      aoPedirAbrirLife((texto) => {
        if (!naTela.current) return
        setRascunho(texto)
        setAberto(true)
      }),
    [],
  )
  // Trocou de aba: o chat aberto era da aba anterior.
  useEffect(() => setAberto(false), [props.foco])

  return (
    <>
      <div
        className={`pointer-events-none fixed bottom-[calc(72px+env(safe-area-inset-bottom))] left-2 z-20 transition-[transform,opacity] duration-300 ${
          visivel && props.naTela ? 'translate-x-0' : '-translate-x-[130%]'
        } ${rolando ? 'opacity-40' : 'opacity-100'}`}
      >
        {props.corBrilho && (
          <span
            className="absolute inset-x-0 bottom-0 mx-auto h-20 w-20 rounded-full blur-2xl min-[380px]:h-24 min-[380px]:w-24"
            style={{ backgroundColor: props.corBrilho, opacity: 0.35 }}
            aria-hidden="true"
          />
        )}
        {/* Em celular estreito (360 px) o Life menor não cobre "Jantar" e "+ Nova refeição". */}
        <LifeMascote
          humor={props.humor}
          alt=""
          className="relative h-24 min-[380px]:h-32"
          nivelHabitos={props.nivelHabitos}
          celebrar={props.celebrar}
          cor={profile?.lifeCor ?? undefined}
          acessorio={profile?.lifeAcessorio ?? undefined}
        />
        {/* Área de toque: o corpo do Life, não a imagem inteira. */}
        <button
          type="button"
          onClick={() => {
            setRascunho(undefined)
            setAberto(true)
          }}
          aria-label={m.lifeChat.abrir}
          className={`absolute bottom-2 left-1/2 h-20 w-16 -translate-x-1/2 rounded-full active:scale-95 min-[380px]:h-24 min-[380px]:w-20 ${
            rolando ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        />
      </div>
      {aberto && (
        <LifeChatSheet
          foco={props.foco}
          humor={props.humor}
          {...(rascunho ? { rascunho } : {})}
          onFechar={() => setAberto(false)}
        />
      )}
    </>
  )
}

/** true enquanto a página está rolando (e um instante depois). */
function useRolando(): boolean {
  const [rolando, setRolando] = useState(false)
  useEffect(() => {
    let timer = 0
    const aoRolar = () => {
      setRolando(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setRolando(false), 700)
    }
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', aoRolar)
    }
  }, [])
  return rolando
}

/** true quando a página já rolou mais que `limite` px (limite 0 = sempre). */
function useRolouAlem(limite: number): boolean {
  const [rolou, setRolou] = useState(() => limite <= 0 || window.scrollY > limite)
  useEffect(() => {
    if (limite <= 0) return
    const aoRolar = () => setRolou(window.scrollY > limite)
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [limite])
  return rolou
}
