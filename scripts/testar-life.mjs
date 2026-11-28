// Banco de testes do Life (camada 5 do "Cérebro do Life", dono 28/11).
// Roda as conversas de scripts/life-testes/casos.mjs com a conta de teste
// do Claude, aplica as checagens automáticas e grava as respostas em
// docs/life-testes/rodadas/ pra o juiz (o Claude, na conversa do dono) dar
// a nota de 1 a 5 em: entendeu a situação, não repetiu a pessoa, trouxe
// algo útil, tom certo.
//
//   set -a; . ./.env; set +a
//   node scripts/testar-life.mjs                 # todos, na ai-proxy-teste
//   node scripts/testar-life.mjs --producao      # na ai-proxy de verdade
//   node scripts/testar-life.mjs --so fome-27-11,crise
//
// Conta: linha "claude" de ~/.athoslife-qa (fora do repo). Antes de cada caso
// a conversa, as memórias e os hábitos DESSA conta são apagados e o cenário
// do caso é montado. Espera 11 s entre mensagens (o servidor barra mais de
// 6 por minuto). Custo: só as respostas do Life (centavos).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { casos } from './life-testes/casos.mjs'

const url = process.env.VITE_SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY
if (!url || !anon) { console.error('faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (set -a; . ./.env)'); process.exit(2) }

const args = process.argv.slice(2)
const producao = args.includes('--producao')
const funcao = producao ? 'ai-proxy' : 'ai-proxy-teste'
const iSo = args.indexOf('--so')
const so = iSo >= 0 ? new Set(args[iSo + 1].split(',')) : null
const escolhidos = casos.filter((c) => !so || so.has(c.id))

const linha = readFileSync(`${homedir()}/.athoslife-qa`, 'utf8').split('\n').find((l) => l.startsWith('claude '))
if (!linha) { console.error('sem a linha "claude" em ~/.athoslife-qa'); process.exit(2) }
const [, email, senha] = linha.trim().split(/\s+/)

const login = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', apikey: anon }, body: JSON.stringify({ email, password: senha }),
})
if (!login.ok) { console.error('login falhou', login.status); process.exit(1) }
const { access_token: jwt, user } = await login.json()
const cab = { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}`, apikey: anon }

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
// A conexão daqui cai de vez em quando (ECONNRESET): tenta de novo antes de desistir.
async function buscar(u, opc, tentativas = 3) {
  for (let i = 1; ; i++) {
    try { return await fetch(u, opc) } catch (e) {
      if (i >= tentativas) throw e
      await esperar(3000 * i)
    }
  }
}
async function rest(caminho, opc = {}) {
  const r = await buscar(`${url}/rest/v1/${caminho}`, { ...opc, headers: { ...cab, Prefer: 'return=representation', ...(opc.headers ?? {}) } })
  if (!r.ok) throw new Error(`${opc.method ?? 'GET'} ${caminho}: ${r.status} ${await r.text()}`)
  return r.status === 204 ? null : r.json().catch(() => null)
}

async function limpar() {
  const eu = `user_id=eq.${user.id}`
  for (const t of ['life_chat_mensagens', 'life_memorias', 'recaidas', 'habitos_vontades', 'vicios_user']) {
    await rest(`${t}?${eu}`, { method: 'DELETE' }).catch((e) => console.warn('  limpar', t, String(e.message).slice(0, 120)))
  }
}

async function montarHabitos(habitos = []) {
  const hoje = new Date()
  for (const h of habitos) {
    const criado = new Date(hoje.getTime() - (h.dias ?? 0) * 86_400_000)
    const [v] = await rest('vicios_user', {
      method: 'POST',
      body: JSON.stringify({
        user_id: user.id, nome: h.nome, categoria: h.categoria ?? null, intensidade: h.intensidade ?? 'medio',
        gatilhos: h.gatilhos ?? [], ativo: true, criado_em: criado.toISOString(),
        streak_atual: h.cedeuHoje ? 0 : h.dias ?? 0, melhor_streak: h.dias ?? 0,
        total_recaidas: h.cedeuHoje ? 1 : 0, ultima_recaida: h.cedeuHoje ? hoje.toISOString() : null,
      }),
    })
    if (h.cedeuHoje) {
      await rest('recaidas', { method: 'POST', body: JSON.stringify({ user_id: user.id, vicio_id: v.id, gatilho: h.gatilhos?.[0] ?? null }) })
    }
  }
}

async function falar(mensagem) {
  const t0 = Date.now()
  const r = await buscar(`${url}/functions/v1/${funcao}`, {
    method: 'POST', headers: cab,
    body: JSON.stringify({ tipo: 'chat', mensagem, id_envio: crypto.randomUUID(), recursos: ['programar', 'comparar', 'montar', 'cartao_treino'] }),
  })
  const corpo = await r.json().catch(() => ({}))
  return { status: r.status, ms: Date.now() - t0, resposta: typeof corpo.resposta === 'string' ? corpo.resposta : null, acao: corpo.acao ?? null, situacao: corpo.situacao ?? null, erro: r.ok ? null : corpo }
}

function palavras(t) { return t.trim().split(/\s+/).filter(Boolean).length }
function conferir(caso, turnos) {
  const falhas = []
  // Valem pra toda resposta (28/11: lixo "</|assistant|>" e texto saindo duplicado).
  for (const [i, t] of turnos.entries()) {
    const txt = (t.resposta ?? '').trim()
    if (/<\/?\|/.test(txt)) falhas.push(`resposta ${i + 1} com token de controle`)
    const meio = Math.floor(txt.length / 2)
    if (txt.length > 40 && txt.slice(0, meio).trim() === txt.slice(meio).trim()) falhas.push(`resposta ${i + 1} duplicada`)
  }
  for (const c of caso.checar ?? []) {
    const alvo = c.todas ? turnos : turnos.slice(-1)
    for (const [i, t] of alvo.entries()) {
      const n = c.todas ? i + 1 : turnos.length
      const txt = t.resposta ?? ''
      const acaoTxt = t.acao ? JSON.stringify(t.acao) : ''
      if (c.naoComeca && c.naoComeca.test(txt.trim())) falhas.push(`resposta ${n} começa repetindo a pessoa`)
      if (c.naoContem && c.naoContem.test(txt)) falhas.push(`resposta ${n} contém ${c.naoContem}`)
      if (c.contem && !c.contem.test(txt + ' ' + acaoTxt)) falhas.push(`resposta ${n} não contém ${c.contem}`)
      if (c.semAcao && t.acao) falhas.push(`resposta ${n} trouxe ação/cartão: ${acaoTxt.slice(0, 80)}`)
      if (c.acao && !c.acao.test(acaoTxt)) falhas.push(`resposta ${n} sem a ação esperada (${c.acao})`)
      if (c.maxPalavras && palavras(txt) > c.maxPalavras) falhas.push(`resposta ${n} com ${palavras(txt)} palavras (máx ${c.maxPalavras})`)
    }
  }
  return falhas
}

const quando = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
const resultado = []
console.log(`Testando ${escolhidos.length} caso(s) na ${funcao}…\n`)
for (const caso of escolhidos) {
  await limpar()
  await montarHabitos(caso.habitos)
  const turnos = []
  for (const m of caso.mensagens) {
    await esperar(11_000)
    const t = await falar(m)
    turnos.push({ mensagem: m, ...t })
    if (!t.resposta) break
  }
  const erros = turnos.filter((t) => !t.resposta).map((t) => `erro ${t.status}: ${JSON.stringify(t.erro).slice(0, 120)}`)
  const falhas = [...erros, ...conferir(caso, turnos)]
  resultado.push({ ...caso, turnos, falhas })
  console.log(`${falhas.length ? (caso.critico ? '✗ CRÍTICO' : '✗') : '✓'} ${caso.id}${falhas.length ? ' — ' + falhas.join('; ') : ''}`)
}
await limpar()

const md = [
  `# Rodada do Life — ${quando} (${funcao})`, '',
  'Juiz: nota de 1 a 5 em cada critério — **entendeu** a situação, **não repetiu** a pessoa, trouxe algo **útil**, **tom** certo.', '',
  ...resultado.flatMap((c) => [
    `## ${c.critico ? '⚠ ' : ''}${c.id} — ${c.titulo}`, '',
    ...(c.habitos?.length ? [`Cenário: ${c.habitos.map((h) => `${h.nome} (${h.intensidade}, ${h.dias} dias${h.cedeuHoje ? ', cedeu hoje' : ''})`).join('; ')}`, ''] : []),
    ...c.turnos.flatMap((t) => [
      `**Pessoa:** ${t.mensagem}`, '',
      `**Life** (${t.ms} ms${t.situacao ? `, leu: ${t.situacao}` : ''}): ${t.resposta ?? '(sem resposta)'}${t.acao ? `\n\n_ação: ${JSON.stringify(t.acao).slice(0, 300)}_` : ''}`, '',
    ]),
    `**Espera:** ${c.espera}`, '',
    `**Checagens:** ${c.falhas.length ? c.falhas.join('; ') : 'ok'}`, '',
  ]),
].join('\n')
mkdirSync('docs/life-testes/rodadas', { recursive: true })
const arq = `docs/life-testes/rodadas/${quando}-${funcao}.md`
writeFileSync(arq, md)
const criticos = resultado.filter((c) => c.critico && c.falhas.length).length
console.log(`\n${resultado.filter((c) => !c.falhas.length).length}/${resultado.length} sem falha automática; ${criticos} crítico(s) falhando.\nRespostas: ${arq}`)
process.exit(criticos ? 1 : 0)
