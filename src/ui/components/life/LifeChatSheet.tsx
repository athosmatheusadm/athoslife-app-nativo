import { ActivityIcon, type ActivityIconKey } from '@ui/components/ActivityIcon'
import { fmtKcal } from '@domain/rules/formatoNumero'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '@app/SessionProvider'
import {
  AiProxyError,
  carregarHistoricoChat,
  cotaChatHoje,
  enviarMensagemChat,
  responderAcaoLife,
  separarCartoes,
  type AcaoLife,
  type EscolhaAcao,
  type FocoLife,
  type HumorChat,
  type LembrancaPendente,
  type MensagemChat,
  type TreinoRapidoChat,
  type AjusteTreino,
} from '@data/ai/aiProxy'
import { ConvitePremium } from '@ui/components/ConvitePremium'
import { avisarRegistroDoDia } from '@data/registroDoDia'
import { lifeMemoriaRepository } from '@data/repositories/lifeMemoriaRepository'
import { receitasRepository, type ReceitaCrua } from '@data/repositories/receitasRepository'
import { FotoReceita } from '@ui/screens/cozinha/CardReceita'
import { exercicioCatalogoRepository } from '@data/repositories/exercicioCatalogoRepository'
import { iconeDoExercicio, type ExercicioCatalogo } from '@domain/entities/treino'
import { AQUECIMENTO_MIN, DESCANSO_RAPIDO_SEG, faixaDeReps, minutosDoTreinoRapido, seriesDoTreinoRapido } from '@domain/rules/treinoRapido'
import {
  aoMudarPausa,
  lifePausadoHoje,
  marcarConversaComLife,
  marcarPausaLocal,
  retomarLifeHoje,
} from '@data/lifePausa'
import { TextoLife } from './baloes'
import { RegistroNoChat } from './RegistroNoChat'
import { ProgramarNoChat } from './ProgramarNoChat'
import { LembretesNoChat } from './LembretesNoChat'
import { avisarLembretesLifeMudaram } from '@data/notifications/lembretesLife'
import { avisarPlanoAplicado } from '@app/eventosLife'
import { EVENTO_AGUA_MUDOU } from '@app/IntegracoesNativas'
import { EVENTO_AVISOS } from '@data/notifications/avisosLife'
import { useI18n } from '@/i18n/I18nProvider'
import { ehFalhaDeRede } from '@data/offline/conexao'
import type { Mensagens } from '@/i18n/mensagens/tipo'
import { useFecharNoVoltar } from '@app/voltarAndroid'
import { vibrar } from '@ui/feedback'
import { LifeMascote, type HumorLife } from '@ui/components/LifeMascote'
import { PlanosNoLife } from './PlanosNoLife'
import { LifeChefFluxo } from '@ui/screens/cozinha/LifeChefScreen'
import { executarPesoNoApp, lerComandoPeso, resolverNoApp } from './pesoNoChat'

/** Texto de erro por tipo — nunca finge que a conversa funcionou. */
function mensagemDeErro(e: unknown, t: Mensagens['lifeChat']['erros'], semRede: string): string {
  if (ehFalhaDeRede(e)) return semRede
  if (!(e instanceof AiProxyError)) return t.geral
  switch (e.info.tipo) {
    case 'limit_reached':
      return e.info.proximoReset ? t.limite(e.info.proximoReset) : t.limiteSemHora
    case 'rate_limited':
      return t.rapido
    case 'indisponivel':
      return t.indisponivel
    case 'not_authenticated':
      return t.sessao
    default:
      return t.geral
  }
}

/**
 * Chat com o Life. O histórico mora no servidor (life_chat_mensagens) e é
 * carregado ao abrir; cada envio manda só a mensagem nova. Cota diária por
 * plano (grátis 4, pago 40) — o contador aparece acima do campo de texto.
 *
 * Um Life por tela (decisão do dono, 29/09): o `foco` diz de onde a conversa
 * foi aberta — o Life sabe de tudo, mas puxa pro assunto da tela (Home
 * junta tudo). Divisão (dono, 08/10): Home e Hábitos são só conversa;
 * Treino tem "Montar treino"; Dieta tem "Montar dieta", o Life-chef e o
 * scanner. Os planos ficam no fim da conversa (PlanosNoLife).
 */
/** Mensagem na tela: o treino rápido (15/11) fica preso à fala do Life que o trouxe. */
type MensagemTela = MensagemChat & { treino?: TreinoRapidoChat; abrirTreino?: 'casa' | 'academia'; premium?: true }

/** O servidor manda o cartão só pro app novo; confere o formato antes de mostrar. */
function treinoValido(t: unknown): TreinoRapidoChat | undefined {
  const x = t as TreinoRapidoChat | undefined
  return x && Array.isArray(x.itens) && x.itens.length > 0 && (x.local === 'casa' || x.local === 'academia') ? x : undefined
}

/**
 * Humor da resposta → expressões que já existem em /life/.
 * "escutando" fica no verde: o 'calmo' é o Life roxo (cor da recaída/Hábitos),
 * e trocava o Life verde da Home por roxo no meio de um desabafo (15/11).
 */
const ROSTO_DO_HUMOR: Record<HumorChat, HumorLife> = {
  normal: 'normal', escutando: 'normal', feliz: 'feliz', cozinhando: 'chef', treino: 'treino',
}

export function LifeChatSheet(props: { onFechar: () => void; foco?: FocoLife; humor?: HumorLife; rascunho?: string }) {
  const foco = props.foco ?? 'home'
  const navigate = useNavigate()
  const { refresh: recarregarPerfil } = useSession()
  const { m } = useI18n()
  const tc = m.lifeChat
  // Voltar do Android fecha o chat (antes minimizava o app nas telas raiz).
  useFecharNoVoltar(true, props.onFechar)
  const inputRef = useRef<HTMLInputElement>(null)
  const [historico, setHistorico] = useState<MensagemTela[]>([])
  const ultima = historico[historico.length - 1]
  const pedidoPlano = ultima?.autor === 'life' ? separarCartoes(ultima.texto).montar : null
  // 'carregando' evita o "Oi…" piscar antes do histórico chegar.
  const [estadoHist, setEstadoHist] = useState<'carregando' | 'ok' | 'erro'>('carregando')
  const [texto, setTexto] = useState(props.rascunho ?? '')
  /** "82" sozinho: o Life perguntou se anota; aqui fica o peso esperando o Sim/Não. */
  const [pesoAConfirmar, setPesoAConfirmar] = useState<number | null>(null)

  // Rascunho "Pesei  kg": cursor no buraco, pronto pra digitar o número.
  useEffect(() => {
    const el = inputRef.current
    if (!props.rascunho || !el) return
    const buraco = props.rascunho.indexOf('  ')
    const pos = buraco >= 0 ? buraco + 1 : props.rascunho.length
    el.focus()
    el.setSelectionRange(pos, pos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [enviando, setEnviando] = useState(false)
  // Fase 8: o rosto do Life acompanha a resposta (desabafo: escutando, nunca chef).
  const [humorConversa, setHumorConversa] = useState<HumorLife | null>(null)
  // Fase 7: o texto do Life enquanto ele escreve (a resposta final substitui).
  const [rascunho, setRascunho] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [restantes, setRestantes] = useState<number | null>(null)
  const [escolha, setEscolha] = useState<Extract<AcaoLife, { tipo: 'escolha' }> | null>(null)
  /** Séries/reps que a pessoa mudou no cartão do treino rápido que está esperando o "Pôr na ficha". */
  const [ajustesTreino, setAjustesTreino] = useState<Record<string, AjusteTreino>>({})
  const pendentesMemoria = useRef<LembrancaPendente[]>([])
  const [registro, setRegistro] = useState<Extract<AcaoLife, { tipo: 'registrar_itens' }> | null>(null)
  const [programar, setProgramar] = useState<Extract<AcaoLife, { tipo: 'programar_itens' }> | null>(null)
  const [lembretes, setLembretes] = useState<Extract<AcaoLife, { tipo: 'lembretes_propostos' }> | null>(null)
  const [pausado, setPausado] = useState(false)
  const [mudandoPausa, setMudandoPausa] = useState(false)
  // Mensagem que falhou: reenviar o mesmo texto usa o mesmo id (sem ação em dobro).
  const falhaRef = useRef<{ texto: string; id: string } | null>(null)
  const fimRef = useRef<HTMLDivElement>(null)
  // Cards de receita da Cozinha que o Life mostrou (ai-proxy v3.10).
  const [receitas, setReceitas] = useState<Map<string, ReceitaCrua> | null>(null)
  const [exercicios, setExercicios] = useState<Map<string, ExercicioCatalogo> | null>(null)
  const buscouExerciciosRef = useRef(false)
  const buscouReceitasRef = useRef(false)
  // Convite da memória (ai-proxy v4.0): aparece quando o Life acha que vale lembrar algo.
  const [conviteMemoria, setConviteMemoria] = useState<'mostrar' | 'salvando' | 'aceito' | 'recusado' | null>(null)
  const [erroMemoria, setErroMemoria] = useState(false)

  // Sempre mostra a última fala (ao abrir, ao enviar e quando o Life responde).
  useEffect(() => {
    fimRef.current?.scrollIntoView({ block: 'end', behavior: historico.length > 0 ? 'smooth' : 'auto' })
  }, [historico, enviando])
  // Rascunho crescendo: acompanha sem animação (smooth a cada pedaço dá tranco).
  useEffect(() => {
    if (rascunho) fimRef.current?.scrollIntoView({ block: 'end', behavior: 'auto' })
  }, [rascunho])

  useEffect(() => {
    let vivo = true
    void carregarHistoricoChat()
      .then((h) => {
        if (!vivo) return
        setHistorico(h)
        setEstadoHist('ok')
      })
      .catch(() => vivo && setEstadoHist('erro'))
    void cotaChatHoje().then((c) => vivo && c && setRestantes(Math.max(c.limite - c.usados, 0)))
    const lerPausa = () => void lifePausadoHoje().then((p) => vivo && setPausado(p))
    lerPausa()
    const tirar = aoMudarPausa(lerPausa)
    return () => {
      vivo = false
      tirar()
    }
  }, [])

  // Busca a vitrine só quando aparece o primeiro card (a maioria das conversas não tem).
  useEffect(() => {
    if (buscouReceitasRef.current) return
    if (!historico.some((h) => h.autor === 'life' && separarCartoes(h.texto).receitas.length > 0)) return
    buscouReceitasRef.current = true
    void receitasRepository
      .listar()
      .then((lista) => setReceitas(new Map(lista.map((r) => [r.id, r]))))
      .catch(() => {
        buscouReceitasRef.current = false
      })
  }, [historico])

  // Catálogo de exercícios (já fica em cache no aparelho) só quando aparece o primeiro cartão lado a lado.
  useEffect(() => {
    if (buscouExerciciosRef.current) return
    if (!historico.some((h) => h.autor === 'life' && (h.treino || separarCartoes(h.texto).comparacoes.length > 0))) return
    buscouExerciciosRef.current = true
    void exercicioCatalogoRepository
      .listar()
      .then((lista) => setExercicios(new Map(lista.map((e) => [e.id, e]))))
      .catch(() => {
        buscouExerciciosRef.current = false
      })
  }, [historico])

  /** O que o Life fez no app — só chega depois que o servidor gravou. */
  function aplicarAcao(acao: AcaoLife | null) {
    setEscolha(acao?.tipo === 'escolha' ? acao : null)
    if (acao?.tipo === 'escolha') setAjustesTreino({})
    setRegistro(acao?.tipo === 'registrar_itens' ? acao : null)
    // O cartão de "deixar no lugar" fica até a pessoa responder (vira Desfazer depois).
    if (acao?.tipo === 'programar_itens') setProgramar(acao)
    // Cartão de lembretes: fica até ela confirmar ou dizer "agora não" (vira Desfazer depois).
    if (acao?.tipo === 'lembretes_propostos') setLembretes(acao)
    if (acao?.tipo === 'lembretes_mudaram') avisarLembretesLifeMudaram()
    if (acao?.tipo === 'refeicao_atualizada') avisarRegistroDoDia()
    if (acao?.tipo === 'treino_atualizado') avisarPlanoAplicado({ tipo: 'treino', local: acao.local })
    if (acao?.tipo === 'aviso_agendado') window.dispatchEvent(new Event(EVENTO_AVISOS))
    if (acao?.tipo === 'agua_atualizada') {
      window.dispatchEvent(new Event(EVENTO_AGUA_MUDOU))
      avisarRegistroDoDia()
    }
    if (acao?.tipo === 'peso_atualizado') {
      avisarRegistroDoDia()
      void recarregarPerfil() // meta/objetivo novos pro card e pra linha-guia
    }
    if (acao?.tipo === 'pausa') {
      setPausado(true)
      void marcarPausaLocal()
    }
  }

  async function confirmarPeso(sim: boolean) {
    const kg = pesoAConfirmar
    if (kg === null || enviando) return
    setPesoAConfirmar(null)
    setHistorico((h) => [...h, { autor: 'usuario', texto: sim ? tc.peso.sim : tc.peso.nao }])
    if (!sim) {
      setHistorico((h) => [...h, { autor: 'life', texto: tc.peso.naoAnotei }])
      return
    }
    setEnviando(true)
    try {
      const resposta = await executarPesoNoApp({ tipo: 'registrar', kg }, tc.peso)
      setHistorico((h) => [...h, { autor: 'life', texto: resposta }])
      aplicarAcao({ tipo: 'peso_atualizado' })
    } catch {
      setErro(tc.erros.geral)
    } finally {
      setEnviando(false)
    }
  }

  async function escolher(valor: EscolhaAcao, rotulo: string) {
    if (!escolha || enviando) return
    const id = escolha.id
    setEscolha(null)
    setHistorico((h) => [...h, { autor: 'usuario', texto: rotulo }])
    setEnviando(true)
    setErro(null)
    try {
      const r = await responderAcaoLife(id, valor, valor === 'salvar' && treinoValido(escolha.treino) ? ajustesTreino : undefined)
      // Treino rápido salvo: atalho pro Treino, onde séries e repetições são ajustadas.
      const local = r.acao?.tipo === 'treino_atualizado' && treinoValido(escolha.treino) ? r.acao.local : undefined
      setHistorico((h) => [...h, { autor: 'life', texto: r.resposta, ...(local ? { abrirTreino: local } : {}) }])
      aplicarAcao(r.acao)
    } catch (e) {
      setHistorico((h) => h.slice(0, -1))
      setEscolha(escolha)
      setErro(mensagemDeErro(e, tc.erros, m.offline.lifePrecisaInternet))
    } finally {
      setEnviando(false)
    }
  }

  async function alternarPausa() {
    if (mudandoPausa) return
    setMudandoPausa(true)
    setErro(null)
    try {
      if (!pausado) return
      await retomarLifeHoje()
      setPausado(false)
    } catch {
      setErro(m.lifeChat.erroPausa)
    } finally {
      setMudandoPausa(false)
    }
  }

  async function decidirMemoria(aceitou: boolean) {
    setConviteMemoria('salvando')
    setErroMemoria(false)
    try {
      await lifeMemoriaRepository.definirConsentimento(aceitou)
      // O que ela contou e motivou o convite entra agora (antes se perdia).
      if (aceitou) {
        for (const l of pendentesMemoria.current) {
          await lifeMemoriaRepository.contar(l.texto, l.categoria, l.data).catch(() => {})
        }
      }
      pendentesMemoria.current = []
      vibrar.leve()
      setConviteMemoria(aceitou ? 'aceito' : 'recusado')
    } catch {
      setErroMemoria(true)
      setConviteMemoria('mostrar')
    }
  }

  function ir(rota: string) {
    props.onFechar()
    navigate(rota)
  }

  async function enviar(pronta?: string) {
    const mensagem = (pronta ?? texto).trim()
    if (!mensagem || enviando) return

    setHistorico((h) => [...h, { autor: 'usuario', texto: mensagem }])
    if (pronta === undefined) setTexto('')
    setEnviando(true)
    setErro(null)

    const id = falhaRef.current?.texto === mensagem ? falhaRef.current.id : crypto.randomUUID()
    setEscolha(null)
    setPesoAConfirmar(null)
    void marcarConversaComLife()
    // Peso resolvido no app: número sozinho (pergunta antes) ou sem internet.
    const cmdPeso = lerComandoPeso(mensagem)
    if (cmdPeso && resolverNoApp(cmdPeso)) {
      try {
        const resposta = await executarPesoNoApp(cmdPeso, tc.peso)
        setHistorico((h) => [...h, { autor: 'life', texto: resposta }])
        if (cmdPeso.tipo === 'confirmar') setPesoAConfirmar(cmdPeso.kg)
        else aplicarAcao({ tipo: 'peso_atualizado' })
      } catch {
        setErro(tc.erros.geral)
      } finally {
        setEnviando(false)
      }
      return
    }
    try {
      setRascunho(null)
      const r = await enviarMensagemChat(mensagem, foco, id, setRascunho)
      setRascunho(null)
      falhaRef.current = null
      const treino = r.acao?.tipo === 'escolha' ? treinoValido(r.acao.treino) : undefined
      const premium = r.acao?.tipo === 'convite_premium'
      setHistorico((h) => [...h, { autor: 'life', texto: r.resposta, ...(treino ? { treino } : {}), ...(premium ? { premium: true as const } : {}) }])
      if (r.contadorOculto) setRestantes(null)
      else if (r.restantes !== null) setRestantes(r.restantes)
      if (r.humor) setHumorConversa(ROSTO_DO_HUMOR[r.humor])
      aplicarAcao(r.acao)
      if (r.sugerirMemoria) setConviteMemoria((c) => c ?? 'mostrar')
      if (r.memoriaPendente.length) pendentesMemoria.current = [...pendentesMemoria.current, ...r.memoriaPendente].slice(-12)
    } catch (e) {
      setRascunho(null)
      falhaRef.current = { texto: mensagem, id }
      // A mensagem não foi aceita: tira do histórico e devolve pro campo.
      setHistorico((h) => h.slice(0, -1))
      setTexto(mensagem)
      setErro(mensagemDeErro(e, tc.erros, m.offline.lifePrecisaInternet))
      if (e instanceof AiProxyError && e.info.tipo === 'limit_reached') setRestantes(0)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={m.lifeChat.titulo[foco]}
    >
      <button
        aria-label={tc.fechar}
        onClick={props.onFechar}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm motion-safe:animate-[fadeIn_0.2s_ease]"
      />

      <div className="relative flex h-[85vh] w-full max-w-md supports-[height:100dvh]:h-[85dvh] flex-col rounded-t-3xl border-t border-surface-4 bg-surface-1 pb-safe-b motion-safe:animate-[slideUp_0.3s_cubic-bezier(0.22,1,0.36,1)]">
        <div className="mx-auto mt-3 h-1 w-10 flex-none rounded-full bg-surface-4" aria-hidden="true" />

        <div className="flex flex-none items-center gap-3 px-6 pb-3 pt-3">
          <LifeMascote humor={humorConversa ?? props.humor ?? 'normal'} alt="" className="h-14 flex-none" estatico />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-content-hi">{m.lifeChat.titulo[foco]}</h2>
            <p className="mt-0.5 text-sm text-content-low">{m.lifeChat.sub[foco]}</p>
          </div>
          {/* Pausa do dia: quem oferece é o Life, num momento pesado (dono, 12/10 —
              botão livre deixava qualquer um congelar sequências). Aqui só o Retomar. */}
          {pausado && (
            <button
              type="button"
              onClick={() => void alternarPausa()}
              disabled={mudandoPausa}
              className="min-h-11 max-w-[45%] flex-none rounded-full border border-accent-gold/50 bg-accent-gold/10 px-3 text-micro font-semibold leading-tight text-accent-gold disabled:opacity-50"
            >
              <ActivityIcon icone="ceia" tile={false} cor="inherit" className="mr-1 inline-flex h-4 w-4 align-middle" /> {m.lifeChat.pausado} · {m.lifeChat.retomar}
            </button>
          )}
        </div>

        {pausado && <p className="flex-none px-6 pb-3 text-micro leading-relaxed text-content-low">{m.lifeChat.pausadoAviso}</p>}

        {/* Atalho da Dieta (dono, 05/10: Life-chef sem card na tela; 12/10: "Analisar
            um alimento" saiu daqui — o scanner fica na refeição). */}
        {foco === 'dieta' && (
          <div className="flex-none space-y-2 px-6 pb-3">
            <Atalho texto={m.cozinha.lifeChefTitulo} onClick={() => ir('/dieta/cozinha/life')} />
          </div>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-6" role="log" aria-live="polite">
          {estadoHist === 'carregando' && (
            <p className="py-4 text-center text-micro text-content-low">{tc.carregando}</p>
          )}
          {estadoHist === 'erro' && (
            <p className="rounded-xl bg-surface-2 p-3 text-micro text-content-low">{tc.erroHistorico}</p>
          )}
          {estadoHist !== 'carregando' && historico.length === 0 && (
            <div className="rounded-2xl border border-surface-4 bg-surface-2 p-4">
              <p className="text-sm leading-relaxed text-content-mid">{tc.oi}</p>
            </div>
          )}

          {historico.map((msg, i) => {
            const c = msg.autor === 'life' ? separarCartoes(msg.texto) : { texto: msg.texto, receitas: [], chef: false, comparacoes: [], montar: null }
            return (
              <Fragment key={i}>
                {c.texto && (
                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 text-sm leading-relaxed ${
                      msg.autor === 'usuario'
                        ? 'ml-auto bg-brand text-brand-ink'
                        : 'border border-surface-4 bg-surface-2 text-content-mid'
                    }`}
                  >
                    {msg.autor === 'life' ? <TextoLife texto={c.texto} /> : <span className="whitespace-pre-line">{c.texto}</span>}
                  </div>
                )}
                {c.receitas.map((id) => {
                  const r = receitas?.get(id)
                  return r ? <CartaoReceita key={id} receita={r} onClick={() => ir(`/dieta/cozinha/${id}`)} /> : null
                })}
                {c.comparacoes.map((cmp, j) => {
                  const ea = exercicios?.get(cmp.a)
                  const eb = exercicios?.get(cmp.b)
                  return ea && eb ? <CartaoComparar key={j} rotulo={tc.comparacao} lados={[[ea, cmp.ba], [eb, cmp.bb]]} /> : null
                })}
                {msg.treino && (
                  <CartaoTreinoRapido
                    treino={msg.treino}
                    exercicios={exercicios}
                    textos={tc.treinoRapido}
                    onde={tc.treinoRapido.onde(
                      msg.treino.dia,
                      msg.treino.local === 'casa' ? m.onboarding.treino.casa : m.onboarding.treino.academia,
                    )}
                    {...(escolha && !enviando && escolha.treino === msg.treino
                      ? { ajustes: ajustesTreino, onAjustar: (id: string, a: AjusteTreino) => setAjustesTreino((x) => ({ ...x, [id]: a })) }
                      : {})}
                  />
                )}
                {msg.premium && (
                  <div className="w-full max-w-[92%]">
                    <ConvitePremium texto={m.plano.premiumTexto} onIr={() => ir('/perfil/plano')} />
                  </div>
                )}
                {msg.abrirTreino && (
                  <div className="max-w-[85%]">
                    <Atalho texto={tc.treinoRapido.abrir} icone="pre_treino" onClick={() => ir('/treinos')} />
                  </div>
                )}
                {/* Receita na própria conversa (dono, 12/11): na última resposta o
                    Life-chef abre aqui; nas antigas fica só o atalho. */}
                {c.chef && i === historico.length - 1 && (
                  <LifeChefFluxo
                    embutido
                    onIr={ir}
                    onMudou={() => fimRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })}
                  />
                )}
                {c.chef && i !== historico.length - 1 && (
                  <div className="max-w-[85%]">
                    <Atalho texto={m.cozinha.lifeChefTitulo} onClick={() => ir('/dieta/cozinha/life')} />
                  </div>
                )}
              </Fragment>
            )
          })}

          {pesoAConfirmar !== null && !enviando && (
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void confirmarPeso(false)}
                className="min-h-11 rounded-full border border-surface-4 px-4 text-sm font-semibold text-content-mid active:scale-[0.98]"
              >
                {tc.peso.nao}
              </button>
              <button
                type="button"
                onClick={() => void confirmarPeso(true)}
                className="min-h-11 rounded-full border border-brand/50 bg-brand/10 px-4 text-sm font-semibold text-brand active:scale-[0.98]"
              >
                {tc.peso.sim}
              </button>
            </div>
          )}

          {/* Treino rápido (dono, 17/11): "Pôr na ficha de hoje" e "Outra opção". */}
          {escolha && !enviando && treinoValido(escolha.treino) && (
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void escolher('salvar', tc.treinoRapido.porNaFicha(escolha.treino?.dia ?? ''))}
                className="min-h-11 rounded-full border border-brand/50 bg-brand/10 px-4 text-sm font-semibold text-brand active:scale-[0.98]"
              >
                {tc.treinoRapido.porNaFicha(escolha.treino?.dia ?? '')}
              </button>
              <button
                type="button"
                onClick={() => void enviar(tc.treinoRapido.outraOpcao)}
                className="min-h-11 rounded-full border border-surface-4 px-4 text-sm font-semibold text-content-mid active:scale-[0.98]"
              >
                {tc.treinoRapido.outraOpcao}
              </button>
            </div>
          )}
          {escolha && !enviando && !treinoValido(escolha.treino) && (
            <div className="flex flex-wrap justify-end gap-2">
              {escolha.opcoes.map((o) => (
                <button
                  key={o.valor}
                  type="button"
                  onClick={() => void escolher(o.valor, o.rotulo)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold active:scale-[0.98] ${
                    o.valor === 'cancelar'
                      ? 'border-surface-4 text-content-mid'
                      : 'border-brand/50 bg-brand/10 text-brand'
                  }`}
                >
                  {o.rotulo}
                </button>
              ))}
            </div>
          )}

          {registro && !enviando && (
            <RegistroNoChat
              key={registro.dia + registro.itens.map((i) => i.alimentoId).join()}
              acao={registro}
              onPronto={(texto) => {
                setRegistro(null)
                setHistorico((h) => [...h, { autor: 'life', texto }])
                avisarRegistroDoDia()
              }}
              onCancelar={() => {
                setRegistro(null)
                setHistorico((h) => [...h, { autor: 'life', texto: tc.registro.cancelado }])
              }}
            />
          )}

          {programar && (
            <ProgramarNoChat
              key={programar.dias.join() + programar.refeicoes.map((r) => r.tipo + r.itens.length).join()}
              acao={programar}
              onPronto={(texto) => {
                setHistorico((h) => [...h, { autor: 'life', texto }])
                avisarRegistroDoDia()
              }}
              onDesfeito={(texto) => {
                setProgramar(null)
                setHistorico((h) => [...h, { autor: 'life', texto }])
                avisarRegistroDoDia()
              }}
              onCancelar={() => {
                setProgramar(null)
                setHistorico((h) => [...h, { autor: 'life', texto: tc.programar.cancelado }])
              }}
            />
          )}

          {lembretes && (
            <LembretesNoChat
              key={lembretes.lembretes.map((l) => l.chave).join()}
              acao={lembretes}
              onPronto={(texto) => setHistorico((h) => [...h, { autor: 'life', texto }])}
              onDesfeito={(texto) => {
                setLembretes(null)
                setHistorico((h) => [...h, { autor: 'life', texto }])
              }}
              onCancelar={(texto) => {
                setLembretes(null)
                setHistorico((h) => [...h, { autor: 'life', texto }])
              }}
            />
          )}

          {(conviteMemoria === 'mostrar' || conviteMemoria === 'salvando') && (
            <div className="max-w-[85%] rounded-2xl border border-brand/40 bg-surface-2 p-3.5">
              <p className="text-sm leading-relaxed text-content-mid">{tc.memoria.convite}</p>
              <p className="mt-1.5 text-micro text-content-low">{tc.memoria.nunca}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={conviteMemoria === 'salvando'}
                  onClick={() => void decidirMemoria(false)}
                  className="min-h-11 flex-1 rounded-xl border border-surface-4 text-sm font-semibold text-content-mid active:bg-content-hi/5 disabled:opacity-50"
                >
                  {tc.memoria.agoraNao}
                </button>
                <button
                  type="button"
                  disabled={conviteMemoria === 'salvando'}
                  onClick={() => void decidirMemoria(true)}
                  className="min-h-11 flex-1 rounded-xl bg-brand text-sm font-bold text-brand-ink active:scale-[0.98] disabled:opacity-50"
                >
                  {tc.memoria.pode}
                </button>
              </div>
              {erroMemoria && <p role="alert" className="mt-2 text-micro text-accent-danger">{tc.memoria.erro}</p>}
            </div>
          )}
          {(conviteMemoria === 'aceito' || conviteMemoria === 'recusado') && (
            <p className="text-micro text-content-low">{conviteMemoria === 'aceito' ? tc.memoria.aceito : tc.memoria.recusado}</p>
          )}

          {/* Pedido de plano em qualquer chat (dono, 12/11: é um Life só e ele
              monta aqui): a última resposta do Life trouxe a marca de montar. */}
          {pedidoPlano && pedidoPlano !== foco && (
            <PlanosNoLife
              key={`pedido-${historico.length}`}
              area={pedidoPlano}
              direto
              onMudou={() => fimRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })}
              onPreencher={(t) => {
                setTexto(t)
                inputRef.current?.focus()
              }}
              onIr={ir}
            />
          )}

          {(foco === 'treino' || foco === 'dieta') && (
            <PlanosNoLife
              area={foco}
              direto={pedidoPlano === foco}
              onMudou={() => fimRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })}
              onPreencher={(t) => {
                setTexto(t)
                inputRef.current?.focus()
              }}
              onIr={ir}
            />
          )}

          {enviando && rascunho && (
            <div className="max-w-[85%] rounded-2xl border border-surface-4 bg-surface-2 p-3.5 text-sm leading-relaxed text-content-mid" aria-busy="true">
              <TextoLife texto={separarCartoes(rascunho).texto} />
            </div>
          )}
          {enviando && !rascunho && (
            <div className="flex w-fit items-center gap-2 rounded-2xl border border-surface-4 bg-surface-2 p-3.5 text-sm text-content-low" role="status">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 rounded-full bg-content-low motion-safe:animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-content-low motion-safe:animate-bounce [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-content-low motion-safe:animate-bounce [animation-delay:300ms]" />
              </span>
              {tc.digitando}
            </div>
          )}
          <div ref={fimRef} />
        </div>

        {erro && <p role="alert" className="flex-none px-6 pt-2 text-micro text-accent-danger">{erro}</p>}
        {/* Sem contador de mensagens restantes (dono, 28/11); só o aviso quando acabam. */}
        {!erro && restantes === 0 && (
          <p className="flex-none px-6 pt-2 text-micro text-content-low">{tc.semMensagens}</p>
        )}

        <form
          className="flex flex-none items-center gap-2 px-6 py-4"
          onSubmit={(e) => {
            e.preventDefault()
            void enviar(undefined)
          }}
        >
          <input
            ref={inputRef}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={tc.placeholder}
            aria-label={tc.placeholder}
            enterKeyHint="send"
            maxLength={800}
            disabled={enviando}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-surface-4 bg-surface-2 px-3.5 text-base text-content-hi placeholder:text-content-low focus:border-brand focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={enviando || texto.trim().length === 0}
            className="min-h-12 flex-none rounded-xl bg-brand px-4 text-sm font-bold text-brand-ink transition-transform active:scale-[0.98] disabled:opacity-40"
          >
            {tc.enviar}
          </button>
        </form>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideUp { from { transform: translateY(100%) } to { transform: translateY(0) } }
      `}</style>
    </div>
  )
}

function Atalho(props: { texto: string; onClick: () => void; icone?: ActivityIconKey }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-brand/40 bg-brand/10 px-4 text-left text-sm font-bold text-brand active:scale-[0.99]"
    >
      <ActivityIcon icone={props.icone ?? 'jantar'} tile={false} className="h-6 w-6" />
      <span className="flex-1">{props.texto}</span>
      <span aria-hidden="true">›</span>
    </button>
  )
}

/**
 * Treino de uma parte do corpo pedido no chat (dono, 15/11; formato aprovado
 * 17/11, no estilo do exemplo que o dono mandou): título com o tempo,
 * aquecimento no topo, cada exercício com ícone e séries × repetições, e o
 * descanso no rodapé. Séries/reps são o padrão do catálogo — as mesmas que
 * entram na ficha —, então o Life não prescreve nada: a pessoa ajusta lá.
 */
export function CartaoTreinoRapido(props: {
  treino: TreinoRapidoChat
  exercicios: Map<string, ExercicioCatalogo> | null
  textos: Mensagens['lifeChat']['treinoRapido']
  onde: string
  /** Só no cartão que está esperando o "Pôr na ficha": séries/reps mudam ali mesmo (dono, 18/11). */
  ajustes?: Record<string, AjusteTreino>
  onAjustar?: (id: string, a: AjusteTreino) => void
}) {
  const t = props.textos
  const [aberto, setAberto] = useState<string | null>(null)
  const editavel = !!props.onAjustar
  const doCatalogo = props.treino.itens.flatMap((it) => props.exercicios?.get(it.id) ?? [])
  // Tempo só quando o catálogo já carregou todos; senão o número sairia baixo.
  const completo = doCatalogo.length === props.treino.itens.length
  const nSeries = completo ? seriesDoTreinoRapido(doCatalogo) : []
  const ajustado = (id: string) => (editavel ? props.ajustes?.[id] : undefined)
  const minutos = completo
    ? minutosDoTreinoRapido(doCatalogo, doCatalogo.map((e) => ajustado(e.id)))
    : null
  return (
    <div className="w-full max-w-[92%] rounded-2xl border border-surface-4 bg-surface-2 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 text-xs font-extrabold uppercase tracking-wide text-brand">
          {t.titulo(props.treino.parte)}
          {minutos !== null && <span className="text-content-mid"> · {t.tempo(minutos)}</span>}
        </span>
        <span className="flex-none text-micro text-content-low">{props.onde}</span>
      </div>
      <ol className="mt-2 divide-y divide-surface-4">
        <li className="flex items-center gap-3 py-2">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-surface-3">
            <ActivityIcon icone="aquecimento" tile={false} className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-content-hi">{t.aquecimento(AQUECIMENTO_MIN)}</span>
            <span className="block text-micro leading-snug text-content-low">{t.aquecimentoComo}</span>
          </span>
        </li>
        {props.treino.itens.map((it, i) => {
          const e = props.exercicios?.get(it.id)
          const icone = e ? iconeDoExercicio(e) : null
          const aj = ajustado(it.id)
          const n = aj?.series ?? nSeries[i]
          const porTempo = e?.medida === 'tempo'
          const series = e && n
            ? porTempo
              ? t.seriesTempo(n, aj?.segundos ?? e.segundosPadrao ?? 30)
              : t.series(n, aj?.reps ? String(aj.reps) : faixaDeReps(e.repeticoesPadrao))
            : null
          const editando = editavel && aberto === it.id && e && n
          return (
            <li key={it.id} className="py-2">
              <div className="flex items-center gap-3">
                {icone ? (
                  <img src={icone} alt="" className="h-11 w-11 flex-none rounded-xl object-cover" />
                ) : (
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-surface-3 text-sm font-bold text-content-low">
                    {i + 1}
                  </span>
                )}
                <span className="min-w-0 flex-1 text-sm font-semibold leading-tight text-content-hi">{it.nome}</span>
                {series && (editavel ? (
                  <button
                    type="button"
                    aria-expanded={aberto === it.id}
                    onClick={() => setAberto((x) => (x === it.id ? null : it.id))}
                    className="flex-none rounded-full border border-brand/40 bg-brand/10 px-2.5 py-1 text-right text-xs font-semibold text-brand active:scale-[0.98]"
                  >
                    {series}
                  </button>
                ) : (
                  <span className="flex-none text-right text-xs font-semibold text-brand">{series}</span>
                ))}
              </div>
              {editando && (
                <div className="mt-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 rounded-xl bg-surface-3 px-3 py-2">
                  <Contador
                    rotulo={t.rotuloSeries} valor={n} min={1} max={5} textos={t}
                    onMudar={(v) => props.onAjustar!(it.id, { ...aj, series: v })}
                  />
                  {porTempo ? (
                    <Contador
                      rotulo={t.rotuloSegundos} valor={aj?.segundos ?? e.segundosPadrao ?? 30} min={10} max={120} passo={5} textos={t}
                      onMudar={(v) => props.onAjustar!(it.id, { series: n, ...aj, segundos: v })}
                    />
                  ) : (
                    <Contador
                      rotulo={t.rotuloReps} valor={aj?.reps ?? e.repeticoesPadrao ?? 12} min={1} max={20} textos={t}
                      onMudar={(v) => props.onAjustar!(it.id, { series: n, ...aj, reps: v })}
                    />
                  )}
                  <button type="button" onClick={() => setAberto(null)} className="min-h-9 px-1 text-xs font-bold text-brand">
                    {t.pronto}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <p className="mt-1 border-t border-surface-4 pt-2 text-micro text-content-mid">{t.descanso(DESCANSO_RAPIDO_SEG)}</p>
      <p className="mt-1 text-micro text-content-low">{editavel ? t.dica : t.dicaFicha}</p>
    </div>
  )
}

/** − número + do cartão do treino rápido. */
function Contador(props: {
  rotulo: string; valor: number; min: number; max: number; passo?: number
  textos: Mensagens['lifeChat']['treinoRapido']; onMudar: (v: number) => void
}) {
  const passo = props.passo ?? 1
  const botao = 'flex h-9 w-9 items-center justify-center rounded-full border border-surface-4 text-base font-bold text-content-hi active:scale-95 disabled:opacity-30'
  return (
    <span className="flex items-center gap-2">
      <span className="text-micro text-content-mid">{props.rotulo}</span>
      <button type="button" aria-label={`${props.textos.menos} ${props.rotulo}`} disabled={props.valor <= props.min}
        onClick={() => props.onMudar(Math.max(props.min, props.valor - passo))} className={botao}>−</button>
      <span className="w-7 text-center text-sm font-bold tabular-nums text-content-hi" aria-live="polite">{props.valor}</span>
      <button type="button" aria-label={`${props.textos.mais} ${props.rotulo}`} disabled={props.valor >= props.max}
        onClick={() => props.onMudar(Math.min(props.max, props.valor + passo))} className={botao}>+</button>
    </span>
  )
}

/** Dois exercícios lado a lado (09/11): ícone, nome e 3 benefícios de cada. */
function CartaoComparar(props: { rotulo: string; lados: [ExercicioCatalogo, string[]][] }) {
  return (
    <div
      role="group"
      aria-label={props.rotulo}
      className="relative grid w-full max-w-[92%] grid-cols-2 gap-3 rounded-2xl border border-surface-4 bg-surface-2 p-3"
    >
      {props.lados.map(([e, beneficios]) => {
        const icone = iconeDoExercicio(e)
        return (
          <div key={e.id} className="min-w-0">
            {icone ? (
              <img src={icone} alt="" className="mx-auto h-16 w-16 rounded-xl object-cover" />
            ) : (
              <span className="mx-auto block h-16 w-16 rounded-xl bg-surface-3" />
            )}
            <p className="mt-2 line-clamp-2 text-center text-sm font-bold leading-tight text-content-hi">{e.nome}</p>
            <ul className="mt-2 space-y-1.5">
              {beneficios.map((b) => (
                <li key={b} className="flex gap-1.5 text-micro leading-snug text-content-mid">
                  <span aria-hidden="true" className="mt-[5px] h-1.5 w-1.5 flex-none rounded-full bg-brand" />
                  <span className="min-w-0">{b}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-[38px] flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border border-surface-4 bg-surface-1 text-micro font-bold text-content-low"
      >
        vs
      </span>
    </div>
  )
}

/** Receita da Cozinha sugerida pelo Life — abre a receita (o cadeado é da própria tela). */
function CartaoReceita(props: { receita: ReceitaCrua; onClick: () => void }) {
  const r = props.receita
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="flex min-h-14 w-full max-w-[85%] items-center gap-3 rounded-2xl border border-surface-4 bg-surface-2 p-3 text-left active:scale-[0.99]"
    >
      <FotoReceita receita={r} className="h-12 w-12 flex-none rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-content-hi">{r.titulo}</span>
        <span className="block text-micro text-content-low">
          {fmtKcal(r.macros.calorias)} kcal{r.tempoPreparoMin ? ` · ${r.tempoPreparoMin} min` : ''}
        </span>
      </span>
      <span aria-hidden="true" className="text-content-low">›</span>
    </button>
  )
}
