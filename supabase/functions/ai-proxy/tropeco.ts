// Tropeço contado no chat (02/11, docs/PLANO_LIFE_ACOES.md, Fase 2; guia,
// "Aviso de recaída").
//
// "Comi um doce agora, não aguentei": o Life acolhe sem drama e pergunta,
// com um toque, se anota no hábito. Só grava em `recaidas` depois do
// "Anotar" — pelo mesmo caminho dos botões que já existe (life_acoes), então
// funciona no APK atual e não gasta mensagem. Aqui ficam as partes puras.

import type { Idioma } from './life.ts'

const sem = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

export interface HabitoEvitar { id: string; nome: string; categoria: string | null }

/**
 * Qual hábito de evitar a pessoa quis dizer. Pelo nome (contém, nos dois
 * sentidos) ou pela categoria ("doce" acha "Parar com doce" / categoria
 * doce). Só um hábito de evitar: é ele. Ambíguo ou nenhum: null.
 */
export function acharHabito(pedido: string, habitos: HabitoEvitar[]): HabitoEvitar | null {
  if (!habitos.length) return null
  const p = sem(pedido)
  if (p) {
    const porNome = habitos.filter((h) => {
      const n = sem(h.nome)
      return n.includes(p) || p.includes(n) || (h.categoria && (p.includes(sem(h.categoria).replace('_', ' ')) || sem(h.categoria) === p))
    })
    if (porNome.length === 1) return porNome[0]
    if (porNome.length > 1) return null
  }
  return habitos.length === 1 ? habitos[0] : null
}

/** "15:30", "15h", "3 da tarde" não — só HH:MM ou HHh(MM). Inválida → null. */
export function lerHora(v: unknown): string | null {
  const m = /^(\d{1,2})(?::|h)?(\d{2})?$/i.exec(String(v ?? '').trim())
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2] ?? 0)
  if (h > 23 || min > 59) return null
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export const TXT_TROPECO: Record<Idioma, {
  pergunta: (habito: string) => string
  /** Depois do acolhimento do próprio Life (28/11): só a oferta de anotar. */
  oferta: (habito: string) => string
  /**
   * Acolhimento quando o modelo só chamou a ação, sem texto (28/11): o roteiro
   * do dono — dias firmes não somem, o que puxou (gatilhos dela).
   */
  acolher: (dias: number, gatilhos: string[]) => string
  qualHora: string
  qualHabito: (lista: string) => string
  semHabito: string
  anotar: string
  deixa: string
  anotado: string
  naoAnotei: string
  falhou: string
}> = {
  'pt-BR': {
    pergunta: (h) => `Tropeço faz parte, sem drama. Quer que eu anote no hábito "${h}"?`,
    oferta: (h) => `Se quiser, anoto no hábito "${h}", sem drama.`,
    acolher: (d, g) => `${d >= 2 ? `Ei, ${d} dias firme é muita coisa, e um tropeço não apaga isso.` : 'Ei, um tropeço não apaga o caminho.'} ${g.length ? `O que puxou hoje, ${g[0]}${g[1] ? ` ou ${g[1]}` : ''}?` : 'O que puxou hoje?'} Se a vontade voltar, tem receita leve na Cozinha que mata ela sem te derrubar.`,
    qualHora: 'Faz parte, sem drama. Por volta de que horas foi? Assim eu anoto certinho.',
    qualHabito: (l) => `Faz parte, sem drama. Foi em qual hábito: ${l}?`,
    semHabito: 'Faz parte, sem drama. Você não tem um hábito de evitar isso no app, então não tem o que anotar — mas o que você vem fazendo continua valendo.',
    anotar: 'Anotar',
    deixa: 'Deixa pra lá',
    anotado: 'Anotado. A sequência recomeça daqui, e o que você já fez continua valendo.',
    naoAnotei: 'Tranquilo, não anotei nada.',
    falhou: 'Não consegui anotar agora. Dá pra marcar o tropeço na tela de Hábitos.',
  },
  en: {
    pergunta: (h) => `Slips happen, no drama. Want me to note it on the habit "${h}"?`,
    oferta: (h) => `If you want, I'll note it on "${h}", no drama.`,
    acolher: (d, g) => `${d >= 2 ? `Hey, ${d} days strong is a lot, and one slip doesn't erase that.` : "Hey, one slip doesn't erase the path."} ${g.length ? `What pulled you today, ${g[0]}${g[1] ? ` or ${g[1]}` : ''}?` : 'What pulled you today?'} If the craving comes back, there's a light recipe in the Kitchen that handles it without knocking you down.`,
    qualHora: 'It happens, no drama. Around what time was it? So I note it right.',
    qualHabito: (l) => `It happens, no drama. Which habit was it: ${l}?`,
    semHabito: "It happens, no drama. You don't have a habit to avoid that in the app, so there's nothing to note — what you've been doing still counts.",
    anotar: 'Note it',
    deixa: 'Never mind',
    anotado: "Noted. The streak starts again from here, and what you've done still counts.",
    naoAnotei: "No problem, I didn't note anything.",
    falhou: "I couldn't note it now. You can mark the slip on the Habits screen.",
  },
  es: {
    pergunta: (h) => `Tropezar es parte, sin drama. ¿Lo anoto en el hábito "${h}"?`,
    oferta: (h) => `Si quieres, lo anoto en "${h}", sin drama.`,
    acolher: (d, g) => `${d >= 2 ? `Oye, ${d} días firme es mucho, y un tropiezo no lo borra.` : 'Oye, un tropiezo no borra el camino.'} ${g.length ? `¿Qué te empujó hoy, ${g[0]}${g[1] ? ` o ${g[1]}` : ''}?` : '¿Qué te empujó hoy?'} Si las ganas vuelven, hay una receta ligera en la Cocina que las calma sin tumbarte.`,
    qualHora: 'Es parte, sin drama. ¿Más o menos a qué hora fue? Así lo anoto bien.',
    qualHabito: (l) => `Es parte, sin drama. ¿En qué hábito fue: ${l}?`,
    semHabito: 'Es parte, sin drama. No tienes un hábito para evitar eso en la app, así que no hay nada que anotar — lo que vienes haciendo sigue valiendo.',
    anotar: 'Anotar',
    deixa: 'Déjalo',
    anotado: 'Anotado. La racha empieza de nuevo desde aquí, y lo que ya hiciste sigue valiendo.',
    naoAnotei: 'Tranquilo, no anoté nada.',
    falhou: 'No pude anotarlo ahora. Puedes marcar el tropiezo en la pantalla de Hábitos.',
  },
  fr: {
    pergunta: (h) => `Un écart, ça arrive, sans drame. Je le note sur l'habitude « ${h} » ?`,
    oferta: (h) => `Si tu veux, je le note sur « ${h} », sans drame.`,
    acolher: (d, g) => `${d >= 2 ? `Hé, ${d} jours tenus, c'est beaucoup, et un écart n'efface pas ça.` : "Hé, un écart n'efface pas le chemin."} ${g.length ? `Qu'est-ce qui t'a poussé aujourd'hui, ${g[0]}${g[1] ? ` ou ${g[1]}` : ''} ?` : "Qu'est-ce qui t'a poussé aujourd'hui ?"} Si l'envie revient, il y a une recette légère dans la Cuisine qui la calme sans te faire flancher.`,
    qualHora: 'Ça arrive, sans drame. Vers quelle heure ? Comme ça je le note bien.',
    qualHabito: (l) => `Ça arrive, sans drame. C'était quelle habitude : ${l} ?`,
    semHabito: "Ça arrive, sans drame. Tu n'as pas d'habitude pour éviter ça dans l'app, donc rien à noter — ce que tu fais continue de compter.",
    anotar: 'Noter',
    deixa: 'Laisse tomber',
    anotado: 'Noté. La série repart d’ici, et ce que tu as déjà fait compte toujours.',
    naoAnotei: "Pas de souci, je n'ai rien noté.",
    falhou: "Je n'ai pas pu le noter. Tu peux marquer l'écart dans l'écran Habitudes.",
  },
  hi: {
    pergunta: (h) => `फिसलना भी सफ़र का हिस्सा है, कोई बात नहीं। क्या मैं इसे "${h}" आदत में लिख दूँ?`,
    oferta: (h) => `चाहो तो इसे "${h}" आदत में लिख दूँ, कोई बात नहीं।`,
    acolher: (d, g) => `${d >= 2 ? `${d} दिन टिके रहना बड़ी बात है, एक फिसलन उसे मिटाती नहीं।` : 'एक फिसलन रास्ता नहीं मिटाती।'} ${g.length ? `आज किस वजह से हुआ, ${g[0]}${g[1] ? ` या ${g[1]}` : ''}?` : 'आज किस वजह से हुआ?'} अगर फिर से मन करे, तो किचन में एक हल्की रेसिपी है जो बिना गिराए उसे शांत कर देगी।`,
    qualHora: 'कोई बात नहीं। लगभग कितने बजे हुआ था? ताकि सही लिखूँ।',
    qualHabito: (l) => `कोई बात नहीं। किस आदत में: ${l}?`,
    semHabito: 'कोई बात नहीं। ऐप में इससे बचने की कोई आदत नहीं है, तो लिखने को कुछ नहीं — आपकी मेहनत अब भी गिनी जाती है।',
    anotar: 'लिख दो',
    deixa: 'रहने दो',
    anotado: 'लिख लिया। सिलसिला यहाँ से फिर शुरू, और जो आपने किया वह अब भी मायने रखता है।',
    naoAnotei: 'ठीक है, कुछ नहीं लिखा।',
    falhou: 'अभी लिख नहीं पाया। आदतें स्क्रीन पर फिसलन दर्ज कर सकते हैं।',
  },
}
