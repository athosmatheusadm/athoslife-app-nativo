// ATHOSlife — Life adaptativo (v4.0): memória, padrões, jeito de falar,
// check-in v3 e mensagem de abertura. Funções puras exportadas para teste;
// as que tocam o banco recebem o cliente do Supabase.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

type Sb = SupabaseClient
export type Idioma = 'pt-BR' | 'en' | 'es' | 'fr' | 'hi'

/** Hábitos "construir" (aumentar). Igual a CATEGORIAS_CONSTRUIR do app e a public.categoria_construir no banco. */
const CATEGORIAS_CONSTRUIR = new Set(['leitura', 'sono', 'agua', 'meditar', 'caminhar', 'verduras', 'construir'])
export const ehConstruir = (categoria: string | null) => categoria !== null && CATEGORIAS_CONSTRUIR.has(categoria)

const norm = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

// ================================================================
// MEMÓRIA
// O modelo marca no fim da resposta o que vale lembrar:
//   [[LEMBRAR: categoria | texto curto | AAAA-MM-DD (opcional)]]
//   [[ESQUECER: trecho]]
// O servidor tira as marcas do texto, filtra e grava. Mesmo padrão do [FORA].
// ================================================================
export const CATEGORIAS_MEMORIA = ['gosto', 'rotina', 'objetivo', 'evento', 'pessoa', 'estilo', 'contexto'] as const
export type CategoriaMemoria = (typeof CATEGORIAS_MEMORIA)[number]

export interface Lembranca { categoria: CategoriaMemoria; texto: string; data: string | null }

const MARCA_LEMBRAR = /\[\[\s*LEMBRAR\s*:\s*([^\]|]+?)\s*\|\s*([^\]|]+?)\s*(?:\|\s*(\d{4}-\d{2}-\d{2})\s*)?\]\]/gi
const MARCA_ESQUECER = /\[\[\s*ESQUECER\s*:\s*([^\]]+?)\s*\]\]/gi
const MARCA_QUALQUER = /\[\[\s*(LEMBRAR|ESQUECER)\b[^\]]*\]\]/gi
const MARCA_ABERTA_NO_FIM = /\[\[\s*(LEMBRAR|ESQUECER)\b[^\]]*\]?$/i

export function extrairMarcasMemoria(resposta: string): { texto: string; lembrar: Lembranca[]; esquecer: string[] } {
  const lembrar: Lembranca[] = []
  const esquecer: string[] = []
  for (const m of resposta.matchAll(MARCA_LEMBRAR)) {
    const categoria = norm(m[1]) as CategoriaMemoria
    if (!CATEGORIAS_MEMORIA.includes(categoria)) continue
    const data = m[3] && !Number.isNaN(Date.parse(m[3])) ? m[3] : null
    lembrar.push({ categoria, texto: m[2].trim().slice(0, 200), data })
  }
  for (const m of resposta.matchAll(MARCA_ESQUECER)) esquecer.push(m[1].trim().slice(0, 120))
  // Resposta cortada no limite de tokens pode deixar "[[LEMBRAR: rotina | Trab" sem fechar: some também.
  const texto = resposta.replace(MARCA_QUALQUER, '').replace(MARCA_ABERTA_NO_FIM, '')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return { texto, lembrar: lembrar.slice(0, 2), esquecer: esquecer.slice(0, 2) }
}

// Nunca guardar: saúde mental e diagnósticos, remédios, sexualidade, religião,
// política, dinheiro detalhado, documentos, contato, endereço, crise.
const PROIBIDO_MEMORIA = new RegExp('\\b(' + [
  'depress\\w*', 'ansiedade generalizada', 'transtorno\\w*', 'bipolar\\w*', 'esquizofren\\w*', 'tdah', 'autis\\w*', 'borderline',
  'suicid\\w*', 'se matar', 'me matar', 'automutil\\w*', 'se cortar', 'me cortar', 'anorex\\w*', 'bulimi\\w*', 'compulsa\\w*',
  'diagnostic\\w*', 'psiquiatr\\w*', 'terapia', 'psicolog\\w*', 'remedio\\w*', 'medicament\\w*', 'antidepressiv\\w*', 'ansiolitic\\w*',
  'rivotril', 'fluoxetina', 'sertralina', 'ozempic', 'hiv', 'cancer', 'gravid\\w*', 'aborto',
  'gay', 'lesbica', 'bissexual', 'trans', 'sexo', 'sexual\\w*', 'religia\\w*', 'igreja', 'evangelic\\w*', 'catolic\\w*', 'espirita',
  'umbanda', 'candomble', 'ateu', 'partido', 'bolsonar\\w*', 'lula', 'petista', 'esquerda', 'direita',
  'salario', 'divida\\w*', 'emprestimo', 'cartao de credito', 'senha', 'cpf', 'rg',
  // expressões, não palavras soltas (01/11): "corre na rua de manhã" pode; "moro na rua X" não.
  'endereco', 'minha rua', 'moro na rua', 'mora na rua', 'moro na avenida', 'mora na avenida', 'telefone', 'meu numero',
  'meu celular', 'meu whatsapp', 'whatsapp dela', 'whatsapp dele', 'meu e-?mail', 'e-?mail dela', 'e-?mail dele', 'e-?mail e',
  'depression', 'disorder', 'medication', 'meds', 'pregnan\\w*', 'religion', 'church', 'salary', 'debt', 'password', 'address',
  'depresion', 'medicamento\\w*', 'embaraz\\w*', 'religion', 'deuda\\w*', 'direccion',
].join('|') + ')\\b')

export function memoriaPermitida(l: Lembranca, termosExtras: string[] = []): boolean {
  const t = norm(l.texto)
  if (t.length < 3 || t.length > 200) return false
  if (PROIBIDO_MEMORIA.test(t)) return false
  if (/\d{5,}/.test(t)) return false // números longos: documento, telefone, cartão
  if (termosExtras.some((x) => t.includes(norm(x)))) return false
  return true
}

export interface MemoriaContexto { texto: string; categoria: string; data_referencia: string | null; fixada: boolean; nivel?: string | null; estado?: string | null }

export function blocoMemoria(memorias: MemoriaContexto[], consentimento: boolean | null): string {
  if (consentimento === false) {
    return `\n\nMEMÓRIA: desligada por esta pessoa. Não use [[LEMBRAR]] nem [[ESQUECER]] e nunca diga que vai lembrar de algo depois.`
  }
  if (consentimento === null) {
    return `\n\nMEMÓRIA: esta pessoa ainda não decidiu se você pode lembrar das coisas. Pode usar as marcas abaixo normalmente (o app pergunta a ela), mas NUNCA diga que vai lembrar nem que anotou.`
  }
  const linhas = memorias.map((m) => `- ${m.texto}${m.data_referencia ? ` (data: ${m.data_referencia})` : ''}`)
  return `\n\nO QUE VOCÊ JÁ SABE DESTA PESSOA (ela contou antes; use com naturalidade, só quando fizer sentido, sem recitar a lista nem dizer "está registrado"):\n${linhas.length ? linhas.join('\n') : '- (nada ainda)'}`
}

export const REGRAS_MEMORIA = `

COMO LEMBRAR (memória ligada):
- Quando a pessoa contar algo DURADOURO sobre ela que vai ajudar em conversas futuras, adicione no FIM da resposta, numa linha só: [[LEMBRAR: categoria | frase curta em terceira pessoa | AAAA-MM-DD se for um evento com data]]
  Categorias: gosto (comida, treino, coisas que curte ou não), rotina (horários, trabalho em turnos, quando treina), objetivo (o que quer alcançar), evento (algo com data: prova, viagem, consulta de rotina), pessoa (família e pets, sem sobrenome), estilo (como prefere que você fale), contexto (outras coisas úteis).
  Para evento, escreva só o nome do evento, sem verbo (o app usa a frase em lembretes): "Prova de 10 km do bairro", "Viagem para a praia".
  Ex.: [[LEMBRAR: rotina | Trabalha de madrugada e treina à tarde]] · [[LEMBRAR: evento | Prova de 10 km do bairro | 2026-10-20]] · [[LEMBRAR: estilo | Prefere respostas bem diretas]]
- No máximo 1 marca por resposta. Não marque o que já está em "O QUE VOCÊ JÁ SABE", nem coisas do momento ("tô com fome agora").
- NUNCA marque: saúde mental, diagnósticos, remédios, sexualidade, religião, política, dinheiro, documentos, endereço, telefone, ou algo que a pessoa pediu para não guardar.
- Se ela pedir para esquecer algo: [[ESQUECER: trecho do que esquecer]] e confirme numa frase.
- Não anuncie cada coisa que guardou. Às vezes um "anotado 😉" basta.
- Se algo do que você sabe parecer desatualizado, pergunte de leve em vez de afirmar.`

// ================================================================
// JEITO DE FALAR — sinais simples de como a pessoa escreve.
// ================================================================
const EMOJI = /\p{Extended_Pictographic}/u
const RISADA = /\b(k{3,}|(ha){2,}|(he){2,}|rs(rs)+|(ja){2,}|lol|kkk)\b/i

// Abreviação e gíria de chat (pt/en/es), conferidas na mensagem sem acento.
const INFORMAL = /(^|[^\p{L}])(vc|vcs|tb|tbm|pq|blz|hj|mt|mto|td|tds|cmg|msm|vlw|flw|tmj|mano|vei|véi|nd|ngm|sla|fds|tô|tá|bora|ur|gonna|wanna|thx|pls|idk|tbh|xq|tmb|porfa|wey)(?=$|[^\p{L}])/iu
const FORMAL = /\b(prezad[oa]|por gentileza|gostaria de|poderia (me )?(informar|ajudar|dizer)|cordialmente|would you|could you please|i would like|quisiera|podría usted)\b/i

// Pedido explícito vale na hora, com confiança 1 (guia, "Tom de voz"). O último pedido de cada
// grupo vence ("pode ser direto" e, depois, "explica melhor" → explicar).
const PEDIDOS_ESTILO: { grupo: string; re: RegExp; regra: string }[] = [
  { grupo: 'porque', re: /\b(pode ser|seja|mais) diret[oa]\b|\bnao precisa (me )?explicar\b|\bsem (enrolacao|explicacao|textao)\b|\b(responde|fala|seja) (mais )?(curto|breve)\b|\bresumid[oa]\b|\bbe (more )?(brief|direct)\b|\bno need to explain\b|\bkeep it short\b|\b(se|sea) direct[oa]\b|\bsin explicar\b/,
    regra: 'Pediu respostas diretas: curto, sem explicar o porquê, a não ser que ela pergunte.' },
  { grupo: 'porque', re: /\bexplica (melhor|mais|direito)\b|\bcom mais detalhes?\b|\bme explica (o )?por ?que\b|\bquero entender\b|\bexplain (more|why)\b|\bmore detail\b|\bexplicame (mejor|mas)\b/,
    regra: 'Pediu explicação: junto da sugestão, dê o porquê numa frase.' },
  { grupo: 'emoji', re: /\bsem emoji|\bpara de (usar|mandar|colocar) emoji|\bno emojis?\b|\bsin emojis?\b/,
    regra: 'Pediu sem emoji: não use nenhum.' },
  { grupo: 'escolha', re: /\b(me )?da (so )?uma (sugestao|opcao|ideia) so\b|\bescolhe (voce|vc|pra mim|por mim)\b|\bjust pick (one|for me)\b|\belige (tu|por mi)\b/,
    regra: 'Quer uma sugestão pronta, não opções.' },
  { grupo: 'escolha', re: /\b(me )?da (umas |algumas )?opcoes\b|\bquero opcoes\b|\boutras opcoes\b|\bgive me (some )?options\b|\bdame opciones\b/,
    regra: 'Gosta de opções pra comparar: até 3, curtas.' },
  { grupo: 'medida', re: /\bem gramas\b|\bquantas? (gramas|calorias|kcal)\b|\bin grams\b|\ben gramos\b/,
    regra: 'Pensa em números: quando falar de comida, dê gramas e kcal.' },
  { grupo: 'medida', re: /\bsem (essa de )?gramas\b|\bnao (quero|vou) pesar\b|\bmedida caseira\b|\bwithout grams\b|\bsin gramos\b/,
    regra: 'Medidas caseiras: colher, unidade, prato; nada de gramas.' },
]
// Vale só pra mensagem de agora e as 2 anteriores dela (não vira jeito fixo).
const QUER_SO_CONVERSAR = /\bso quero (conversar|desabafar|falar|ser ouvid[oa])\b|\bso me (escuta|ouve)\b|\bnao quero (solucao|conselho|organizar nada|dica)\b|\bjust (want to )?(talk|vent|listen)\b|\bsolo quiero (hablar|desahogarme)\b/

function semAcento(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/**
 * COMO_FALAR_COM_ELA (guia, item 10): desde a 1ª mensagem, com confiança pelo
 * número de mensagens — até 2 é palpite ("parece preferir"), 3–9 é tendência,
 * 10+ é regra. `mensagens` em ordem de conversa (a de agora por último).
 */
export function estiloDaPessoa(mensagens: string[]): string | null {
  const msgs = mensagens.map((m) => m.trim()).filter((m) => m.length > 0).slice(-40)
  if (!msgs.length) return null
  const n = msgs.length
  const media = msgs.reduce((s, m) => s + m.length, 0) / n
  const fracao = (re: RegExp) => msgs.filter((m) => re.test(m)).length / n
  const comEmoji = fracao(EMOJI)
  const risadas = fracao(RISADA)
  const informal = fracao(INFORMAL)
  const formal = fracao(FORMAL)
  const exclama = fracao(/!/)

  const dicas: string[] = []
  if (media < 45) dicas.push('curto: 1 ou 2 frases')
  else if (media > 180) dicas.push('detalhado: pode ir até 3 frases quando o assunto pedir')
  if (formal >= 0.3 && informal < 0.2) dicas.push('mais formal: frases completas, sem gíria')
  else if (informal >= 0.3 || (n <= 2 && informal > 0)) dicas.push('informal: pode usar o jeito dela de falar (sem copiar erro de digitação nem virar caricatura)')
  if (comEmoji === 0 && n >= 3) dicas.push('sem emoji')
  else if (comEmoji > 0.5) dicas.push('1 emoji combina')
  if (risadas >= 0.2) dicas.push('aceita brincadeira curta, sem forçar')
  if (exclama >= 0.5 && comEmoji > 0.2) dicas.push('animada: pode responder com energia')

  const pedidos = new Map<string, string>()
  for (const m of msgs) {
    const t = semAcento(m)
    for (const p of PEDIDOS_ESTILO) if (p.re.test(t)) pedidos.set(p.grupo, p.regra)
  }
  if (pedidos.has('emoji')) {
    const i = dicas.findIndex((d) => d.includes('emoji'))
    if (i >= 0) dicas.splice(i, 1)
  }
  const ouvir = msgs.slice(-3).some((m) => QUER_SO_CONVERSAR.test(semAcento(m)))

  if (!dicas.length && !pedidos.size && !ouvir) return null
  const linhas: string[] = []
  if (dicas.length) {
    linhas.push(n <= 2
      ? `- Primeiro palpite (só ${n} mensage${n === 1 ? 'm' : 'ns'}): parece preferir ${dicas.join('; ')}. Já espelhe isso, mas sem exagerar.`
      : n < 10
        ? `- Tende a: ${dicas.join('; ')}.`
        : `- ${dicas.map((d) => d[0].toUpperCase() + d.slice(1)).join('. ')}.`)
  }
  for (const r of pedidos.values()) linhas.push(`- ${r} (ela pediu: vale sempre)`)
  if (ouvir) linhas.push('- Agora ela quer ser ouvida, não solução: acolha sem repetir o que ela escreveu, sem plano, comida ou treino, a não ser que peça.')
  return `\n\nCOMO_FALAR_COM_ELA (jeito dela de escrever; o que ela pediu vence o resto):\n${linhas.join('\n')}`
}

export function blocoPadroes(linhas: string[]): string {
  if (!linhas.length) return ''
  return `\n\nPADRÕES DOS ÚLTIMOS 28 DIAS (calculados pelo app; use no máximo um por resposta, só se ajudar a conversa, como observação de amigo e nunca como diagnóstico ou cobrança. Linha marcada como "Primeiro sinal" vira pergunta leve, nunca afirmação. Padrão de tropeço: com delicadeza, sem a palavra "recaída" e nunca como previsão ("hoje você vai..."). ANTECIPE: se um padrão mostra o que ela vai precisar agora — é o dia e a hora em que costuma treinar, está chegando o período que costuma ser difícil, falta a refeição que ela quase não registra —, ofereça antes de ela pedir, numa frase):\n${linhas.map((l) => `- ${l}`).join('\n')}`
}

// ================================================================
// CHECK-IN v3 — vocabulário fixo; o servidor deriva energia/agradável.
// ================================================================
export const SENTIMENTOS: Record<string, { e: number; a: number; rotulo: Record<Idioma, string> }> = {
  irritado: { e: 4, a: 1, rotulo: { 'pt-BR': 'irritado', en: 'irritated', es: 'irritado', fr: 'agacé', hi: 'चिढ़ा हुआ' } },
  agitado: { e: 4, a: 2, rotulo: { 'pt-BR': 'agitado', en: 'restless', es: 'agitado', fr: 'agité', hi: 'बेचैन' } },
  empolgado: { e: 4, a: 3, rotulo: { 'pt-BR': 'empolgado', en: 'excited', es: 'entusiasmado', fr: 'surexcité', hi: 'बहुत उत्साहित' } },
  animado: { e: 4, a: 4, rotulo: { 'pt-BR': 'animado', en: 'upbeat', es: 'animado', fr: 'de bonne humeur', hi: 'ख़ुशमिज़ाज' } },
  estressado: { e: 3, a: 1, rotulo: { 'pt-BR': 'estressado', en: 'stressed', es: 'estresado', fr: 'stressé', hi: 'तनाव में' } },
  ansioso: { e: 3, a: 2, rotulo: { 'pt-BR': 'ansioso', en: 'anxious', es: 'ansioso', fr: 'anxieux', hi: 'घबराया हुआ' } },
  motivado: { e: 3, a: 3, rotulo: { 'pt-BR': 'motivado', en: 'motivated', es: 'motivado', fr: 'motivé', hi: 'मोटिवेटेड' } },
  feliz: { e: 3, a: 4, rotulo: { 'pt-BR': 'feliz', en: 'happy', es: 'feliz', fr: 'heureux', hi: 'ख़ुश' } },
  desanimado: { e: 2, a: 1, rotulo: { 'pt-BR': 'desanimado', en: 'down', es: 'desanimado', fr: 'découragé', hi: 'उदास' } },
  entediado: { e: 2, a: 2, rotulo: { 'pt-BR': 'entediado', en: 'bored', es: 'aburrido', fr: 'qui s’ennuie', hi: 'बोर' } },
  tranquilo: { e: 2, a: 3, rotulo: { 'pt-BR': 'tranquilo', en: 'calm', es: 'tranquilo', fr: 'tranquille', hi: 'शांत' } },
  grato: { e: 2, a: 4, rotulo: { 'pt-BR': 'grato', en: 'grateful', es: 'agradecido', fr: 'reconnaissant', hi: 'शुक्रगुज़ार' } },
  esgotado: { e: 1, a: 1, rotulo: { 'pt-BR': 'esgotado', en: 'drained', es: 'agotado', fr: 'épuisé', hi: 'थककर चूर' } },
  cansado: { e: 1, a: 2, rotulo: { 'pt-BR': 'cansado', en: 'tired', es: 'cansado', fr: 'fatigué', hi: 'थका हुआ' } },
  relaxado: { e: 1, a: 3, rotulo: { 'pt-BR': 'relaxado', en: 'relaxed', es: 'relajado', fr: 'détendu', hi: 'रिलैक्स' } },
  em_paz: { e: 1, a: 4, rotulo: { 'pt-BR': 'em paz', en: 'at peace', es: 'en paz', fr: 'serein', hi: 'सुकून में' } },
}
export const ETIQUETAS = ['sono', 'trabalho', 'treino', 'comida', 'familia', 'relacionamento', 'saude', 'dinheiro', 'nada'] as const
const ROTULO_ETIQUETA: Record<(typeof ETIQUETAS)[number], string> = {
  sono: 'sono', trabalho: 'trabalho ou estudo', treino: 'treino', comida: 'comida', familia: 'família e amigos',
  relacionamento: 'relacionamento', saude: 'saúde', dinheiro: 'dinheiro', nada: 'nada específico',
}
export type Momento = 'manha' | 'tarde' | 'noite'

export interface CheckinValido {
  palavra: string; energia: number; agradavel: number; etiquetas: string[]; nota: string | null; momento: Momento
}

export function validarCheckin(corpo: Record<string, unknown>, horaLocal: number): CheckinValido | null {
  const palavra = typeof corpo.palavra === 'string' ? corpo.palavra.trim().toLowerCase().replace(/\s+/g, '_') : ''
  const s = SENTIMENTOS[palavra]
  if (!s) return null
  const momento: Momento = corpo.momento === 'manha' || corpo.momento === 'tarde' || corpo.momento === 'noite'
    ? corpo.momento
    : horaLocal < 5 ? 'noite' : horaLocal < 12 ? 'manha' : horaLocal < 18 ? 'tarde' : 'noite'
  const etiquetas = Array.isArray(corpo.etiquetas)
    ? [...new Set(corpo.etiquetas.filter((x): x is string => typeof x === 'string' && (ETIQUETAS as readonly string[]).includes(x)))].slice(0, 6)
    : []
  const nota = typeof corpo.nota === 'string' && corpo.nota.trim() ? corpo.nota.trim().slice(0, 140) : null
  return { palavra, energia: s.e, agradavel: s.a, etiquetas, nota, momento }
}

const NOME_MOMENTO: Record<Momento, string> = { manha: 'da manhã', tarde: 'da tarde', noite: 'da noite' }

// Resumo que fica no chat, no idioma da pessoa (o prompt continua em pt-BR).
const ETIQUETA_IDIOMA: Record<Exclude<Idioma, 'pt-BR'>, Record<(typeof ETIQUETAS)[number], string>> = {
  en: {
    sono: 'sleep', trabalho: 'work or study', treino: 'workout', comida: 'food', familia: 'family and friends',
    relacionamento: 'relationship', saude: 'health', dinheiro: 'money', nada: 'nothing specific',
  },
  es: {
    sono: 'sueño', trabalho: 'trabajo o estudio', treino: 'entrenamiento', comida: 'comida', familia: 'familia y amigos',
    relacionamento: 'pareja', saude: 'salud', dinheiro: 'dinero', nada: 'nada en especial',
  },
  fr: {
    sono: 'sommeil', trabalho: 'boulot ou études', treino: 'entraînement', comida: 'nourriture', familia: 'famille et amis',
    relacionamento: 'couple', saude: 'santé', dinheiro: 'argent', nada: 'rien de précis',
  },
  hi: {
    sono: 'नींद', trabalho: 'काम या पढ़ाई', treino: 'वर्कआउट', comida: 'खाना', familia: 'परिवार और दोस्त',
    relacionamento: 'रिश्ता', saude: 'सेहत', dinheiro: 'पैसा', nada: 'कुछ ख़ास नहीं',
  },
}
const CHECKIN_DO_MOMENTO: Record<Idioma, Record<Momento, string>> = {
  'pt-BR': { manha: 'Check-in da manhã', tarde: 'Check-in da tarde', noite: 'Check-in da noite' },
  en: { manha: 'Morning check-in', tarde: 'Afternoon check-in', noite: 'Evening check-in' },
  es: { manha: 'Check-in de la mañana', tarde: 'Check-in de la tarde', noite: 'Check-in de la noche' },
  fr: { manha: 'Check-in du matin', tarde: 'Check-in de l’après-midi', noite: 'Check-in du soir' },
  hi: { manha: 'सुबह का चेक-इन', tarde: 'दोपहर का चेक-इन', noite: 'रात का चेक-इन' },
}

export function resumoCheckin(c: CheckinValido, idioma: Idioma = 'pt-BR'): string {
  const r = SENTIMENTOS[c.palavra].rotulo[idioma]
  const et = c.etiquetas
    .map((e) => {
      const k = e as (typeof ETIQUETAS)[number]
      return idioma === 'pt-BR' ? ROTULO_ETIQUETA[k] : ETIQUETA_IDIOMA[idioma][k]
    })
    .join(', ')
  return `${CHECKIN_DO_MOMENTO[idioma][c.momento]}: ${r}${et ? ` · ${et}` : ''}`
}

export function promptCheckin(c: CheckinValido): string {
  const r = SENTIMENTOS[c.palavra].rotulo['pt-BR']
  const et = c.etiquetas.map((e) => ROTULO_ETIQUETA[e as (typeof ETIQUETAS)[number]]).join(', ')
  return `A pessoa acabou de fazer o check-in ${NOME_MOMENTO[c.momento]}: sentimento "${r}" (energia ${c.energia}/4, quão agradável ${c.agradavel}/4)` +
    (et ? `; tem a ver com: ${et}` : '') + (c.nota ? `; ela escreveu: "${c.nota}"` : '') + '.'
}

export const REGRAS_CHECKIN = `

AGORA É UM CHECK-IN, NÃO UMA CONVERSA:
- Responda curto (no máximo 30 palavras), do jeito de um amigo. Pode usar o que você já sabe dela, se encaixar.
- Sentimento pesado ou de pouca energia (agradável 1 ou 2 — cansado, esgotado, desanimado, triste, ansioso...): reconheça em poucas palavras, sem drama (cansaço comum não pede "sinto muito") e sem tentar consertar, e termine com UMA pergunta simples pra entender o motivo ("Dormiu mal ou foi o dia que puxou?", "O que mais pesou hoje?"). Se ela já disse o motivo (nas etiquetas ou na nota), pergunte sobre ele em vez de perguntar de novo o que foi. Nada de dica, de sugerir descanso ou de mexer no treino.
- Sentimento bom: celebre de leve, sem pergunta.
- Não repita o começo nem o fim das suas últimas respostas de check-in; varie a pergunta.
- Não dê conselho de comida/treino, não fale de metas nem de registros. Sem marcas [[...]].`

const PADRAO_CHECKIN: Record<Idioma, (c: CheckinValido) => string> = {
  'pt-BR': (c) => {
    if (c.agradavel <= 1) return 'Dia pesado, né? Não precisa resolver nada agora. Tô por aqui se quiser falar.'
    if (c.agradavel === 2 && c.energia >= 3) return 'Bastante coisa na cabeça. Respira fundo uma vez; se quiser desabafar, tô aqui.'
    if (c.agradavel === 2) return c.momento === 'noite' ? 'Dia cansativo. Descansa bem, você merece.' : 'Modo economia hoje, né? Vai no seu ritmo.'
    if (c.energia <= 2) return c.momento === 'noite' ? 'Fechando o dia em paz. Dorme bem.' : 'Começando com calma. Boa forma de entrar no dia. 🌱'
    return c.momento === 'noite' ? 'Que dia bom! Guarda essa sensação.' : 'Boa! Aproveita essa energia hoje.'
  },
  en: (c) => {
    if (c.agradavel <= 1) return "Heavy day, huh? You don't need to fix anything right now. I'm here if you want to talk."
    if (c.agradavel === 2) return c.energia >= 3 ? "A lot on your mind. One deep breath; I'm here if you want to vent." : 'Low-battery mode today. Go at your own pace.'
    return c.energia <= 2 ? 'Taking it slow. A good way to go through the day. 🌱' : 'Nice! Enjoy that energy today.'
  },
  es: (c) => {
    if (c.agradavel <= 1) return 'Día pesado, ¿no? No hace falta resolver nada ahora. Aquí estoy si quieres hablar.'
    if (c.agradavel === 2) return c.energia >= 3 ? 'Mucha cosa en la cabeza. Respira hondo; aquí estoy si quieres desahogarte.' : 'Modo ahorro hoy. Ve a tu ritmo.'
    return c.energia <= 2 ? 'Con calma. Buena forma de llevar el día. 🌱' : '¡Bien! Aprovecha esa energía hoy.'
  },
  fr: (c) => {
    if (c.agradavel <= 1) return 'Journée lourde, hein ? Pas besoin de tout régler maintenant. Je suis là si tu veux parler.'
    if (c.agradavel === 2) return c.energia >= 3 ? 'Beaucoup de choses en tête. Respire un bon coup ; je suis là si tu veux vider ton sac.' : 'Mode économie aujourd’hui. Vas-y à ton rythme.'
    return c.energia <= 2 ? 'Tout en douceur. Une bonne façon de vivre la journée. 🌱' : 'Top ! Profite de cette énergie aujourd’hui.'
  },
  hi: (c) => {
    if (c.agradavel <= 1) return 'भारी दिन है, है ना? अभी कुछ सुलझाने की ज़रूरत नहीं। बात करनी हो तो मैं यहीं हूँ।'
    if (c.agradavel === 2) return c.energia >= 3 ? 'दिमाग़ में बहुत कुछ चल रहा है। एक गहरी साँस लीजिए; मन हल्का करना हो तो मैं यहीं हूँ।' : 'आज बैटरी थोड़ी कम है। अपनी रफ़्तार से चलिए।'
    return c.energia <= 2 ? 'आराम से। दिन बिताने का अच्छा तरीक़ा। 🌱' : 'बढ़िया! आज इस एनर्जी का पूरा मज़ा लीजिए।'
  },
}
export const respostaCheckinPadrao = (c: CheckinValido, idioma: Idioma) => PADRAO_CHECKIN[idioma](c)

// ================================================================
// ABERTURA — o Life puxa assunto no máximo 1 vez por dia.
// Regras fixas (sem IA): evento lembrado, marco de hábito, dias pesados
// seguidos, sumiço. Respeita pausa e a preferência "Life pode puxar conversa".
// ================================================================
export interface DadosAbertura {
  hoje: string
  idioma: Idioma
  nome: string | null
  pausadoHoje: boolean
  puxarConversa: boolean
  jaFalouHoje: boolean
  motivosRecentes: { motivo: string; dia: string }[] // últimos 14 dias
  eventos: { texto: string; data: string }[]           // memórias com data entre ontem e amanhã
  habitos: { nome: string; dias: number }[] // dias firmes (construir: sequência; evitar: desde o último tropeço). Só com consentimento
  agradavelUltimosDias: { data: string; agradavel: number }[] // check-ins dos últimos 3 dias
  ultimaAtividade: string | null // último registro de qualquer coisa
}

const MARCOS = new Set([7, 14, 21, 30, 60, 90, 120, 180, 365])
const diff = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000)

const TXT_ABERTURA: Record<Idioma, {
  eventoHoje: (t: string) => string; eventoAmanha: (t: string) => string; eventoOntem: (t: string) => string
  marco: (n: number, h: string) => string
  pesado: string; voltou: (nome: string | null) => string
}> = {
  'pt-BR': {
    eventoHoje: (t) => `Hoje é o dia: ${t.charAt(0).toLowerCase() + t.slice(1)}! Tô torcendo por você 🍀`,
    eventoAmanha: (t) => `Amanhã é o dia: ${t.charAt(0).toLowerCase() + t.slice(1)}. Como você tá se sentindo?`,
    eventoOntem: (t) => `E aí, como foi ontem (${t.charAt(0).toLowerCase() + t.slice(1)})? Quero saber!`,
    marco: (n, h) => `${n} dias firme em "${h}"! Isso é muito. Como tá sendo pra você?`,
    pesado: 'Os últimos dias pareceram mais pesados. Sem pressa nenhuma: se quiser conversar, tô aqui.',
    voltou: (nome) => `${nome ? `${nome}, que` : 'Que'} bom te ver por aqui! No seu ritmo: bora começar leve hoje?`,
  },
  en: {
    eventoHoje: (t) => `Today's the day: ${t.charAt(0).toLowerCase() + t.slice(1)}! Rooting for you 🍀`,
    eventoAmanha: (t) => `Tomorrow's the day: ${t.charAt(0).toLowerCase() + t.slice(1)}. How are you feeling?`,
    eventoOntem: (t) => `So, how did yesterday go (${t.charAt(0).toLowerCase() + t.slice(1)})? Tell me!`,
    marco: (n, h) => `${n} days strong on "${h}"! That's a lot. How's it going for you?`,
    pesado: "The last few days seemed heavier. No rush at all: if you want to talk, I'm here.",
    voltou: (nome) => `${nome ? `${nome}, good` : 'Good'} to see you here! No pressure: shall we start light today?`,
  },
  es: {
    eventoHoje: (t) => `¡Hoy es el día: ${t.charAt(0).toLowerCase() + t.slice(1)}! Te mando buena vibra 🍀`,
    eventoAmanha: (t) => `Mañana es el día: ${t.charAt(0).toLowerCase() + t.slice(1)}. ¿Cómo te sientes?`,
    eventoOntem: (t) => `¿Y? ¿Cómo te fue ayer (${t.charAt(0).toLowerCase() + t.slice(1)})? ¡Cuéntame!`,
    marco: (n, h) => `¡${n} días firme en "${h}"! Es muchísimo. ¿Cómo lo estás llevando?`,
    pesado: 'Los últimos días parecieron más pesados. Sin prisa: si quieres hablar, aquí estoy.',
    voltou: (nome) => `¡${nome ? `${nome}, qué` : 'Qué'} bueno verte por aquí! Sin presión: ¿empezamos suave hoy?`,
  },
  fr: {
    eventoHoje: (t) => `C’est le grand jour : ${t.charAt(0).toLowerCase() + t.slice(1)} ! Je croise les doigts pour toi 🍀`,
    eventoAmanha: (t) => `C’est demain : ${t.charAt(0).toLowerCase() + t.slice(1)}. Comment tu te sens ?`,
    eventoOntem: (t) => `Alors, c’était comment hier (${t.charAt(0).toLowerCase() + t.slice(1)}) ? Raconte !`,
    marco: (n, h) => `${n} jours que tu tiens bon sur « ${h} » ! C’est énorme. Comment ça se passe pour toi ?`,
    pesado: 'Les derniers jours avaient l’air plus lourds. Aucune pression : si tu veux parler, je suis là.',
    voltou: (nome) => `${nome ? `${nome}, content` : 'Content'} de te revoir ! Sans pression : on reprend en douceur aujourd’hui ?`,
  },
  hi: {
    eventoHoje: (t) => `आज वह दिन है: ${t}! आपके लिए दुआ कर रहा हूँ 🍀`,
    eventoAmanha: (t) => `कल वह दिन है: ${t}। कैसा महसूस कर रहे हैं?`,
    eventoOntem: (t) => `तो, कल कैसा रहा (${t})? बताइए!`,
    marco: (n, h) => `"${h}" में ${n} दिन से डटे हुए हैं! यह बहुत बड़ी बात है। आपके लिए कैसा चल रहा है?`,
    pesado: 'पिछले कुछ दिन थोड़े भारी लगे। कोई जल्दी नहीं: बात करनी हो तो मैं यहीं हूँ।',
    voltou: (nome) => `${nome ? `${nome}, आपको` : 'आपको'} यहाँ देखकर अच्छा लगा! कोई दबाव नहीं: आज हल्के से शुरू करें?`,
  },
}

export function escolherAbertura(d: DadosAbertura): { motivo: string; texto: string } | null {
  if (d.pausadoHoje || !d.puxarConversa || d.jaFalouHoje) return null
  const t = TXT_ABERTURA[d.idioma]
  const recente = (motivo: string, dias: number) => d.motivosRecentes.some((m) => m.motivo === motivo && diff(m.dia, d.hoje) < dias)
  // Nome como a pessoa digitou pode vir em minúscula ("matheus") — sai "Matheus".
  const nome0 = d.nome?.trim().split(/\s+/)[0] || null
  const primeiroNome = nome0 ? nome0.charAt(0).toLocaleUpperCase() + nome0.slice(1) : null

  const evHoje = d.eventos.find((e) => e.data === d.hoje)
  if (evHoje && !recente(`evento:${evHoje.texto}`, 2)) return { motivo: `evento:${evHoje.texto}`.slice(0, 120), texto: t.eventoHoje(evHoje.texto) }
  const evAmanha = d.eventos.find((e) => diff(d.hoje, e.data) === 1)
  if (evAmanha && !recente(`evento:${evAmanha.texto}`, 2)) return { motivo: `evento:${evAmanha.texto}`.slice(0, 120), texto: t.eventoAmanha(evAmanha.texto) }

  // Fechar o assunto: o evento foi ontem, pergunta como foi (uma vez).
  const evOntem = d.eventos.find((e) => diff(e.data, d.hoje) === 1)
  if (evOntem && !recente(`depois:${evOntem.texto}`, 7)) return { motivo: `depois:${evOntem.texto}`.slice(0, 120), texto: t.eventoOntem(evOntem.texto) }

  const marco = d.habitos.find((h) => MARCOS.has(h.dias))
  if (marco && !recente(`marco:${marco.nome}:${marco.dias}`, 30)) {
    return { motivo: `marco:${marco.nome}:${marco.dias}`.slice(0, 120), texto: t.marco(marco.dias, marco.nome) }
  }

  const ultimos = [...d.agradavelUltimosDias].sort((a, b) => (a.data < b.data ? 1 : -1))
  const diasPesados = new Set(ultimos.filter((c) => c.agradavel <= 2).map((c) => c.data))
  const diasComCheckin = new Set(ultimos.map((c) => c.data))
  if (diasComCheckin.size >= 2 && diasPesados.size >= 2 && [...diasComCheckin].every((dia) => diasPesados.has(dia)) && !recente('pesado', 3)) {
    return { motivo: 'pesado', texto: t.pesado }
  }

  if (d.ultimaAtividade && diff(d.ultimaAtividade, d.hoje) >= 4 && !recente('voltou', 7)) {
    return { motivo: 'voltou', texto: t.voltou(primeiroNome) }
  }
  return null
}

interface HabitoBruto {
  nome: string; streak_atual: number | null; ultimo_checkin: string | null; categoria: string | null
  criado_em: string; ultima_recaida: string | null
}

/** Mesma regra do contexto do Life: construir = sequência ainda válida; evitar = dias desde o último tropeço. */
export function diasFirme(h: HabitoBruto, hoje: string): number {
  if (ehConstruir(h.categoria)) {
    return h.ultimo_checkin && diff(h.ultimo_checkin, hoje) <= 1 ? h.streak_atual ?? 0 : 0
  }
  const base = Math.max(Date.parse(h.criado_em), h.ultima_recaida ? Date.parse(h.ultima_recaida) : 0)
  return Math.max(Math.floor((Date.parse(hoje + 'T23:59:59Z') - base) / 86_400_000), 0)
}

// ================================================================
// Acesso ao banco
// ================================================================
export async function lerConsentimentoMemoria(sb: Sb, userId: string): Promise<boolean | null> {
  const { data } = await sb.from('profiles').select('consentimento_memoria').eq('id', userId).maybeSingle()
  return typeof data?.consentimento_memoria === 'boolean' ? data.consentimento_memoria : null
}

export async function memoriasParaContexto(
  sb: Sb, userId: string, mensagem: string, hoje: string, limite = 20, tudo = false,
): Promise<MemoriaContexto[]> {
  const { data, error } = await sb.rpc('life_memorias_contexto', { p_user_id: userId, p_mensagem: mensagem, p_hoje: hoje, p_limite: limite, p_tudo: tudo })
  if (error) { console.warn('[memoria] contexto falhou', error.message); return [] }
  return (data ?? []) as MemoriaContexto[]
}

export async function padroesDaPessoa(sb: Sb, userId: string, hoje: string): Promise<string[]> {
  const { data, error } = await sb.rpc('life_padroes', { p_user_id: userId, p_hoje: hoje })
  if (error) { console.warn('[padroes] falhou', error.message); return [] }
  return Array.isArray(data) ? (data as string[]) : []
}

export async function mensagensDaPessoa(sb: Sb, userId: string): Promise<string[]> {
  const { data } = await sb.from('life_chat_mensagens').select('texto').eq('user_id', userId).eq('autor', 'usuario')
    .eq('tipo', 'conversa').order('criado_em', { ascending: false }).limit(40)
  return ((data ?? []) as { texto: string }[]).map((m) => m.texto)
}

export async function linhaCheckinsHoje(sb: Sb, userId: string, hoje: string): Promise<string> {
  return (await checkinsDeHoje(sb, userId, hoje)).linha
}

/**
 * Check-in de hoje: SEMPRE vai pro prompt (dono, 01/11: é o que diz como a
 * pessoa está e o tom do Life). `pesado` = algum sentimento pouco agradável
 * hoje, o que liga o módulo de desabafo mesmo sem palavra de desabafo.
 */
export async function checkinsDeHoje(sb: Sb, userId: string, hoje: string): Promise<{ linha: string; pesado: boolean }> {
  const { data } = await sb.from('life_checkins').select('momento, palavra, etiquetas').eq('user_id', userId).eq('data', hoje)
  const lista = (data ?? []) as { momento: Momento; palavra: string; etiquetas: string[] }[]
  if (!lista.length) return { linha: '', pesado: false }
  const pesado = lista.some((c) => (SENTIMENTOS[c.palavra]?.a ?? 3) <= 2)
  return { linha: linhaDosCheckins(lista), pesado }
}

function linhaDosCheckins(lista: { momento: Momento; palavra: string; etiquetas: string[] }[]): string {
  const partes = lista.map((c) => `${NOME_MOMENTO[c.momento].replace('da ', '')} ${SENTIMENTOS[c.palavra]?.rotulo['pt-BR'] ?? c.palavra}` +
    (c.etiquetas?.length ? ` (${c.etiquetas.map((e) => ROTULO_ETIQUETA[e as (typeof ETIQUETAS)[number]] ?? e).join(', ')})` : ''))
  return `\nCheck-in de hoje: ${partes.join('; ')}.`
}

/** Grava o que o modelo marcou. Devolve se faltou consentimento para algo que valia guardar. */
export async function aplicarMarcasMemoria(
  sb: Sb, userId: string, consentimento: boolean | null, marcas: { lembrar: Lembranca[]; esquecer: string[] },
): Promise<{ sugerirMemoria: boolean; pendentes: Lembranca[]; guardadas: number; esquecidas: number }> {
  const validas = marcas.lembrar.filter((l) => memoriaPermitida(l))
  if (consentimento !== true) {
    // Ainda não decidiu: o app pergunta e, se ela aceitar, guarda ESTA lembrança
    // também (antes ela se perdia e a memória só valia dali pra frente).
    const pergunta = consentimento === null && validas.length > 0
    return { sugerirMemoria: pergunta, pendentes: pergunta ? validas : [], guardadas: 0, esquecidas: 0 }
  }
  let guardadas = 0, esquecidas = 0
  for (const l of validas) {
    const { data, error } = await sb.rpc('life_guardar_memoria', { p_user_id: userId, p_texto: l.texto, p_categoria: l.categoria, p_data: l.data })
    if (error) console.warn('[memoria] guardar falhou', error.message)
    else if (data === 'salva' || data === 'atualizada') guardadas++
  }
  for (const trecho of marcas.esquecer) {
    const { data, error } = await sb.rpc('life_esquecer_memoria', { p_user_id: userId, p_trecho: trecho })
    if (error) console.warn('[memoria] esquecer falhou', error.message)
    else if (data) esquecidas++
  }
  return { sugerirMemoria: false, pendentes: [], guardadas, esquecidas }
}

// Estado ou sentimento guardado como "evento" do dia (22/11: "Passou o dia
// bolada com a correria" virou "Hoje é o dia! Tô torcendo por você 🍀").
const PARECE_ESTADO = /\b(passou o dia|passei o dia|bolad[oa]|correria|cansad[oa]|cansaco|estressad[oa]|estresse|trist[ea]|ansios[oa]|ansiedade|dificuldade|sem energia|desanimad[oa]|chatead[oa]|irritad[oa]|dia (ruim|dificil|puxado|corrido|pesado)|semana (ruim|dificil|puxada|corrida|pesada)|mal humor|de mau humor)/

/**
 * Evento que pode virar abertura/push. Que já passou (ontem) vale — vira
 * "como foi?", com cuidado. De hoje ou amanhã, só o que vem pela frente:
 * combinado antes do dia (prova, entrevista) e que não é estado nem sentimento.
 */
export function eventoValeAbertura(texto: string, data: string, criadoEm: string | null, hoje: string): boolean {
  if (data < hoje) return true
  const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (PARECE_ESTADO.test(t)) return false
  return !criadoEm || criadoEm.slice(0, 10) < data
}

export async function dadosAbertura(sb: Sb, userId: string, hoje: string, idioma: Idioma): Promise<DadosAbertura> {
  const amanha = new Date(Date.parse(hoje + 'T12:00:00Z') + 86_400_000).toISOString().slice(0, 10)
  const ontem = new Date(Date.parse(hoje + 'T12:00:00Z') - 86_400_000).toISOString().slice(0, 10)
  const de3 = new Date(Date.parse(hoje + 'T12:00:00Z') - 2 * 86_400_000).toISOString().slice(0, 10)
  const de14 = new Date(Date.parse(hoje + 'T12:00:00Z') - 14 * 86_400_000).toISOString().slice(0, 10)
  const de30 = new Date(Date.parse(hoje + 'T12:00:00Z') - 30 * 86_400_000).toISOString().slice(0, 10)
  const [perfil, pausa, inic, eventos, habitos, checkins, ref, agua, treino, chk] = await Promise.all([
    sb.from('profiles').select('nome, life_chat_ligado, consentimento_habitos, consentimento_memoria').eq('id', userId).maybeSingle(),
    sb.from('life_pausas').select('dia').eq('user_id', userId).eq('dia', hoje).maybeSingle(),
    sb.from('life_iniciativas').select('motivo, dia').eq('user_id', userId).gte('dia', de14),
    sb.from('life_memorias').select('texto, data_referencia, criado_em').eq('user_id', userId).eq('categoria', 'evento').gte('data_referencia', ontem).lte('data_referencia', amanha),
    sb.from('vicios_user').select('nome, streak_atual, ultimo_checkin, categoria, criado_em, ultima_recaida').eq('user_id', userId).eq('ativo', true).limit(5),
    sb.from('life_checkins').select('data, agradavel').eq('user_id', userId).gte('data', de3).lte('data', hoje),
    sb.from('itens_refeicao').select('data').eq('user_id', userId).gte('data', de30).order('data', { ascending: false }).limit(1),
    sb.from('registros_agua').select('data').eq('user_id', userId).gte('data', de30).order('data', { ascending: false }).limit(1),
    sb.from('treinos_historico').select('data').eq('user_id', userId).gte('data', de30).order('data', { ascending: false }).limit(1),
    sb.from('life_checkins').select('data').eq('user_id', userId).gte('data', de30).order('data', { ascending: false }).limit(1),
  ])
  const p = perfil.data as { nome?: string; life_chat_ligado?: boolean; consentimento_habitos?: boolean; consentimento_memoria?: boolean } | null
  const ultimas = [ref, agua, treino, chk].map((r) => (r.data as { data: string }[] | null)?.[0]?.data).filter((x): x is string => !!x).sort()
  const motivos = ((inic.data ?? []) as { motivo: string; dia: string }[])
  return {
    hoje,
    idioma,
    nome: p?.nome ?? null,
    pausadoHoje: !!pausa.data,
    puxarConversa: p?.life_chat_ligado === true,
    jaFalouHoje: motivos.some((m) => m.dia === hoje),
    motivosRecentes: motivos,
    eventos: p?.consentimento_memoria === true
      ? ((eventos.data ?? []) as { texto: string; data_referencia: string; criado_em?: string | null }[])
        .filter((e) => eventoValeAbertura(e.texto, e.data_referencia, e.criado_em ?? null, hoje))
        .map((e) => ({ texto: e.texto, data: e.data_referencia }))
      : [],
    habitos: p?.consentimento_habitos === true
      ? ((habitos.data ?? []) as HabitoBruto[]).map((h) => ({ nome: h.nome, dias: diasFirme(h, hoje) }))
      : [],
    agradavelUltimosDias: (checkins.data ?? []) as { data: string; agradavel: number }[],
    ultimaAtividade: ultimas.at(-1) ?? null,
  }
}


/**
 * 01/11: o prompt não dizia a data, o dia da semana nem a hora, e o Life
 * chutava ao gravar um evento ("prova sexta") ou ao transformar "quarta e
 * sexta" em datas. Vai no topo do contexto, no fuso da pessoa.
 */
export function linhaAgora(fuso: string, agora = new Date()): string {
  const fmt = (tz: string) => new Intl.DateTimeFormat('pt-BR', {
    timeZone: tz, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(agora)
  let quando: string
  let tz = fuso
  try {
    quando = fmt(fuso)
  } catch {
    tz = 'America/Sao_Paulo'
    quando = fmt(tz)
  }
  return `Agora: ${quando} (${tz}). Para datas, conte a partir daqui: "sexta" é a próxima sexta.`
}

/**
 * As 3 últimas respostas do Life (01/11), pra ele não abrir nem fechar do
 * mesmo jeito e não repetir a mesma lembrança ("frango e cuscuz" em 3 de 8).
 * Já estão no histórico; aqui vão destacadas, com a regra junto.
 */
export function blocoUltimasRespostas(historico: { autor: string; texto: string }[]): string {
  const ultimas = historico.filter((m) => m.autor === 'life' && m.texto.trim()).slice(-3)
  if (!ultimas.length) return ''
  const linhas = ultimas.map((m) => `- ${m.texto.replace(/\s+/g, ' ').trim().slice(0, 300)}`)
  return `\n\nSUAS ÚLTIMAS RESPOSTAS (não comece nem termine igual a elas; não repita a mesma lembrança nem a mesma oferta):\n${linhas.join('\n')}`
}
