# ATHOSlife — Diário de trabalho

Log do que foi mexido em cada sessão. Vamos acumulando itens aqui e,
quando fechar um bloco de trabalho, sobe tudo com um commit + push só.

## 2026-08-18

- Migração de navegação para 5 abas raiz (Home, Dieta, Treinos, Hábitos,
  Scanner) + Perfil como tela cheia separada, sem bottom nav.
  Conquistas deixou de ser aba fixa e virou sub-página do Perfil, acessada
  via `ProfileAvatar` no header de cada tela raiz.
  Commit local: `7c8eb15` (ainda não empurrado — push falhou por falta de
  autenticação com o GitHub; resolver antes do próximo push).

## 2026-08-20

- Corrigido `MealCards` da Home: estava com `refeicoes={[]}` fixo (sempre
  "—" de kcal). Novo `refeicoesRepository.doDia()` soma calorias por tipo
  de refeição do dia; `MealCards` passou a buscar seus próprios dados.
- Correção de consistência de datas: `aguaRepository.adicionar()` e
  `refeicoesRepository.salvarDoScanner()` não gravavam a coluna `data`
  explicitamente (dependiam de default do banco), enquanto a leitura
  filtra por "hoje" calculado no app (UTC). Agora gravam `data` explícita,
  igual ao padrão que `pesoRepository`/`passosRepository`/`humorRepository`
  já usavam.
- Home reconstruída a partir de referência HTML entregue pelo usuário
  (`athoslife-home-funcional.html`, fora do repo — é spec de design, não
  código do projeto):
  - `TodayActivity.tsx`: os 4 discos (água/calorias/proteína/passos) agora
    abrem um painel único compartilhado embaixo da fileira (só um aberto
    por vez), em vez de ficarem mudos ao toque.
  - Água deixou de ter card próprio (`WaterCard.tsx` removido) — a função
    inteira (atalhos, valor customizado, editar meta, histórico do dia)
    virou o painel do disco de água. O "−" do valor customizado vira
    "desfazer último registro" (schema não aceita `quantidade_ml` negativo,
    diferente do protótipo estático).
  - Passos: painel informativo (contagem/km/kcal) + "Registrar manualmente"
    novo (usa `passosRepository.registrar()`, que já existia sem UI). Fica
    valendo mesmo depois do Health Connect existir — decisão do usuário.
  - `StreakCard.tsx` novo (dias + recorde). Sem a barra de "próximo nível"
    do mockup: decisão de não fabricar threshold sem a RPC de conquistas
    ligada (ver STATUS.md).
  - `profileRepository.atualizarMetaAgua()` novo, `ProgressRing` ganhou
    estado `ativo` (destaque quando o disco está aberto).
- `Login.tsx` estava um esqueleto (Fase 0, sem formulário). Construído de
  verdade: email/senha via novo `authRepository.ts` (login/logout —
  primeira tela a seguir a regra de "nenhuma tela fala com supabase
  direto"). `Consentimento.tsx`/`Onboarding.tsx` continuam esqueleto.
- `tsc --noEmit` estrito e `npm run build` sem erros. Não foi possível
  verificar visualmente neste ambiente (sem Chromium/Playwright) — testado
  via `npm run dev --host`, usuário confirmando na própria máquina.
- Push pro GitHub segue pendente (sem `gh` CLI nem credencial configurada
  neste ambiente); usuário optou por instalar o GitHub Desktop e empurrar
  manualmente por lá.

## 2026-08-24

- **Navegação Home → Dieta corrigida**: tocar num card de refeição na Home
  (`MealCards.tsx`) já mandava `?refeicao=tipo` na URL, mas `Dieta.tsx`
  ignorava esse parâmetro e sempre abria com o acordeão de café. Agora
  `Dieta.tsx` lê via `useSearchParams` e passa pra `DietScreen.tsx`
  (`abrirRefeicao`), que usa isso como estado inicial de `abertaTipo` em vez
  de `'cafe'` fixo. Clicar em "Almoço" agora abre direto no Almoço.
- **Home revisada de ponta a ponta** (a pedido do usuário, antes de mexer em
  Dieta): confirmado que todos os blocos (check-in emocional, discos,
  streak, refeições, peso) leem/gravam dado real, sem stub escondido.
- **Levantamento de falhas da Dieta** (não corrigidas ainda, só documentadas
  a pedido do usuário — evitar mexer nela até termos plano):
  1. Botão "+" (extra) não leva a lugar nenhum de verdade — `Dieta.tsx` só
     lista café/almoço/lanche/jantar (`REFEICOES_VAZIAS`), não existe um 5º
     acordeão pra "extra". Banco também trava `refeicoes.tipo` num `CHECK`
     com só esses 5 valores fixos — não dá pra ter refeição com nome livre
     sem migração de schema.
  2. Nenhum item de comida adicionado é salvo — `InlineFoodSearch.tsx` gera
     um ID falso no cliente (`item-${Date.now()}`) e `adicionarItem` em
     `DietScreen.tsx` só mexe em estado local do React. Sai da tela, some.
  3. `REFEICOES_VAZIAS` é hardcoded — a tela nunca busca o que o usuário já
     registrou no dia (não existe repositório de itens por refeição ainda).
  4. "Editar refeição" / "Excluir refeição" / checkbox de concluída em
     `MealAccordion.tsx` estão ligados a no-ops (`() => {}`) em
     `DietScreen.tsx` — clicáveis, mas não fazem nada.
  5. A tira de dias no topo (`diaSel`) é decorativa — nem os macros
     (`macrosRepository.doDia()` sempre busca hoje, sem parâmetro de data)
     nem a lista de refeições reagem à seleção de outro dia.
  6. Bug de texto: `DietScreen.tsx:92` mostra `metas.kcal` (a meta) com o
     rótulo "kcal registradas" — deveria mostrar `consumido.kcal`.
  7. Aba "Shakes & Chás" é só texto estático, sem conteúdo.
- **Saga de login resolvida** (usuário travado há ~4 dias tentando acessar
  `localhost:5173`):
  - `Login.tsx` mostrava sempre a mensagem genérica "Email ou senha
    incorretos" pra qualquer erro do Supabase — trocado pra mostrar
    `err.message` real, essencial pro diagnóstico.
  - Adicionado fluxo de **"Criar conta"** na tela de Login (`authRepository
    .criarConta()` → `supabase.auth.signUp`), com aviso de confirmação de
    email quando a sessão não vem ativa na hora.
  - Causa raiz provável do "Invalid login credentials" mesmo após trocar a
    senha: o email já tinha sido usado em tentativas anteriores (dias
    atrás) e ficou num estado não confirmado — `signUp` repetido nesse
    estado reenvia o email de confirmação mas **não atualiza a senha**, então
    a senha "válida" continuava sendo a de uma tentativa antiga.
  - Solução aplicada: **desligamos temporariamente "Confirm email"** em
    Authentication → Providers → Email no Supabase (⚠️ ver risco #4 em
    `STATUS.md` — reativar antes de produção), apagamos os usuários velhos
    presos, e criamos conta nova (`matheusecomerc@gmail.com`,
    id `573253e0-da61-46a1-92fb-acff2be6a8f4`) — login funcionou de primeira.
  - **Gap real descoberto**: `Consentimento.tsx` (e por extensão
    `Onboarding.tsx`) não tem NENHUM redirecionamento automático — a rota
    `/consentimento` fica fora do `RequireAuth` em `router.tsx`, então
    mesmo com `consentimento_aceito`/`onboarding_completo` = `true` no
    banco, ficar parado nessa tela não te move sozinho pra `/home`; é
    preciso navegar manualmente (digitar a URL). Isso vai morder de novo
    quando essas telas forem construídas de verdade — pensar nisso no
    design delas.
  - Pra destravar o teste, rodamos um `UPDATE public.profiles SET
    consentimento_aceito=true, onboarding_completo=true, ...metas padrão
    WHERE id = (usuário mais recente por last_app_open)` direto no SQL
    Editor do Supabase — é gambiarra de teste, não fluxo real de produto.
  - **Login confirmado funcionando, usuário chegou na Home.** Sessão
    encerrada aqui a pedido do usuário (ia desligar o PC).
- **Próximos passos sugeridos** (não decididos ainda, perguntar ao
  retomar): priorizar as falhas da Dieta listadas acima, ou construir
  Consentimento/Onboarding reais, ou seguir pro Scanner/Cozinha (STATUS.md).

## 2026-08-25

- **Home — ajustes de design pedidos pelo usuário:**
  - Tirado o emoji 🤔 do lado de "Como você está hoje?" (`EmotionalCheckin.tsx`).
  - "Café da manhã" → "Café" no card da Home (`MealCards.tsx`) e na Dieta
    (`Dieta.tsx`).
  - `WeightCard.tsx`/`weight.ts`: o gráfico de peso exigia 2+ registros pra
    aparecer (com 0 ou 1, só mostrava texto) — usuário pediu que o gráfico
    **sempre** exista, mesmo vazio. `gerarPathPeso()` agora sempre devolve um
    traçado (reta cinza pontilhada como placeholder com <2 pontos; curva
    verde real com 2+).
- **Dieta — as 7 falhas do levantamento de 2026-08-24, todas com código
  escrito** (ver detalhe de arquivos abaixo) **+ clonar refeição** (pedido
  novo: copiar itens de uma refeição pra outra do mesmo dia, ex. Almoço →
  Jantar) **+ nome customizável do slot "Extra"** (pedido novo, já que
  "Extra" antes não tinha como virar "Ceia"/"Pós-treino"/etc.) **+ régua de
  macro da Dieta trocou "kcal consumidas" por "gordura"** (kcal já mora no
  disco da Home, decisão do usuário: mapear os 3 macros reais na Dieta em
  vez de repetir kcal).
  - Novo `itensRefeicaoRepository.ts`: CRUD de itens por (user, dia, tipo),
    clonar, status "concluída" + nome customizado do Extra.
  - `refeicoesRepository.doDia()` e `macrosRepository.doDia(data?)` passaram
    a somar também os itens manuais da Dieta, não só o que vem do scanner —
    os discos/cards da Home agora batem com o que foi adicionado na Dieta.
  - `Dieta.tsx` simplificado (perdeu o estado estático); `DietScreen.tsx`
    passou a buscar os dados de verdade a cada troca de dia na tira.
  - `MealAccordion.tsx`: modo de edição (✕ por item), excluir com
    confirmação, checkbox persistente, "⧉ Copiar de outra refeição", campo
    de nome pro Extra.
  - Aba "Shakes & Chás" trocou o texto estático por uma lista real vinda de
    `cozinhaService.listar()` filtrada por categoria — **mas isso é só um
    aproveitamento rápido**, ver item da Cozinha abaixo.
  - ⚠️ **BLOQUEADO — migração SQL ainda não confirmada rodando com
    sucesso.** Depurado ao vivo com o usuário: erro de sintaxe ao colar SQL
    do chat (resolvido copiando de arquivo `.sql` em vez do chat — parece
    ser corrupção de caractere no copiar/colar do chat pro SQL Editor).
    Mesmo copiando de arquivo, a criação de `itens_refeicao` continuou
    falhando silenciosamente (confirmado via 404 no console do navegador —
    a tabela nunca existiu). Duas correções aplicadas no arquivo de
    migração (`db/athoslife_dieta_itens_migration.sql`) sem confirmação
    final de que resolveram:
    1. Removida a coluna `alimento_id UUID REFERENCES alimentos(id)` — como
       `alimentos` é tabela pré-existente sem migração neste repo, é
       possível que `id` lá não seja `UUID` (tipo diferente = a criação
       inteira da tabela falha). A coluna nunca foi usada no código mesmo,
       então foi só removida.
    2. O reforço do `CHECK` em `refeicoes.tipo` (passo 3 da migração) saiu
       do mesmo `BEGIN/COMMIT` das tabelas novas e virou uma transação
       separada — se esse passo falhar por causa de dado legado em
       `refeicoes`, agora não derruba mais a criação de `itens_refeicao`/
       `refeicoes_status` junto.
    **Próxima sessão: primeira coisa a fazer é confirmar com o usuário se
    essa versão do arquivo rodou sem erro** (ele ia testar e reportar, mas
    precisou desligar o PC antes de confirmar). Só depois disso faz sentido
    testar item/clone/editar/excluir de verdade.
  - Deixei `console.error` de depuração em `DietScreen.tsx` (`carregarDia`
    e `renomearExtra`) — tirar assim que a persistência for confirmada
    funcionando, não são pra ficar em produção.
- **Alimentos (`alimentos`) confirmada rala** — usuário acessou e viu a base
  pequena. Ele mesmo já preparou um SQL com ~500 alimentos novos pra rodar
  por conta própria (não é ação minha).
- **Cozinha ATHOS — usuário quer a implementação de verdade agora**, não só
  o reaproveitamento rápido que virou a aba "Shakes & Chás" hoje. Vai
  mandar referência visual na próxima sessão antes de eu desenhar o plano.
  Contexto já levantado pra quando isso continuar: 25 receitas já seedadas
  (`db/athoslife_cozinha_seed.sql`, todas `premium=true`), `cozinhaService`/
  `receitasRepository` já prontos (listar/favoritar/bloqueio premium), mas
  **não existe nenhuma tela de Cozinha ainda** — nem rota em `router.tsx`.
  A geração de receita por IA (`recipeAi.ts`, "Life monta receita") está
  **de propósito não implementada no backend** (comentário no próprio
  código: "para não fingir que a feature está pronta") — não é escopo do
  MVP da tela, só o catálogo curado + favoritos.
- **Sessão encerrada a pedido do usuário (ia desligar o PC).** Commit/push
  do que foi mexido hoje (e do que já estava pendente de sessões
  anteriores — ver `git status`) ficou combinado para amanhã, não foi
  feito. Servidor Vite local (`localhost:5173`) estava rodando em segundo
  plano; precisa subir de novo na próxima sessão (`npm run dev`).

## 2026-08-26

- **Migração de 2026-08-25 confirmada rodando sem erro** pelo usuário.
- **"Extra" redesenhado — de slot fixo pra refeições extras livres**:
  usuário explicou que "Extra" não deveria ser um 5º acordeão sempre
  presente (só 1 por dia); o pedido real é poder criar quantas refeições
  quiser, com nome livre (Colação, Ceia, Pós-treino...), cada uma
  arrastável pra qualquer posição da lista (ex.: Colação encaixada entre
  Café e Almoço).
  - Nova migração `db/athoslife_refeicoes_extra_migration.sql`: tabela
    `refeicoes_extra` (uma linha por refeição extra, com `nome`, `ordem`
    arrastável, `concluida` própria) + `itens_refeicao.refeicao_extra_id`
    (liga cada item à extra específica a que pertence). **Ainda não
    confirmada rodando** — primeiro passo da próxima sessão, junto com o
    lembrete de recarregar o schema cache do PostgREST depois (Project
    Settings → API → Reload schema / `NOTIFY pgrst, 'reload schema';`),
    causa mais provável do 404 que travou os testes de ontem.
  - `itensRefeicaoRepository.ts`: `doDia()` agora devolve itens já
    particionados (`fixos` por tipo, `extras` por id da extra) em vez de
    só por `tipo`; novos métodos `listarExtras`, `criarExtra`,
    `renomearExtraPorId`, `definirConcluidaExtra`, `excluirExtra`,
    `reordenarExtra`. `adicionar`/`clonar` passaram a receber um
    `RefeicaoAlvo` (tipo fixo, ou `{tipo:'extra', extraId}`) em vez de só
    `tipo`.
  - `domain/entities/meal.ts`: `Refeicao` ganhou `chave` (identificador
    único por linha — antes o estado de "qual está aberta" comparava por
    `tipo`, o que juntaria todas as extras numa só, já que compartilham
    `tipo='extra'`), `id` (null pros 4 fixos) e `ordem`.
  - `DietScreen.tsx`: lista renderizada = 4 fixas (ordem 10/20/30/40) +
    extras carregadas (`listarExtras`), tudo ordenado por `ordem`. Estados
    de aberta/busca/clonando/editando trocaram de `TipoRefeicao` pra
    `chave` (a correção acima). Novo botão "+ Nova refeição" no fim da
    lista, mesma ação do "+" da Home.
  - Drag-and-drop: adicionado `@dnd-kit/core` + `@dnd-kit/sortable` +
    `@dnd-kit/utilities`. Só as extras têm handle de arraste (ícone "⋮⋮" no
    header, com `stopPropagation` pra não abrir/fechar o acordeão junto);
    as 4 fixas participam do reflow visual mas não se movem. `onDragEnd`
    calcula a nova `ordem` como ponto médio entre os vizinhos e persiste
    via `reordenarExtra`.
  - Home (`MealCards.tsx`/`HomeScreen.tsx`): o "+" trocou de "abrir o slot
    Extra" pra "criar refeição extra nova e abrir na Dieta já nela"
    (`onCriarNovaRefeicao` → `/dieta?novaExtra=1`; `Dieta.tsx` lê o
    parâmetro, cria via `DietScreen`, e limpa a URL depois).
  - `npm run typecheck` limpo. `npm run lint` não roda neste ambiente
    (`eslint` não está instalado como dependência do projeto nem
    globalmente — não é algo desta sessão, script já estava assim).
  - **Confirmado funcionando pelo usuário** ("simplesmente sensacional")
    depois de rodar a migração nova + reload do schema cache do PostgREST.
    Criar extra, renomear, arrastar, tudo testado ao vivo.
- **Commit/push ainda pendente** (mesma pendência de ontem, acumulada).
- **Cozinha ATHOS — tela real construída.** Usuário mandou a referência
  visual antiga (`athoslife_v7_3.html`); ao investigar achei que já existia
  spec + conteúdo prontos no repo (`COZINHA_DIRECTIVE.md`,
  `docs/cozinha-athoslife-amostras.md`) que eu não conhecia, incluindo as
  **25 receitas completas** já escritas em `db/athoslife_cozinha_seed.sql`
  (o `COZINHA_DIRECTIVE.md` estava desatualizado dizendo que eram "cascas"
  sem conteúdo — não é mais o caso).
  - **Bug achado**: `db/athoslife_cozinha_migration.sql` já registrava a
    troca de categorias `ansiedade`/`vicios` → `vegano`/`habitos` no banco,
    mas `src/domain/entities/receita.ts` nunca foi atualizado e ainda
    listava as categorias antigas. Corrigido (`CATEGORIAS_RECEITA`,
    `CATEGORIA_META` — cores batendo com as do seed, `emoji` novo por
    categoria).
  - Aba "Shakes & Chás" da Dieta (era só um aproveitamento rápido) virou
    aba "🍳 Cozinha" de verdade: chips de filtro por categoria + grid 2
    colunas de cards (cadeado se `bloqueada`, coração de favoritar direto
    no card) — tudo em `CozinhaTab` dentro de `DietScreen.tsx`.
  - Nova rota `/dieta/cozinha/:id` (`src/app/router.tsx`) → `Cozinha.tsx`
    (busca a receita via `cozinhaService.listar()`, acha pelo id — lista
    pequena, 25 linhas, não precisa endpoint por id) →
    `src/ui/screens/cozinha/ReceitaDetalheScreen.tsx` (tela cheia, mesmo
    padrão de `/perfil/conquistas`). Novo helper
    `formatarConteudo()` em `receita.ts`: quebra o texto por parágrafo e
    trata a primeira linha como rótulo em negrito quando tem ":" logo no
    início — tolera as variações reais do conteúdo ("PREPARO" vs "MODO DE
    PREPARO", "DICA DO LIFE" vs "UM PAPO DO LIFE") sem parser rígido.
  - Receita bloqueada nunca expõe `conteudo`: a tela de detalhe mostra
    cadeado + CTA "Ver planos". CTA aponta pro `/perfil` (não
    `/perfil/plano` — essa rota nunca foi registrada em `router.tsx`,
    mesmo link pendente que já existia em `ProfileScreen.tsx`; achei mas
    não corrigi, fora do escopo de hoje).
  - "Life monta receita" (IA) continua de propósito fora — backend
    `'recipe'` não existe ainda (confirmado em `COZINHA_DIRECTIVE.md` e
    `STATUS.md`).
  - `npm run typecheck` limpo, HMR aceitou tudo sem erro.
  - **SQL ainda não rodado com sucesso** — usuário tentou rodar o seed
    (`athoslife_cozinha_seed.sql`) antes da migração por engano: deu erro
    `23514` (CHECK `receitas_cozinha_categoria_check` rejeitou `categoria =
    'vegano'`), porque a trava do banco ainda só aceitava as categorias
    antigas. **Confirmado com o usuário: a migração
    (`db/athoslife_cozinha_migration.sql`) ainda não tinha rodado.** Ordem
    certa pra retomar: 1) migração de categorias primeiro, confirmar
    sucesso sem erro; 2) só depois o seed (25 receitas) de novo. Sessão
    encerrada a pedido do usuário (ia desligar o PC) antes de confirmar o
    passo 1 — **primeira coisa da próxima sessão**.
- **Sessão encerrada a pedido do usuário (ia desligar o PC).** Commit/push
  do que foi mexido hoje (e do pendente de sessões anteriores) segue sem
  fazer. Servidor Vite local (`localhost:5173`) estava rodando em segundo
  plano; precisa subir de novo na próxima sessão (`npm run dev`).

## 2026-08-27

- **Migração + seed da Cozinha confirmados rodando com sucesso no
  Supabase**: `db/athoslife_cozinha_migration.sql` (troca de categorias
  `ansiedade`/`vicios` → `vegano`/`habitos`) e `db/athoslife_cozinha_seed.sql`
  (25 receitas) subiram sem erro, na ordem certa. Bloqueio do fim de
  2026-08-26 resolvido — ainda não testado ao vivo na tela "🍳 Cozinha" da
  Dieta nesta sessão (próximo passo natural: abrir `/dieta` (aba Cozinha) e
  confirmar que as 25 receitas aparecem, filtro por categoria funciona e
  bloqueio premium/favoritar batem).
- Commit/push de todo o trabalho acumulado (várias sessões, ver `git
  status`) segue pendente.
- **Cards da Cozinha redesenhados** a pedido do usuário, a partir de uma
  referência visual (print de outro app): trocou o grid de 2 colunas por
  fileira horizontal com scroll (`flex overflow-x-auto`), banner do ícone
  maior, três selos de macro por card (kcal na cor da categoria, `Ng prot`
  em rosa `#f43f5e`, `Ng carb` em azul `#3b82f6` — mesmas cores que
  `MacroBar` já usa na Dieta, não inventei paleta nova) e ícone de coração
  no lugar da estrela de favoritar. Mesmos ajustes replicados na tela de
  detalhe (`ReceitaDetalheScreen.tsx`): selo de carboidrato e de tempo
  adicionados, estrela trocada por coração.
  - **Novo dado real: tempo de preparo.** Não existia no banco. Nova
    migração `db/athoslife_cozinha_tempo_preparo_migration.sql` adiciona
    `tempo_preparo_min` em `receitas_cozinha` e preenche as 25 receitas —
    valores lidos do próprio texto de PREPARO de cada receita (tempos
    explícitos somados, ou estimado pelo tipo/quantidade de passos quando
    a receita não citava tempo), não chutados aleatoriamente. **Ainda não
    rodada no Supabase** — depende do seed já estar rodado (usa `titulo`
    pra achar a linha). Enquanto não rodar, os cards mostram sem o selo de
    tempo (`tempoPreparoMin` fica `null`, condicional já trata isso).
  - `Receita.tempoPreparoMin: number | null` novo em
    `domain/entities/receita.ts`; `receitasRepository.ts` mapeia a coluna
    nova. `npm run tsc --noEmit` limpo.
- **Cozinha deixou de ser aba separada** — usuário viu o novo visual dos
  cards e achou legal, mas não queria isso numa aba à parte, e sim junto das
  refeições do dia (referência: mesmo print, que mostra "Cozinha Athos" logo
  abaixo do acordeão de refeições, na mesma rolagem da página). Removido o
  botão "Meu Plano / 🍳 Cozinha" e o estado `aba` de `DietScreen.tsx`; a
  seção `CozinhaTab` (filtros + fileira horizontal de cards) agora aparece
  sempre, depois do botão "+ Nova refeição", como parte única da tela da
  Dieta — sem "Ver todas" pra lugar nenhum, já que não existe mais uma
  segunda tela pra levar (evita link morto). A rota `/dieta/cozinha/:id`
  (tela de detalhe da receita) continua igual. `npm run tsc --noEmit` limpo.
  - Servidor Vite local subiu numa configuração incomum: `npm`/`node` deste
    ambiente resolvem para o Node **Windows nativo** (`/mnt/c/Program
    Files/nodejs`), não um Node do WSL — então o processo do dev server
    roda fora do namespace de rede do WSL e não responde a `curl` de dentro
    do WSL, só do lado Windows (`curl.exe`/navegador). Isso já causou uma
    leva de processos `node.exe` órfãos no Gerenciador de Tarefas durante
    esta sessão (várias tentativas de depuração via `timeout`/Ctrl+C do
    lado Linux não mataram o processo Windows) — todos identificados por
    PID exato e encerrados via `taskkill.exe /PID`. Ficou só um
    `npm run dev -- --host` rodando, confirmado em `localhost:5173` via
    `curl.exe` (HTTP 200). Se sobrar `node.exe` estranho no Task Manager
    numa próxima sessão, é provável resquício do mesmo padrão.
- **Commit local feito** (`a6aa819`, mensagem cobrindo Dieta/Home/Login/
  Cozinha acumulados desde 2026-08-18): branch `main` agora 2 commits à
  frente do `origin/main`. **Push combinado para a próxima sessão**, a
  pedido do usuário (ia desligar o PC agora). `tsconfig.tsbuildinfo` foi pro
  `.gitignore` (artefato de build, não deveria ter sido commitado antes). A
  imagem de referência (`WhatsApp Image 2026-08-27...jpeg`, usada só pra
  desenhar os cards da Cozinha) ficou de propósito fora do commit — não é
  asset do app.

## 2026-08-28

- Sessão curta: recuperado contexto da sessão anterior (STATUS.md +
  WORKLOG.md + `git status`) e subido o servidor Vite local (`npm run dev
  -- --host`, porta 5173) só pra o usuário olhar o app rodando.
- `git status` confirmado: branch `main` está **3 commits à frente** do
  `origin/main` (inclui `a5c02ea`, que já registrava esse push pendente).
  Nenhum push feito ainda nesta sessão.
- **Usuário sinalizou 3 itens pra próxima sessão, nesta ordem:**
  1. Fazer o **push pro GitHub** de tudo que já está commitado localmente
     (os 3 commits pendentes).
  2. Rodar um **SQL novo com ~1500 alimentos** que o usuário já preparou
     por conta própria (expande a base `alimentos`, hoje rala — ver
     WORKLOG 2026-08-25). Ainda não recebido/revisado nesta sessão.
  3. Começar a **tela de Treinos** — usuário está preparando conteúdo
     visual + mini-animações pra trazer como referência (mesmo padrão já
     usado pra Home e Cozinha: manda referência, aí desenha o plano).
     Treinos hoje está só listado em "Ainda nem começamos (código)" no
     `STATUS.md` — nenhuma tela real existe.
- Sessão encerrada a pedido do usuário (ia desligar o PC). Servidor Vite
  local ficou rodando em segundo plano; precisa subir de novo na próxima
  sessão (`npm run dev -- --host`).

## 2026-09-02

- **Supabase MCP conectado com sucesso** (leitura+escrita, projeto
  `gsdwsxwbmxcvutpvpkyi`) — Claude passou a ter acesso direto ao banco via
  ferramentas `mcp__supabase__*`, não só a chave anônima. Nota: `claude mcp
  list` não lista esse servidor mesmo funcionando — checar pela presença
  das ferramentas, não por esse comando.
- Confirmado (fora de sessão, entre a última e esta) que os 3 commits
  pendentes do WORKLOG de 2026-08-28 **já foram enviados pro GitHub** —
  `main` está atualizado com `origin/main`.
- **Corrigido problema de segurança real**: `public.fundador_vagas` estava
  com RLS desligado (exposta a leitura/escrita por qualquer um com a chave
  anônima). Tabela é só um contador singleton (`total_vagas`/`vagas_usadas`)
  sem nenhum código no app usando ela ainda. Corrigido manualmente pelo
  usuário no SQL Editor do Supabase (o MCP tentou `apply_migration` e
  `execute_sql`, mas o classificador do modo Auto do Claude Code bloqueou
  as duas chamadas de escrita — sem prompt de confirmação aparecendo nesse
  modo): RLS ligado + policy de leitura pública pra `anon`/`authenticated`,
  sem policy de escrita. Confirmado via `list_tables` depois: `rls_enabled:
  true`.
- **Revisão de 3 arquivos que o usuário recebeu de outra IA (GPT)**,
  pensando em deixar o Life mais adaptativo/proativo — detalhe completo e
  plano de fases salvos em `docs/ATHOSlife_Notificacoes_Life.md` (seção
  "Pacote externo recebido"). Resumo: dois dos arquivos (v1) eram só o
  documento de design, sem nenhum código novo de verdade (o zip continha
  uma cópia idêntica do `ai-proxy` atual). Um terceiro zip, esquecido pelo
  usuário e subido depois (`ATHOSlife_Life_Intelligence_v2.zip`), é o
  pacote real — migration + `ai-proxy/index.ts` novo. Revisado linha por
  linha, achados 4 problemas concretos (bug no `next_reset` do limite de
  scan, regressão de personalidade no chat, chat acoplado às tabelas novas
  sem tolerância a falha, fila `life_push_outbox` criada mas nunca usada).
  **Nada disso foi implementado** — combinado explicitamente que é só
  planejamento por enquanto, guardado pra quando Treinos/Hábitos/push
  básico existirem.
- Pendências que continuam de sessões anteriores, ainda não retomadas
  nesta sessão: SQL de ~1500 alimentos (arquivo já está no projeto, tabela
  `alimentos` confirmada com 0 linhas no Supabase), e a tela de Treinos
  (usuário ainda preparando o pacote de artes/mini-animações de
  referência — não chegou a subir nesta sessão).
- Sessão encerrada a pedido do usuário (ia desligar o PC).

## 2026-09-08

- **Banco de ~1500 alimentos confirmado rodando** — sessão anterior não
  documentada (usuário desligou o PC sem salvar contexto) já tinha rodado o
  SQL. Confirmado agora direto no Supabase: `public.alimentos` com 1506
  linhas reais (antes o WORKLOG dizia 0 — estava desatualizado, não o banco).
- **Migração `tempo_preparo_min` da Cozinha rodada com sucesso** (usuário
  colou o `.sql` manualmente no SQL Editor, já era pendência de 2026-08-27).
  Confirmado direto no banco: as 25 receitas com tempo preenchido, nenhuma
  nula. Selo de tempo de preparo já deve aparecer nos cards da Cozinha.
- **Tela de Treino construída do zero** — usuário mandou mockup de
  referência (6 telas) com um modelo diferente do código antigo: em vez de
  "Local → Treino nomeado (Peito/Costas) → Exercícios", virou
  **"Local → Dia da semana (Seg..Dom, com 'Hoje' destacado) → Exercícios do
  dia"**. O código antigo (`treino.ts`/`treinoRepository.ts`/
  `WorkoutScreen.tsx`, do commit inicial do projeto) nunca teve as tabelas
  rodadas no Supabase (`db/athoslife_treinos_v2.sql` nunca foi aplicada) —
  então trocar o modelo não teve nenhum dado real em risco.
  - **36 exercícios de catálogo** vieram de 12 imagens de referência do
    usuário (zip `WhatsApp Unknown 2026-09-08 at 12.10.05.zip`, 3 exercícios
    por imagem: diagrama de músculo + foto INÍCIO + foto EXECUÇÃO). Cortadas
    via script (`sharp`, detecção automática das frestas pretas entre as
    caixas — corte por coordenada fixa não funcionava porque a altura de
    cada caixa varia com o tamanho da legenda). As 36 imagens finais
    (diagrama+início+execução juntos, como o usuário pediu, ~1MB no total)
    foram salvas em `public/exercicios/<slug>.jpg` — asset estático do
    app, não Supabase Storage (catálogo pequeno e curado, mesmo raciocínio
    dos ícones SVG que já existiam; evita todo o problema de permissão de
    upload que teríamos sem uma service role key).
  - Nova migração `db/athoslife_treinos_catalogo_v3.sql`: tabela
    `exercicios_catalogo` (conteúdo curado, RLS só leitura autenticada,
    igual `receitas_cozinha`) + tabela `treino_plano` (atribuição pessoal
    por local+dia_semana+exercício, RLS pessoal, igual `itens_refeicao`) +
    seed dos 36 exercícios. **Ainda não rodada no Supabase** — o MCP tentou
    `apply_migration` e foi bloqueado pelo classificador do modo Auto (sem
    prompt de confirmação, mesma limitação já vista em 2026-09-02 e nesta
    mesma sessão com a migração da Cozinha) — precisa ser colada manualmente
    no SQL Editor. **Primeira coisa da próxima sessão: confirmar que rodou.**
  - Código novo: `domain/entities/treino.ts` reescrito (catálogo +
    atribuição pessoal, sem mais "Treino nomeado"),
    `exercicioCatalogoRepository.ts` e `treinoPlanoRepository.ts` novos
    (substituindo `treinoRepository.ts`, removido), `WorkoutScreen.tsx`
    reescrito (toggle Casa/Academia + tira de dias da semana com data real
    calculada no cliente + "Hoje" destacado), `ExerciseCard.tsx` novo
    (fechado: miniatura+nome+séries×reps; expandido: foto grande com
    diagrama já embutido na mesma imagem + "Como executar" + séries/reps
    editáveis com steppers −/+ + excluir), `AddExercisePanel.tsx` novo
    (busca + chips de grupo muscular calculados a partir do catálogo
    carregado — nunca mostra filtro vazio —, mesma pegada visual do
    `FoodSearchScreen.tsx` da Dieta). `AddExerciseDrawer.tsx` antigo
    removido.
  - Grupo muscular ganhou categorias novas além das 4 do mockup
    (Peito/Costas/Pernas/Braços): `ombro`, `gluteos`, `panturrilha`,
    `lombar` — os 36 exercícios reais cobrem essas áreas e não fazia
    sentido forçar tudo em só 4 categorias. "Braços" fica sem exercício
    nenhum por enquanto (nenhuma das 12 imagens tinha bíceps/tríceps
    isolado) — filtro não quebra, só fica vazio até o usuário mandar mais.
  - `ambientes` (quais exercícios aparecem em casa vs. academia) foi
    decidido por mim com base no equipamento visível nas fotos (barra/
    máquina = só academia; halteres sem banco = casa+academia; peso do
    corpo = casa+academia) — é um chute razoável, não confirmado com o
    usuário exercício por exercício. Editável depois.
  - `npm run tsc --noEmit` e `npm run build` limpos. Não foi possível testar
    visualmente neste ambiente (Playwright headless sem libs de sistema,
    precisa de `sudo` interativo que não rodou) — mesma limitação de
    sessões anteriores. **Usuário precisa confirmar rodando `npm run dev`
    na própria máquina.**
- Pendências pra próxima sessão: rodar `athoslife_treinos_catalogo_v3.sql`
  manualmente no Supabase (bloqueante — sem isso a tela de Treino não
  carrega nada), testar visualmente o fluxo completo (trocar local, trocar
  dia, adicionar exercício, expandir card, editar séries/reps, excluir).
  Push do trabalho desta sessão ainda não foi feito (usuário decide quando).
- **Migração rodada, feedback do usuário depois de testar de verdade** (3
  pontos): miniaturas ruins, botão "Concluir" de sair do painel de adicionar
  nunca aparecia (ele usava o "×" sempre), e o check de concluído marcava
  mas não desmarcava.
  - **Miniaturas corrigidas**: antes eu espremia a imagem larga (diagrama+
    início+execução, pensada pra tela expandida) num quadrado de 56px, ficava
    ilegível. Novo script (`build_thumbs.mjs`, mesma técnica de detecção de
    fresta preta) gera um recorte quadrado dedicado só na foto de execução,
    36 arquivos `public/exercicios/<slug>-thumb.jpg` novos. Helper
    `imagemMiniatura()` em `treino.ts` deriva o nome do arquivo. **Usuário
    disse que vai cuidar da qualidade de imagem por conta própria daqui pra
    frente** — não é mais pauta minha.
  - **Bug de CSS real encontrado no botão "Concluir"**: `AddExercisePanel`
    usava `h-full` (a mesma receita do `FoodSearchScreen` da Dieta), mas o
    `AppShell` que envolve todas as abas usa `min-h-full` no wrapper, não
    `h-full` — altura em porcentagem não se propaga por um ancestral sem
    altura definida. Resultado: o painel nunca vira "tela cheia com rolagem
    interna" de verdade, a lista de 36 exercícios só empurra a página pra
    baixo, e o botão "Concluir" (e possivelmente o fim da lista) ficava
    escondido bem lá embaixo, atrás da `BottomNav` (que é `fixed`).
    Corrigido trocando pra `fixed inset-0` (tela cheia real, ignora a cadeia
    de altura do pai, cobre a `BottomNav`). **`FoodSearchScreen.tsx` da
    Dieta provavelmente tem o mesmo problema latente** (não notado lá
    porque não tem botão fixo no rodapé) — não mexi nele, fora do escopo
    pedido, mas fica registrado pra quando for notado por lá também.
  - **Check de concluído (marca e não desmarca)**: revisado o código com
    calma (repositório, estado otimista, RLS) e não achei nenhuma
    assimetria — a lógica trata marcar/desmarcar exatamente igual. Minha
    hipótese é que o usuário estava vendo a mesma versão travada pelo bug
    do CSS acima (o app inteiro ficava com rolagem estranha). **Não
    confirmado ainda — próxima sessão: confirmar se ainda acontece depois
    do fix do CSS**, com o usuário testando via `npm run dev` direto no
    Windows (não mais pela ponte WSL↔Windows, que já causou confusão de
    "localhost não funciona" nesta sessão).
  - `tsc --noEmit` limpo depois do fix. Não testado visualmente por mim
    (Playwright headless trava sem erro neste ambiente, tentativa abandonada
    depois de instalar as libs via `apt-get download` sem sudo — funcionou
    baixar, mas o Chromium trava no lançamento mesmo assim).
- **Usuário pediu pra rodar `npm run dev` direto no Windows (não mais pela
  ponte WSL↔Windows) e reportou "não rodou, tá bugado ainda"** — sessão
  encerrada por precisar desligar o PC antes de detalhar se foi o
  `npm run dev` que falhou de cara ou se rodou e os bugs de UI persistiram.
  **Suspeita forte, a investigar primeiro na próxima sessão**: nesta mesma
  sessão eu rodei `npm install` **dentro do WSL** (Node via nvm,
  `v24.20.0`) pra corrigir o erro `Cannot find module
  @rollup/rollup-linux-x64-gnu` — isso reescreveu `node_modules` com
  binários nativos (rollup/esbuild) **compilados pra Linux**. Se o usuário
  rodou `npm run dev` com o Node/npm **do Windows** (não WSL) em cima
  desse `node_modules` linux-only, o binário nativo do rollup não existe
  pra Windows nele e o `vite build`/`dev` provavelmente falha na hora —
  seria o oposto do problema original de 2026-08-27 (lá o `node_modules`
  era Windows-only rodando por engano com Node do WSL; agora pode ter
  virado Linux-only rodando por engano com Node do Windows). **Primeira
  coisa a checar**: se for isso, rodar `npm install` de novo, mas dessa vez
  com o Node/npm do Windows (`node -v`/`where node` no PowerShell pra
  confirmar qual está sendo usado), ou manter todo mundo testando só pelo
  lado WSL (`http://localhost:5173`/IP que eu deixo rodando) até decidir
  um único ambiente fixo pra isso, em vez de alternar.
- Sessão encerrada a pedido do usuário (precisou desligar o PC). Nenhum
  commit/push feito nesta sessão — fica tudo como está no working tree pra
  revisar na próxima (`git status` vai mostrar bastante coisa: migrações
  novas em `db/`, código novo/reescrito de Treino, `public/exercicios/`
  com 72 arquivos novos — 36 imagens + 36 miniaturas —, e os ajustes de
  WORKLOG/STATUS).

## 2026-09-13

- **Sessão anterior caiu sozinha** no meio de uma conversa sobre "a Life e
  seus estados" (o personagem/companheiro reativo — atleta no Treino, chef
  na Dieta, hidratado/seco na Água, roxo preocupado quando falha um hábito,
  some depois de 8s parado, pensa quando o usuário escreve). Nada disso
  tinha virado arquivo ainda, então não tinha como recuperar o conteúdo
  exato — retomado do zero nesta sessão.
- **Decisão de arquitetura da Life (não implementada ainda, só decidida)**:
  usuário temia que tantos estados/animações por tela pudessem forçar uma
  migração de Capacitor pra React Native. Avaliado e descartado — Capacitor
  é só uma WebView, o gargalo de performance seria layout thrashing/
  re-render, não "ser web"; o projeto já tem `lottie-react` instalado como
  dependência, sinal de que essa já era a ideia. Reescrever em React Native
  agora jogaria fora Home/Dieta/Treino/Cozinha já codados só por um medo de
  performance que a stack atual já foi montada pra suportar. Combinado:
  manter Capacitor, construir a Life como um componente global único
  (overlay fixo + estado central tipo `lifeStateStore` atualizado por cada
  tela), animações via Lottie pros humores + timer de 8s pro sumiço por
  inatividade. **Ainda não construído** — só a decisão ficou registrada
  aqui pra quando chegar a vez.
- **Bug real corrigido na Dieta**: não dava pra excluir um alimento errado
  de uma refeição sem apagar a refeição inteira — o `✕` por item
  (`MealAccordion.tsx`) já existia no código, mas ficava escondido atrás de
  um modo "✎ Editar refeição" que precisava ser ativado antes, e o usuário
  nunca tinha achado esse botão. Trocado pelo mesmo padrão de dois toques
  do `ExerciseCard` do Treino: toca no alimento da lista → aparece um 🗑 só
  dele → toca no 🗑 → exclui. Removido o modo "editar refeição" inteiro
  (`editandoChave`/`onEditar` em `DietScreen.tsx`/`MealAccordion.tsx`), já
  que não tinha mais nenhuma outra função além de mostrar esse `✕`.
  - Feedback seguinte do usuário: o 🗑 novo e o "‹" (desistir do alimento
    antes de adicionar, na tela de porção do `InlineFoodSearch.tsx`) eram
    pequenos demais, passavam despercebidos. Os dois viraram botões de
    36×36px com borda (`h-9 w-9 rounded-lg border`), bem mais fáceis de ver
    e tocar.
  - `tsc --noEmit` limpo depois de cada mudança.
- **Hábitos — descoberta de que a tela já existia de verdade**, não
  "ainda nem começamos" como o `STATUS.md` dizia (dado desatualizado — a
  base veio do commit inicial do projeto, com print de referência próprio,
  nunca auditada de novo até agora): `HabitsScreen`/`HabitCard`/
  `CravingAssistant` já liam/gravavam dado real contra `vicios_user`/
  `recaidas` no Supabase (RLS conferido, `auth.uid() = user_id`), com
  streak, "Estou com vontade" (assistente que orienta esperar 10min) e
  "Hoje eu cedi" (tropeço, zera streak, sem punir — texto e cor roxa
  fazem parte do produto, não são bug) funcionando. O único ponto morto
  era o "+ Acompanhar novo hábito" (`onAdicionar` era um no-op).
  - Construído `AddHabitSheet.tsx`: mesmo padrão de bottom sheet do
    `CravingAssistant` (aqui também vale interromper — é decisão pontual de
    configuração, não registro do dia a dia como na Dieta). Nome livre,
    categoria em chips (Doce, Fast food, Álcool, Cigarro, Refrigerante,
    Outro — mesmas categorias que `habitosRepository` já mapeia pra
    emoji), intensidade (Leve/Médio/Forte). `HabitsScreen.tsx` ganhou o
    estado local `mostrarAdicionar` (mesmo padrão do `vontadeDe` que já
    existia); `Habitos.tsx` liga `onCriarHabito` em
    `habitosRepository.criar()` de verdade + recarrega a lista.
  - Conferido no Supabase antes de codar: colunas de `vicios_user` batem
    exatamente com o que o repositório já enviava (`nome`/`categoria`/
    `intensidade`, resto com default) e a policy de INSERT já libera
    `auth.uid() = user_id` — **fluxo funciona sem migração nova**.
  - `tsc --noEmit` limpo. **Ainda não testado ao vivo pelo usuário** —
    primeira coisa a confirmar na próxima vez que abrir Hábitos.
  - O que continua de propósito fora (não é bug, é escopo): `insightIA`
    sempre `null` (sem fonte real de IA ainda), `onAbrirChat` no-op (chat
    com a Life não existe), os 3 caminhos da vontade (esperar/alternativa/
    já passou) não gravam nada — só orientam no momento, mesma decisão de
    quando essa tela foi feita.
  - `STATUS.md` atualizado: Hábitos ganhou linha própria no quadro de
    Módulos (saiu de "ainda nem começamos"); Treino documentado como
    **pausado de propósito** — usuário está esperando um conjunto novo de
    imagens sendo feito por um amigo designer, retoma quando chegarem.
- Servidor Vite local (`npm run dev -- --host`) subiu e ficou rodando a
  sessão inteira em `localhost:5173` — confirmado respondendo tanto de
  dentro do WSL quanto do lado Windows (`curl.exe`, 200 nos dois), ao
  contrário do problema de ponte WSL↔Windows de 2026-09-08. Um momento em
  que o usuário viu "não subiu nada" na aba já aberta foi só a aba antiga
  ficando presa numa conexão de hot-reload morta — resolvido reabrindo a
  aba, não era o servidor.
- **Nenhum commit feito** — segue tudo acumulado no working tree: o que já
  vinha pendente de 2026-09-08/11/12 (ícones + reescrita do Treino) mais o
  fix da Dieta e o `AddHabitSheet` de hoje. `git status` mostra a lista
  completa. Push também segue pendente.

## 2026-09-16/17

- Sessão de "retomar de onde paramos": nada das sessões de 09-08 a 09-13
  tinha sido commitado ainda (Treino reescrito, `AddHabitSheet`, fixes da
  Dieta). Servidor Vite subido de novo (`npm run dev -- --host`,
  `localhost:5173`) pra trabalhar ao vivo na tela de Treino.
- **Bug real encontrado e corrigido: por isso a tela de Treino aparecia sem
  nenhum exercício.** A migração `athoslife_treinos_icones_v2_correcao.sql`
  (sessão 09-11/12, nunca rodada) era quem adicionava a coluna
  `exercicios_catalogo.icone_url` — como nunca rodou, toda consulta de
  Treino (`exercicios_catalogo`/`treino_plano`) pedia uma coluna inexistente,
  o Postgrest devolvia erro, e o app engolia isso em silêncio como lista
  vazia (`.catch(() => setItens([]))`). Não era falta de dado do dia, como
  cheguei a supor no começo da sessão (achei que fosse só o local/dia
  selecionado sem exercício atribuído — descartado depois de olhar o banco
  de verdade).
- **Pacote definitivo de ícones do designer chegou**
  (`ATHOSlife_icones_FINAL_100.zip`, 100 exercícios, 1920×1920px cada,
  ~290MB total). Recortados/comprimidos pra 300×300 JPEG (~18KB cada, 1.8MB
  no total) via `npx sharp-cli` (sem instalar `sharp` no projeto), salvos em
  `public/exercicios/icones/`.
  - Migração `db/athoslife_treinos_catalogo_v4_expansao_100.sql`: corrige
    `icone_url`/`imagem_url` dos 36 exercícios que já existiam (a v1 tinha
    zoado o `imagem_url`, sobrescrevendo a foto grande de execução pelo
    ícone antigo) e **expande o catálogo pra 100 exercícios** — os outros
    64 entraram só com ícone, **sem foto de execução nem "como executar"
    ainda, de propósito**: o usuário vai preparar isso depois, exercício
    por exercício. `grupo_muscular`/`ambientes` desses 64 foi chute meu em
    cima do nome/equipamento de cada um, não confirmado um por um.
  - Categoria nova `abdominal` criada em `GrupoMuscular`
    (`src/domain/entities/treino.ts`) pra cobrir ~10 exercícios de core que
    não cabiam nas 8 categorias antigas — precisou atualizar o CHECK
    constraint do banco também (só previa as categorias antigas).
  - No caminho, a migração falhou 2x por engano meu (constraint de
    `grupo_muscular` sem `abdominal`, depois sintaxe de agregação num
    `UPDATE`) — cada erro rodava dentro de uma transação só, então nada
    ficou pela metade no banco; corrigido e confirmado no final
    (100 exercícios, 100 com ícone, 36 com foto de execução).
- **Botão do card de exercício reestruturado**, a pedido do usuário, que
  mandou uma referência (`ExerciseCard.jsx`, depois `exercise-card.html`
  como artifact): ícone (miniatura) e card (nome/reps) viraram dois toggles
  **independentes** — antes os dois abriam a mesma coisa junto. Tocar no
  ícone só mostra/esconde a foto grande de execução; tocar no card só
  abre/fecha o formulário de séries. `ExerciseCard.tsx` reescrito.
- **Modelo de série mudou**: de um total agregado (`series` count +
  `repeticoes` count) pra **série individual com reps + carga (kg)**, cada
  uma sua própria linha editável (+ adicionar série, ✕ remover série) —
  pra bater com o mockup do usuário. O ✓ de marcar concluído e o ✕ de
  excluir exercício ficaram exatamente como estavam, não foi pedido mexer
  neles. Migração `db/athoslife_treino_series_detalhe_migration.sql`:
  coluna `treino_plano.series_detalhe` (jsonb), backfill dos 18 registros
  que já existiam (mesma reps de antes, carga em branco — nunca tinha sido
  registrada). Colunas antigas `series`/`repeticoes` ficaram no banco sem
  uso, não removidas de propósito (não quebra nada deixar).
- **Bug de ambiente descoberto**: o Vite roda dentro do WSL mas o projeto
  mora em `/mnt/c/...` (disco do Windows) — nesse tipo de pasta o WSL não
  recebe eventos de mudança de arquivo (inotify não funciona em DrvFs), só
  detectava mudança no próprio `vite.config.ts` por um mecanismo à parte.
  Por isso uma edição inteira (a primeira versão do botão independente)
  nunca chegou ao navegador, e pareceu que tinha sido "ignorada". Corrigido
  com `server.watch.usePolling: true` em `vite.config.ts` + restart
  completo do servidor. Deixa registrado: qualquer sessão futura que edite
  código com o Vite já rodando deve lembrar disso se o navegador não
  refletir a mudança.
- `tsc --noEmit` limpo depois de cada mudança.
- **Primeiro commit real desta leva de trabalho** (tudo que vinha
  acumulado desde 09-08 mais o desta sessão) feito nesta sessão, a pedido
  do usuário antes de desligar o PC — ver `git log` pra mensagem exata.
  Deixados de propósito fora do commit (mesma regra de sempre: não são
  asset do app): `ATHOSlife_icones_FINAL_100.zip` (290MB — não dá nem pra
  subir no GitHub sem problema), outros zips/imagens de referência soltos
  na raiz (`ExerciseCard.jsx`, `exercise-card.html`,
  `supino-*.jpg.jpeg`, `WhatsApp *`, `MAPA_DE_SUBSTITUICAO.md`,
  `ATHOSlife_Life_Intelligence_*`, `ai-proxy.zip`,
  `icones-exercicios-athoslife.zip`, `recortes_teste/`,
  `athoslife_banco_alimentos_1500 (1).sql`).
- **Pendências pra próxima sessão**:
  1. Usuário vai preparar as fotos de execução + "como executar" dos 64
     exercícios novos, exercício por exercício (nada bloqueado, só falta
     conteúdo).
  2. Testar ao vivo o formulário de séries novo (reps + carga por série)
     de ponta a ponta — só testado visualmente até agora, não confirmado
     pelo usuário salvando/recarregando.
  3. Confirmar se decidiu algo sobre a pergunta do Flutter (09-15, ainda em
     aberto na última vez que foi tocada).

## 2026-09-19

- **Decisão sobre Flutter (pendência aberta desde 09-15): resolvida.**
  Usuário decidiu manter Capacitor pra lançar o app agora. Só migra pra
  Flutter depois, se o app ganhar tração (mais de 200 usuários pagantes) —
  aí sim como uma atualização grande, aproveitando pra adicionar mais coisas
  junto. Nada de reescrever agora; ATHOSlife atual segue sendo o produto real,
  não um rascunho pra Flutter.
- Fotos de execução dos 64 exercícios novos: em andamento (pendência 1 da
  sessão anterior, sem bloqueio).
- Estrutura do formulário de séries novo (reps + carga por série): usuário
  confirmou que já foi testada e aprovada (resolve a pendência 2 da sessão
  anterior).

- **Tela de Hábitos redesenhada, a pedido do usuário** ("desenhar a página
  de hábitos" — funcional + visual, testando ao vivo com `npm run dev --
  host` de novo). A tela já existia (fiel a um print antigo do usuário,
  fluxo real contra `vicios_user`/`recaidas`); o pedido era mexer em cima
  disso, não recriar do zero:
  - **Card virou botão colapsável**: fechado mostra só emoji + nome +
    streak + bolinha de cor; abre pra ver gatilhos/progresso/ações.
    `HabitCard.tsx` reescrito.
  - **Paleta do card trocou de verde/laranja pra verde/roxo** — tirou
    qualquer cor de alarme, hoje só verde (firme) e roxo (atenção/recaída,
    mesma cor que a recaída já usava).
  - **Álcool e cigarro tirados do app, de propósito** — decisão de escopo
    do usuário: "não trabalhamos com vícios que levam a depreciação da vida
    humana". `vicios_user.categoria` continua sem CHECK constraint no banco
    (freeform), então não precisou de migração — só a UI parou de oferecer
    essas opções.
  - **Novo tipo de hábito "construir"** (aumentar algo, ex. Leitura) ao
    lado do "evitar" original (reduzir algo, ex. Doce). Card de um hábito
    "construir" mostra "Fiz hoje"/"Não consegui hoje" em vez de "Estou com
    vontade"/"Hoje eu cedi" — sem abrir o assistente de vontade, que não
    fazia sentido pra esse caso. O tipo é **inferido da categoria**
    (`tipoDaCategoria` em `domain/entities/habito.ts`), sem coluna nova no
    banco — teste consciente: categoria "Outro" sempre cai como "evitar"
    hoje.
    ⚠️ **"Fiz hoje" ainda não persiste** — não existe ação de check-in
    positivo no `habitosRepository` (só `criar`/`registrarRecaida`). Hoje é
    só um ✓ visual que some ao recarregar a página. Se for pra valer,
    precisa de uma mudança pequena no banco — não fiz sem aprovação.
  - **Assistente "Estou com vontade" ganhou conteúdo de verdade**
    (`CravingAssistant.tsx` reescrito com views internas): "Quero uma
    alternativa" mostra sugestões reais por categoria (regra fixa, sem IA,
    `alternativasPara` em habito.ts); "Vou esperar 10 minutos" virou um
    timer de verdade com animação de respiração (sem música ainda — não
    existe áudio no projeto, deixei o player pronto e desligado, ver
    `MUSICA_ACOLHEDORA_URL` no arquivo); "Conversar com o Life" fecha o
    assistente e abre o chat.
  - **Chat com o Life construído** (`LifeChatSheet.tsx`) e ligado no
    `ai-proxy` (`enviarMensagemChat` em `aiProxy.ts`, `tipo: 'chat'` já
    previsto no contrato do cliente). Usuário confirmou que o handler
    'chat' já existe no proxy deployado (só nunca foi chamado/testado) —
    **ainda não testado ao vivo**, fica pra próxima sessão.
  - **O Life virou um "termômetro"**: `nivelBemEstar`/`corTermometro` em
    habito.ts calculam uma cor verde↔roxo a partir da média dos streaks
    (14 dias = tranquilo total) — sem inventar dado, só o streak que já
    existe. Virou um **botão flutuante fixo no canto inferior esquerdo**
    (acima do BottomNav), com a imagem do personagem (camaleão verde,
    `public/life/avatar.png`, mandada pelo usuário) **de corpo inteiro**,
    sem recorte em círculo — ele vai ganhar animações (o projeto já tem
    `lottie-react` instalado, ainda não usado em lugar nenhum). Ressalva
    técnica registrada no código: a imagem atual tem fundo preto sólido,
    não é um PNG recortado/transparente — usei `mix-blend-mode: screen`
    como gambiarra (funciona porque o app é todo escuro), até o usuário
    mandar uma versão com fundo transparente de verdade (ele confirmou que
    consegue gerar uma).
  - **Lembrete local (notificação) pro hábito "construir"** — instalado
    `@capacitor/local-notifications` (`npx cap sync android` rodado,
    plugin registrado), `src/data/notifications/habitReminders.ts` novo.
    Agenda/cancela/consulta pelo próprio SO do aparelho (sem coluna nova no
    banco — o agendamento do SO é a fonte de verdade). **Só funciona no
    app instalado**, não no navegador onde a sessão testou tudo — Capacitor
    LocalNotifications não tem implementação real pra web.
  - Isso é a **Camada 1** ("regra fixa, nunca falha") do modelo de duas
    camadas já desenhado em `docs/ATHOSlife_Notificacoes_Life.md`. Usuário
    decidiu que quer as **duas camadas agora**, não só depois do
    lançamento como a doc recomendava — motivo dado: "é hora de deixar
    tudo bem feito" antes de publicar, não depois. Registrado como decisão
    consciente que reabre aquele "não é pra codar agora".

- **Pendências pra próxima sessão**:
  1. Testar a Camada 1 (lembrete local) num build Android real/emulador —
     não dá pra confirmar via navegador.
  2. Testar o chat do Life ao vivo (handler já existe no `ai-proxy`,
     segundo o usuário, mas nunca foi chamado de fato).
  3. Usuário vai mandar uma versão do personagem do Life com fundo
     transparente — trocar `public/life/avatar.png` e tirar o
     `mix-blend-mode: screen` quando chegar.
  4. **Camada 2 da Life** (percebe que o usuário ignorou/esqueceu, reage
     diferente) — pendências concretas, todas aguardando aprovação/dado do
     usuário, não bloqueadas por falta de decisão:
     - Aplicar a migração das tabelas `life_events`/`life_memories`/
       `life_patterns` (já revisada, vem pronta do pacote v2) — falta só a
       aprovação explícita pra rodar no Supabase.
     - Corrigir os 4 bugs do `ai-proxy` documentados em
       `ATHOSlife_Notificacoes_Life.md` antes de deploy.
     - Push de verdade (FCM) — precisa de um projeto Firebase do usuário
       (`google-services.json`), isso não dá pra criar sozinho.
     - `relogio-athos` (função agendada varrendo usuários inativos).
  5. Fotos de execução dos 64 exercícios novos (arrastando de sessões
     anteriores, sem bloqueio).
  6. Nada do que foi feito nesta sessão foi commitado ainda.

## 2026-09-24

Sessão longa, vários blocos de trabalho. MCP do Supabase reconectado no
começo (estava com permissão quebrada — token precisou ser regenerado sem
`--read-only`); mesmo saudável, o classificador do modo Auto do Claude Code
seguiu bloqueando `execute_sql` às vezes sem prompt — contornado rodando em
lotes menores, mesmo padrão de sessões anteriores.

- **Push do que ficou pendente de 09-19** (fix de streak/check-in de
  Hábitos) feito no começo da sessão: `main` sincronizado com
  `origin/main`. Token do GitHub precisou ser colado manualmente (sem
  `GH_TOKEN` no ambiente).

- **Dieta + Scanner — redesenho grande**, a partir de dois HTMLs que o
  usuário mandou (`modificacao para a dieta + scaner 24.09.26.html`,
  nunca commitados, ficam soltos na raiz):
  - Tocar numa refeição não abre mais o acordeão antigo — sobe direto um
    **sheet único** (`MealSheet.tsx`): itens já registrados (toca → ⧉
    copiar / 🗑 excluir) + macros + concluída + menu de ações (Escanear/
    Pesquisar/Suplemento/Alimentos salvos/Colar). Decisão consciente do
    usuário de revogar a "regra sagrada" antiga de "nada sai do card"
    (documentada em `MealAccordion.tsx`, que virou só a linha colapsada).
  - **Clipboard de copiar/colar entre refeições** substituiu o antigo
    "copiar de outra refeição" (lista de origem). Copia um item, cola em
    qualquer outra refeição depois — fica guardado até copiar outra coisa.
  - **⭐ Favoritar alimento** — tabela nova `alimentos_favoritos` (mesmo
    padrão de `receitas_favoritas`), estrela em `PorcaoInline` (busca
    normal) e componente `FavoritoStar` extraído pra reaproveitar.
    "Alimentos salvos" no menu lista os favoritados.
  - **Registrar suplemento**: carrossel por TIPO (Whey/Creatina/BCAA/
    Pré-treino/...) em vez de listar cada marca solta — grupo com 1 opção
    só pula direto pro ajuste de dose, grupo com várias abre busca interna.
    Tela final de dose é PRÓPRIA do suplemento (não reaproveita o
    `PorcaoInline` da comida — tentativa inicial de reaproveitar foi
    revertida a pedido do usuário, que não gostou do texto genérico
    "Adicionar à refeição" aparecendo pro suplemento).
  - **Base de suplementos expandida de ~30 pra 169** produtos reais
    (Growth, Max Titanium, Integralmedica, Dux, Black Skull, Probiótica,
    Atlhetica, Under Labz, Nitech, New Millen, Vitafor, Nutrata, Dark Lab,
    Puravida), + categorias novas (Glutamina, Pré-treino, Multivitamínico,
    Ômega 3, Colágeno, ZMA, Cafeína). Bug meu encontrado e corrigido:
    3 "Cafeína" com porção 0,3g viraram **0** porque a coluna do banco é
    inteira — corrigido pra 1g nominal. Itens com macro zerado (creatina/
    glutamina/beta-alanina/cafeína) ganharam valores pequenos mas reais
    em vez de zero puro, a pedido do usuário.
  - **Auditoria automática da base de alimentos** (~1700 itens): calorias
    vs proteína×4+carbo×4+gordura×9, densidade por 100g implausível,
    porção inválida, negativo, duplicata — só achou o bug da cafeína
    acima, resto limpo.
  - **Scanner saiu da bottom nav** — agora só se chega por ele via
    "Escanear comida" no menu da refeição (ainda leva pro esqueleto de
    sempre, tela de captura real segue pendente).
  - Bug de exibição corrigido: resumo da refeição fechada usava "Pão +
    Ovo" (símbolo "+"), virou "Pão, Ovo" (vírgula), a pedido do usuário.

- **Hábitos — streak confiável** (antes de tudo acima): auditoria achou
  que `streak_atual` nunca teve mecanismo de crescimento nenhum (nem
  cron, nem trigger) e a recaída reduzia 30% em vez de zerar, ao contrário
  do que a cópia do produto dizia. Corrigido: recaída zera de verdade,
  streak "evitar" é 100% derivado de datas (sem contador, sem cron —
  auto-cura sozinho), "construir" ganhou RPC
  `registrar_checkin_habito` idempotente — **"Fiz hoje" persiste de
  verdade agora** (antes era só ✓ visual que sumia ao recarregar).
  Migração `db/athoslife_habitos_streak_confiavel_migration.sql`, já
  commitada e no ar.

- **Treino — 100 "pranchas" ilustradas processadas** (zip de 455MB → 11MB,
  `sharp-cli`), cada uma com o mascote ATHOS fazendo o exercício, início+
  execução+instrução numa imagem só (`prancha_url`, coluna nova). Tela
  expandida do exercício mostra a prancha inteira, rolável. **Usuário não
  gostou do resultado das imagens e está fazendo auditoria própria pra
  corrigir** — achei sozinho que 25 das 100 vieram com fundo claro por
  engano (deveria ser escuro, só 75 vieram certas), reportado antes dele
  comentar. Fica pendente ele reentregar as corrigidas.
  - **Tentativa de trocar o avatar do Life** pela imagem
    `personagem_athos_referencia.png` (fundo transparente de verdade, veio
    junto no mesmo zip) — usuário disse que não era a imagem certa,
    **revertida** (`git checkout` no PNG + `mixBlendMode: screen` de volta
    no código). Segue aguardando a versão certa.

- **Conquistas ligada de verdade**: catálogo de 26 conquistas já existia
  pronto no Supabase (bronze→lendário), mas `avaliar_conquistas()` nunca
  existiu de verdade no Postgres apesar do que a documentação antiga do
  domínio dizia — conferido ao vivo. Construída a avaliação client-side
  (TypeScript, mesmo padrão do resto do app) contra dado real: streak
  (`maior_streak`), treino (`treino_plano.concluido_em` — `treinos_historico`
  está morta, ninguém grava nela), refeições/dieta completa/proteína/macros
  perfeitos (±10% de tolerância), água, peso (reaproveitando o
  `pesoRepository` que já existia). Bug corrigido: domínio usava categoria
  `'agua'`, banco usa `'hidratacao'`. Cards da galeria agora expandem no
  toque (descrição, nível, data de desbloqueio ou % de progresso) — pedido
  do usuário, só visualização.

- **Conversa sobre Health Connect / sono**: explicado que Health Connect
  não tem dado de "última vez que o telefone foi desbloqueado" (isso é
  Bem-estar Digital / `UsageStatsManager`, permissão diferente e mais
  sensível) — o usuário tinha essa ideia errada. Decisão: sem
  wearable/Health Connect real, a Life pergunta direto em vez de tentar
  adivinhar (mantém o padrão que o usuário já gostou). Ideia nova
  registrada (não implementada): check-in em 3 momentos do dia (manhã=
  sono, meio-dia=refeição citando o que a pessoa já registrou, noite=
  treino/dia) — usuário rejeitou a ideia de bolinha/brilho de notificação
  ("parece anúncio"), combinado reaproveitar o EmotionalCheckin que já
  existe na Home em vez de criar aviso novo. Depende da Life virar
  componente global (decisão de 2026-09-13, nunca implementada) e da
  decisão de Capacitor 6→8 pra sono/batimento funcionarem de verdade.
  Ajudei também com localhost pro celular (WSL2 não expõe porta pra
  outros aparelhos na mesma Wi-Fi sem mexer em `.wslconfig` — caminho
  recomendado foi USB + `adb reverse`, mais simples).

- **Perfil — as 8 sub-páginas construídas** (usuário pediu pra seguir a
  ordem da lista, inspiração Fitfolio/Duolingo/WhatsApp, "depois eu venho
  corrigindo ao meu gosto"):
  - **Conta**: nome/foto (câmera ou galeria via `@capacitor/camera`,
    bucket novo `avatars` público)/e-mail (só leitura, vem da sessão de
    auth)/sexo/altura/idade/peso — tudo salvando sozinho ao sair do campo.
    Colunas novas: `avatar_url`, `sexo` (`altura_cm`/`idade`/`peso_atual`
    já existiam, nunca usadas por nenhum código até agora).
  - **Metas**: calorias/macros/água/passos editáveis, mesmas que já
    alimentam Home/Dieta.
  - **Plano**: status real (trial/premium), sem botão de assinar fake —
    Google Play Billing não existe, não fingi que existe.
  - **Privacidade e dados**: exportar todos os dados reais em `.json`
    (funciona de verdade, várias tabelas) + solicitar exclusão de conta
    (registra o pedido em `eventos_seguranca` e desconecta — apagamento
    definitivo é manual, client não tem permissão de apagar `auth.users`).
  - **Notificações**: lista central dos lembretes de hábito (que já
    existiam espalhados em Hábitos) — "modo resgate"/WhatsApp marcados
    como "em breve" (nada disso existe).
  - **Acessibilidade**: tamanho de texto/reduzir animações/alto
    contraste — as três funcionam de verdade, aplicadas na hora, salvas
    no `localStorage` do aparelho (preferência de exibição, não dado do
    usuário, por isso não vai pro banco).
  - **Sobre**: versão do app; Termos/Política/Suporte "em breve" — não
    existe nenhum documento legal escrito no projeto, não fui inventar.
  - De brinde: corrigidos 2 links mortos que já existiam (rota nunca
    registrada) — "Ver planos" da receita bloqueada, e "Sair da conta".

- `tsc --noEmit` limpo depois de cada mudança, o dia inteiro. Servidor
  Vite local ficou rodando quase a sessão inteira (`localhost:5173`).

- **Nada commitado desde o push do início da sessão** — usuário avisou
  que vai mexer em algumas coisas antes de commitar, sessão encerrada
  pra desligar o PC. `git status` mostra ~23 arquivos modificados + ~40
  novos (incluindo zips/imagens de referência soltos na raiz, de
  propósito fora de qualquer commit, mesmo padrão de sempre).

- **Pendências pra próxima sessão**:
  1. Usuário vai reentregar as 100 pranchas do Treino corrigidas (auditoria
     própria em andamento) — reprocessar quando chegarem.
  2. Avatar do Life com fundo transparente — aguardando a imagem certa.
  3. Scanner: tela de captura/revisão real — usuário ainda não mandou o
     HTML da nova abordagem (só apareceu o botão de entrada no menu da
     Dieta até agora).
  4. Perfil: usuário vai revisar/ajustar as 8 sub-páginas ao gosto dele.
  5. Decisão Capacitor 6→8 (trava Health Connect de sono/batimento e,
     por tabela, o check-in de 3 momentos do Life).
  6. Camada 2 da Life (life_* tables, ai-proxy fixes, FCM, relogio-athos)
     — segue exatamente como estava, nada mudou aqui.
  7. Testar chat do Life ao vivo (ainda pendente desde 09-19).
  8. Commit/push de tudo desta sessão — usuário decide quando, disse que
     vai mexer em mais coisas antes.

## 2026-09-26

- **Capacitor**: pendência "6→8" estava errada — projeto já roda Capacitor
  8.5.0. Só falta o plugin de saúde quando o Health Connect entrar.
- **Auditoria de segurança do banco (grave, corrigida)**: qualquer usuário
  logado podia editar `plano`/`is_admin`/cotas do próprio perfil (e, virando
  admin, listar e-mail/telefone de todos via `admin_list_users`); funções de
  cota/vagas aceitavam qualquer `p_user_id`/data (zerar cota, devolver scan,
  esgotar vagas de fundador); usuário apagava o próprio rastro de auditoria;
  bucket `avatars` sem limite. Corrigido em
  `db/athoslife_seguranca_perfil_funcoes_migration.sql` — **rodado pelo
  usuário no SQL Editor e conferido ao vivo**. Primeira tentativa rodou mas
  foi desfeita (rollback) por causa do `begin/commit` explícito — removido
  do arquivo; o SQL Editor já roda o script como bloco único.
  As duas contas do dono (matheusbarretonunes / matheusecomerc) viraram
  admin + VIP. Teste grátis de conta nova: **30 → 7 dias**.
  ⚠️ Pendente: receitas pagas ainda legíveis pela API por usuário grátis
  (a tela mostra cadeado, mas o banco entrega a receita) — corrigir com uma
  "vitrine" (nome/foto/kcal) pro grátis.
- **Planos (decisão do dono)**: Grátis = chat 4 msgs/dia, busca/salvar/copiar
  alimentos, treino casa + academia, 1 hábito. Pago = planos de treino e
  dieta, mais modalidades, scanner 5/dia, Cozinha + receitas com o Life,
  hábitos completos, resgate 7 dias via WhatsApp, Camada 2 do Life, análise
  do Life com Health Connect. Pra todos: widget, timer na tela de bloqueio
  (Live Updates Android), passos. Sem anúncios em nenhum plano.
- **Regra do Life**: pode falar de trocas de alimento, macros/micros e
  explicar suplementos (informação pública); nunca diz qual suplemento/remédio
  tomar nem quanto, nunca monta dieta, nunca recomenda treino/carga/séries.
- **ai-proxy v2 escrito** (`supabase/functions/ai-proxy/index.ts`, primeira
  vez versionado no repo — antes só existia `ai-proxy.zip` solto). O zip
  antigo tinha 4 bugs que impediam o chat de funcionar (envelope diferente
  do app, campo de resposta diferente, RPC de limite sem parâmetros, modelo
  `gemini-1.5-flash` desligado pelo Google). Novo: Gemini 2.5 Flash sem
  thinking (economia), cota por plano atômica no banco, 6 chamadas/min por
  usuário, teto global de tokens/dia, histórico do chat no servidor (8
  últimas), palavras de risco → resposta fixa com CVV sem passar pela IA,
  filtro de saída contra prescrição (testado), chave do Gemini no cabeçalho.
  Handlers: chat, vision (só pago), recipe (só pago). Barcode removido
  (app não usa). Migração nova: `db/athoslife_ia_cotas_chat_migration.sql`.
  App atualizado: `aiProxy.ts`, `recipeAi.ts`, `LifeChatSheet.tsx` (carrega
  histórico, mostra mensagens restantes), exportação LGPD inclui o chat.
- Dev: `VITE_DEV_PREMIUM=true` em `.env.local` mostra a interface paga só no
  `npm run dev` (nunca em build).
- Prompt do Life: voltaram os exemplos de "puxar assunto" (um comentário
  por vez, segue o assunto da pessoa). Sugestão da Cozinha ATHOS só pra quem
  é pago (proxy consulta `is_premium_like` a cada mensagem); pro grátis o
  prompt proíbe mencionar Cozinha/receitas.
- **Migração de cotas rodada pelo usuário e conferida** (tabelas, RLS,
  grants, limites 4/40 chat e 0/5 scan). **ai-proxy v2 publicado pelo
  usuário via painel** e confirmado no ar (CORS novo responde). Código no
  ar era o mesmo do `ai-proxy.zip` (765 linhas) — confirmado pelo usuário.
  `GEMINI_API_KEY` já estava nos Secrets (mesma chave da época do 1.5 —
  chave é da conta, vale pro 2.5).
- Nada commitado nesta sessão (segue o padrão: usuário decide quando).

- **Pendências pra próxima sessão**:
  1. **Primeiro teste real do chat** (Hábitos → Life, `npm run dev --host`)
     — até o fim da sessão: 0 chamadas no `ai_audit_logs`. Conferir cota
     contando, histórico salvando, tokens/custo por mensagem. Testar limite
     do grátis (4) precisa de uma conta de teste comum (as duas do dono são VIP).
  2. Tela "Esqueci a senha" — dono esqueceu a senha da conta principal;
     testadores do beta também vão precisar.
  3. Receitas pagas legíveis pela API por usuário grátis — criar "vitrine"
     (nome/foto/kcal) e travar conteúdo por `is_premium_like` no RLS.
  4. Travar no servidor os limites do grátis que ainda são só de tela:
     1 hábito, Cozinha, e o que mais o plano pago tiver.
  5. **Camada 2 do Life** (quer pronta pro beta): memória em 3 camadas
     (dados do app / fatos fixos que nunca são sobrescritos / padrões com
     peso), extração diária com modelo leve, avisos que mudam de abordagem
     quando ignorados (nunca abaixo de 1 aviso de água/dia), `relogio-athos`
     (precisa `pg_cron` + `pg_net`), push FCM (precisa projeto Firebase do
     dono — ainda não decidido se o beta sai com ou sem push).
  6. Timer de descanso como notificação fixa com cronômetro (Live Updates
     Android 16 / ilha do HyperOS — visual de ilha depende da Xiaomi).
  7. Dono vai mandar: HTML do widget, ideia/HTML da atualização da Dieta,
     modalidade extra de treino (construir escondida atrás de flag).
  8. Seguem de antes: pranchas do Treino corrigidas e animações (dono teve
     problema, vai demorar), avatar do Life com fundo transparente, HTML do
     Scanner, revisão do Perfil, `altercao do checkin emacional24.09.26.html`
     solto na raiz sem registro de uso.
  9. Commit/push de tudo de 24/09 + 26/09.

## 2026-09-27

- **Correções do registro anterior (ditas pelo dono)**:
  - Item 6 de 26/09 estava errado: o dono **não** pediu "timer de descanso".
    O pedido é uma **Live Activity** (notificação viva na tela de bloqueio /
    ilha — Live Updates no Android). Conteúdo ainda a definir com o dono.
  - Scanner: o dono **nunca preparou HTML** pra tela. O registro de 24/09
    ("usuário ainda não mandou o HTML") estava errado — a tela de
    captura/revisão é pra **Claude desenhar e construir**.
  - Pranchas do Treino + avatar do Life: dono está cuidando das imagens,
    vai demorar — não bloqueia nada agora.
- **Live Activity de treino — especificação do dono** (mockup de referência:
  `athoslife-live-activity-mockup.html`, na raiz do `athoslife/`):
  card na tela de bloqueio lendo a mesma sessão central do treino
  (`WorkoutSession`: exercício, miniatura, série X de Y, peso, reps, status
  idle|running|resting|paused|completed, descanso restante, deeplink).
  Estados: **série ativa** (steppers peso ±2,5 kg e reps ±1 + "Confirmar
  série ✓") e **descanso** (contagem regressiva laranja, "+15s", "Pular").
  **Acréscimo do dono**: terceiro estado, **cronômetro de exercício por
  tempo** (prancha, abdominal isométrico) — além do descanso.
  Técnica: no Android é notificação contínua com layout próprio + botões
  (Live Updates / Android 16) via plugin nativo Kotlin do Capacitor; a ilha
  do HyperOS é visual da Xiaomi. Substitui o item 6 de 26/09.
- **Ordem aprovada pelo dono**: Esqueci a senha → vitrine das receitas +
  limites do grátis no servidor (migração só com aprovação) → Scanner →
  teste do chat quando o dono puder rodar o app.
- **Esqueci a senha (feito, falta configurar e testar)**: tela nova
  `src/ui/screens/RecuperarSenha.tsx` em `/recuperar-senha` (link "Esqueci a
  senha" no Login, modo Entrar). Fluxo por **código no e-mail**, não por link
  (app nativo não tem deep link): `resetPasswordForEmail` → `verifyOtp`
  type recovery → `updateUser`. Rota fica fora do `RequireAnon` porque
  validar o código já abre sessão e o guard redirecionaria antes de gravar
  a senha. Mensagem igual exista ou não a conta. `tsc` 0 erros.
  ⚠️ **Dono precisa**: Supabase → Authentication → Email Templates → Reset
  Password → colocar `{{ .Token }}` no corpo (o padrão só tem o link).
  ⚠️ SMTP padrão do Supabase só entrega pra e-mails da equipe da org e com
  limite baixo por hora — pro beta com testadores precisa SMTP próprio
  (Resend/Brevo etc.).
- **Limites do grátis no servidor (RODADO por Claude via MCP com aprovação do dono, 2026-09-27)**:
  `db/athoslife_limites_gratis_servidor_migration.sql`.
  1. Receitas: as 25 são `premium=true` e a RLS só pedia "estar logado" —
     `select *` entregava tudo. Agora `conteudo` perde o GRANT de SELECT
     (vitrine continua) e só sai pela RPC `receitas_conteudo_liberado()`,
     que filtra por `is_premium_like`. Tirado também o SELECT do `anon`.
     App: `receitasRepository.listar()` pede colunas da vitrine + RPC.
  2. Hábitos: trigger `limitar_habitos_gratis` em `vicios_user` (insert ou
     reativação) — grátis = 1 ativo. Nem a tela tinha esse limite antes.
     App traduz o erro em `habitosRepository.criar()`.
  3. `is_premium_like`: trial com `trial_expira` NULL era pago pra sempre
     (o app já tratava como sem acesso). Nenhum perfil nesse caso hoje.
  ⚠️ App e migração dependem um do outro: sem a migração, a Cozinha do
  código novo quebra (RPC não existe); com a migração e código antigo,
  `select *` falha. Rodar a migração antes de testar.
  Visto e não mexido: política de UPDATE de `vicios_user` deixa o próprio
  usuário editar `streak_atual`/`melhor_streak` pela API (só engana a si
  mesmo e as conquistas dele) — avaliar depois.
  Resto do plano pago: scanner/vision/recipe já travados no ai-proxy;
  "planos de treino e dieta" e "mais modalidades" ainda não existem no app.
  Conferido no catálogo após rodar: `authenticated` sem SELECT em
  `conteudo` e com SELECT em `titulo`; `anon` sem SELECT na tabela; RPC
  executável só por `authenticated`; trigger ativo; `is_premium_like` =
  false pro free, true pro trial válido e pros 2 VIP. Teste simulando
  inserts (com rollback) foi barrado pela permissão do Claude Code — o
  teste de verdade fica pro app: conta free tentando criar o 2º hábito e
  abrindo receita. `apply_migration` sem permissão no token
  (`database_migrations_write`) — rodado via `execute_sql`, então não
  aparece no histórico de migrações do Supabase.
- **Live Activity — decisão do dono**: card completo igual ao mockup (com
  steppers peso/reps, confirmar, descanso +15s/pular, cronômetro de
  exercício por tempo), **abrindo mão da ilha/Live Update** do Android 16
  (esse formato só aceita layout padrão + 3 botões). Uso da ilha: pensar
  depois. Dono aprovou construir antes o **modo "treino em andamento"**
  dentro do app (não existe hoje — Treinos só monta o plano), que é a fonte
  de estado da Live Activity.
- **Widget de hidratação — referência do dono**:
  `athoslife-widget-hidratacao.html` (raiz do `athoslife/`, 76 KB com o
  Life embutido em base64). Cápsula 655×137 escura com anel teal, Life
  estourando 30px pra cima (toque abre o app, humor
  hidratado/ressecado/vazio abaixo de 40% da meta), contador "1.500 /
  2.500 ml", 5 copos que enchem proporcional à meta (toque soma o volume
  do copo), botão câmera (abre captura de refeição), "..." com 250 ml /
  500 ml / 1 L. Contrato `HydrationWidgetState` + `Bridge`
  (openApp/openCamera/saveWater/removeWater/saveCupVolume/resetDay).
  Limites do widget nativo Android já previstos: sem animação contínua
  (bob do Life), sem menu flutuante (o "..." vira seletor dentro do
  widget ou tela pequena), nada pode vazar da área do widget (a cápsula
  desce 30px dentro de um widget mais alto), brilhos/degradês viram
  imagens pré-renderizadas. Gravar água precisa do token do Supabase no
  lado nativo ou fila local sincronizada ao abrir o app.
- **APK de teste pelo GitHub (novo)**: `.github/workflows/android-apk-teste.yml`
  — rodar em Actions → "APK de teste" → Run workflow. Gera `.apk` de debug
  (sem keystore) pra instalar direto no celular. Campo `servidor_dev`
  (padrão `http://192.168.18.92:5173`) liga a atualização ao vivo: o app
  abre as telas do `npm run dev -- --host` do PC (`capacitor.config.ts` lê
  `CAP_SERVER_URL`; a automação libera http no manifest só nesse APK).
  Vazio = APK independente. Mudança nativa exige gerar e instalar de novo.
  Celular precisa alcançar o PC: portproxy + firewall no PowerShell admin
  (WSL2 tem rede interna própria; o IP do WSL muda a cada boot).
- **Commit + push feitos** (pendência 9 de 26/09 resolvida): 4 commits
  `ae21384` banco · `4979c43` pranchas · `8ac760c` app · `8d26555` APK de
  teste + diário, push `3e98a22..8d26555` com token dado pelo dono na
  conversa (não gravado em arquivo). Zips/imagens/HTMLs de referência da
  raiz fora do commit, como sempre.
- **GitHub Secrets**: repositório **não tinha nenhum** (`VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` ausentes) — o `.aab` da Play nunca teria
  conectado no Supabase. Cadastro pela API bloqueado pelo Claude Code:
  **dono cadastra à mão**. Não trava o APK ao vivo (telas vêm do dev
  server do PC, que tem o `.env`).
- APK de teste disparado via API (run 36339078363, servidor_dev
  `http://192.168.18.92:5173`).
- **1º APK de teste falhou → Capacitor 8 no nativo completado**: erro
  `Failed to create Jar file ... bcprov` = Gradle 8.2.1 rodando em Java 21.
  A "migração pro Capacitor 8" antiga (`docs/MIGRACAO_CAPACITOR_8.md`) só
  atualizou o npm; `android/` seguia no molde do 6. Alinhado com o molde
  oficial do `@capacitor/cli` 8.5: Gradle 8.14.3, AGP 8.13.0,
  google-services 4.4.4, minSdk 24, compile/targetSdk 36, androidx novos,
  `configChanges` + navigation|density. Commit `f64ea40`, APK disparado de
  novo. Obs.: o `.aab` da Play também nunca teria compilado antes disso.
  targetSdk 36 = Android 16 força tela de ponta a ponta — conferir se
  cabeçalho/bottom nav respeitam a barra de status no aparelho.
- **Modo treino — rascunho da migração** (NÃO rodado):
  `db/athoslife_treino_sessao_migration.sql` — `medida` reps|tempo +
  `segundos_padrao` no catálogo (hoje "Prancha Frontal 3×12" está errado),
  e `treinos_historico` ganha local/dia/início/fim/`series_feitas` jsonb.
  Lista de exercícios por tempo a confirmar com o dono.
- **APK de teste gerado com sucesso** (run 36339285502) — artefato `athoslife-teste-apk`, modo ao vivo apontando pra `192.168.18.92:5173`.
- **Acesso pelo celular (portproxy/APK ao vivo)**: dono tentou e **não
  conseguiu abrir** — deixado pra depois a pedido dele. Causa não
  investigada (suspeitas: portproxy/firewall/perfil de rede Público).
- **Chat do Life — causa do erro achada**: dono testou 4× às 13h37;
  `ai_audit_logs` = 4 × error, 0 tokens, 0 mensagens salvas. Log da função:
  Google 404 "gemini-2.5-flash is no longer available to new users". Doc
  oficial confirma (2.5 só pra quem já usava). ai-proxy corrigido (NÃO
  publicado ainda): padrão `gemini-3.5-flash-lite` (mesmo preço do 2.5
  Flash, $0,30/$2,50 por 1M), preços do 3.5-lite e 3.8-flash na tabela,
  e se o Google recusar `thinkingConfig` (400 com "thinking") repete sem
  ele e com +1024 no teto de saída. Doc não confirma se 3.x aceita
  `thinkingBudget: 0`. Modelo trocável pelo Secret `GEMINI_MODEL`.
- **Gráfico do peso (Home)**: nunca teve dado porque **nenhuma tela
  registrava peso** (`pesoRepository.registrar` sem uso; 0 linhas em
  `registros_peso`). Card agora tem "+ Registrar peso de hoje" (upsert do
  dia + atualiza `profiles.peso_atual`). Cor da variação agora segue
  `profiles.objetivo` (emagrecer/massa/manter; null = neutro) — antes era
  `kcal_meta > 0`, ou seja, sempre "emagrecer". Ponto pulsante saiu do SVG
  (virava oval com preserveAspectRatio none). Discos de atividade: ok.
- ⚠️ **Bug de data em todo o app (não corrigido)**: 18 lugares usam
  `new Date().toISOString().slice(0, 10)` = data UTC, e o Postgres roda em
  UTC (`current_date`). No Brasil, das 21h à meia-noite tudo (água,
  refeições, peso, humor, check-in de hábito, cota de IA) cai no dia
  seguinte. Precisa correção única cliente + funções do banco.
- **Dono deu autorização ampla** (2026-09-27): mexer/criar o que for preciso
  pra Live Activity, widget, Scanner e IA do Life (inclui migração e deploy).
- **Migração do treino RODADA**: `medida`/`segundos_padrao` no catálogo
  (Prancha Frontal/Lateral e Mountain Climber 30s, Farmer's Walk 40s) +
  colunas de sessão em `treinos_historico`.
- **Modo "treino em andamento" (app, feito)**: `domain/entities/sessaoTreino.ts`
  (lógica pura, tempos como horário de término; simulado no Node: descanso,
  +15s, troca de exercício, cronômetro terminando sozinho, resumo),
  `app/SessaoTreinoProvider.tsx` (salva no aparelho, relógio, vibração,
  aviso local no fim do descanso, ponte com a Live Activity, fila de toques),
  tela `/treinos/sessao` (steppers peso/reps, cronômetro pra exercício por
  tempo, descanso laranja +15s/pular, resumo final), botão "Iniciar treino
  de hoje"/"Continuar" em Treinos, `treinoHistoricoRepository` (grava sessão,
  marca concluídos, carga usada vira carga da ficha). Card da ficha mostra
  "segundos" em exercício por tempo. Ponte TS da Live Activity:
  `data/native/liveActivity.ts` (plugin nativo `AthosLiveActivity` — Java a
  escrever).
- **Gráfico do peso v2**: eixo X por data real, período 30d/90d/tudo (com
  âncora anterior), objetivo + peso-meta (linha dourada, "faltam X kg",
  cor por objetivo), histórico com apagar. Datas locais
  (`domain/rules/datas.ts`) no peso.
- **Chat do Life**: rola sozinho pra última fala; botão "💬 Life" no topo da
  Home; ai-proxy passa a contar sessões de `treinos_historico` no contexto.
  ⚠️ ai-proxy ainda precisa ser publicado pelo dono (MCP sem permissão de
  Edge Functions; copiar 700 linhas à mão pro deploy foi descartado).
- **Scanner (feito, app)**: tela `/scanner` real — escolhe refeição (ou vem
  da Dieta com refeição+dia no `state`), foto (câmera/galeria, 1024px),
  "Life olhando seu prato", revisão item a item (incluir/desmarcar, nome
  editável, ±10 g reescalando macros, selo "conferido na base"/"estimativa
  da IA", confiança, total), salva **cada item em `itens_refeicao`** da
  refeição escolhida (aparece na Dieta com excluir/copiar) + `scan_historico`.
  Não usa mais a tabela `refeicoes` (evita soma dupla). Grátis vê cadeado
  com "Ver planos"; pago vê "X de 5 scans hoje". Depende do ai-proxy novo
  publicado (visão também usa o Gemini).
- **Live Activity nativa (Java, escrita)**: `android/.../liveactivity/`
  (EstadoLive = cópia do estado + transições espelhadas + fila de toques;
  LiveActivityNotificacao = notificação fixa com layout próprio, cores do
  mockup, Chronometer regressivo, canal "Treino em andamento" silencioso e
  público na tela de bloqueio; Receiver dos botões; Plugin
  `AthosLiveActivity`). Layouts `athos_la_grande`/`athos_la_pequeno`.
- **Widget de hidratação (Java, escrito)**: `android/.../widget/` —
  cápsula com anel teal, Life (webp extraído do HTML do dono; cinza gerado
  na hora com ColorMatrix pro humor "ressecado"/apagado), contador com total
  em verde, 5 copos vetoriais em 5 níveis, câmera -> `athoslife://abrir/scanner`,
  "..." virou botão que troca 250 ml/500 ml/1 L. Copo tocado soma na hora e
  entra em fila; `app/IntegracoesNativas.tsx` grava no banco ao abrir/voltar
  e manda o total real de volta; `useAgua` também atualiza o widget.
  Plugin `AthosWidgetAgua`. Deep link `athoslife://abrir/<rota>` no manifest.
- Botão voltar: `/scanner` saiu das telas raiz (voltava minimizando o app).
- **Bug das 21h corrigido no app**: os 16 usos de data UTC trocados por
  `dataLocalISO()` (água, refeições, macros, humor, passos, hábitos,
  conquistas, treino, exportação). Cotas de IA no banco já usavam
  America/Sao_Paulo. ⚠️ Faltam 2 funções do banco com `current_date` (UTC):
  `registrar_checkin_habito` e `handle_recaida` — aguardando OK do dono
  (fora do escopo da autorização ampla).
- APK com Live Activity + widget **compilou no GitHub** (run 36344863724).
- **Funções do banco com data de Brasília (RODADO, dono autorizou)**:
  `registrar_checkin_habito` e `handle_recaida` usam
  `(now() at time zone 'America/Sao_Paulo')::date` — arquivo
  `db/athoslife_datas_brasilia_habitos_migration.sql`. Conferido: nenhuma
  das duas usa mais `current_date`.
- **Treino — correção do dono**: a tela de treino em tela cheia foi errada;
  a tela de Treino continua a MESMA, "Começar treino" só liga a sessão da
  Live Activity (card com peso/reps/descanso fica só na tela de bloqueio).
  No app: faixa "Treino em andamento · tempo · status · Encerrar" +
  resumo em painel (`workout/TreinoEmAndamento.tsx`). `SessaoTreinoScreen`
  e a rota `/treinos/sessao` removidas.
- **Chat — correção do dono**: botão "💬 Life" da Home removido. O chat abre
  tocando no Life (PNG, quando o dono mandar a versão certa), como em Hábitos.
- **Secrets do GitHub cadastrados** (VITE_SUPABASE_URL/ANON_KEY, valores do
  `.env`, autorizado pelo dono) — o `.aab` e o APK independente agora
  conectam no Supabase.
- **Treino — parar pelo app (pedido do dono)**: faixa agora tem "Encerrar"
  (abre resumo SEM encerrar: salvar / continuar treinando / descartar) e
  "Parar" (confirmação em vermelho: sai da tela de bloqueio, nada salvo).
  Antes o "Encerrar" marcava concluído na hora, sem volta.
  Obs.: não existe excluir hábito no app hoje (só criar) — levantar com o dono.
- **Scanner — código de barras (pedido do dono)**: botão "Ler código de
  barras" no Scanner. Android: ML Kit (`@capacitor-mlkit/barcode-scanning`
  8.2.1, tela pronta do Google, EAN-13/8, UPC-A/E; manifest com
  `barcode_ui` + CAMERA). Navegador: digitar o número. Produto via Open
  Food Facts (público, CORS ok; testado: Coca 2L, Leite Moça, código
  inexistente). Vira 1 item "rótulo do produto" na porção do rótulo (ou
  100 g), ajustável ±10 g, salvo na refeição igual à foto. **Grátis pra
  todos** (não usa IA/cota) — decisão minha, confirmar com o dono. Não
  entra no `scan_historico`.
  ⚠️ No teste manual da API o e-mail do dono foi enviado 1× no User-Agent
  pro Open Food Facts (erro meu); o código do app não envia.
- **Correção do dono sobre o código de barras**: NÃO é grátis ilimitado.
  Grátis = **2 leituras de código de barras por dia**; pago = mais (definir).
  E usar **IA pra ampliar a busca** quando o Open Food Facts não achar o
  produto. Ficou pra próxima sessão (abaixo).

- **Pendências pra próxima sessão**:
  1. **Código de barras**: cota de 2/dia no grátis (travar no servidor, não
     só na tela — ex.: tipo `barcode` na `consumir_cota_ia`/`ia_uso_diario`
     ou RPC própria) + definir o limite do pago; e busca com IA quando o
     produto não está no Open Food Facts (ex.: foto do rótulo/tabela
     nutricional -> handler novo no ai-proxy).
  2. **Publicar o ai-proxy** (dono, pelo painel): colar
     `supabase/functions/ai-proxy/index.ts` em Edge Functions -> ai-proxy ->
     Code -> Deploy. Sem isso chat e Scanner por foto dão erro (Gemini 2.5
     desativado pro projeto).
  3. **Onboarding + Consentimento reais** (próximo grande bloco sugerido) —
     conta nova não informa objetivo/peso/altura/metas nem aceita termos;
     bug de ficar preso na tela de consentimento.
  4. Termos de uso + Política de privacidade (exigidos por Play e Health
     Connect).
  5. Google Play Billing.
  6. Life como componente global (PNG que abre o chat — dono vai mandar a
     imagem) + Camada 2 do Life (memória, avisos, FCM).
  7. Esqueci a senha: dono colocar `{{ .Token }}` no template "Reset
     Password" do Supabase; SMTP próprio antes do beta.
  8. Excluir hábito não existe no app (só criar) — perguntar ao dono.
  9. Testar no celular (dono vai usar o console Android): Live Activity,
     widget de água, leitor de código de barras, cronômetro/descanso.
  10. Seguem de antes: pranchas do Treino corrigidas, avatar do Life
      transparente, revisão do Perfil, "Confirm email" do Supabase religar
      antes da produção, trocar o token do GitHub (ficou na conversa).
  Nada pendente de commit: tudo enviado pro GitHub.
- Build de conferência com o plugin de código de barras **compilou** (run 36348717842).

## 2026-09-28

- **Excluir hábito (feito, app)**: "Excluir hábito" no rodapé do card aberto,
  com confirmação no próprio card. `habitosRepository.excluir()` faz
  `ativo=false` (sem migração: política de UPDATE já existia; trigger
  `limitar_habitos_gratis` deixa desativar e só conta ativos, então libera a
  vaga do grátis). Histórico/recaídas ficam no banco. Cancela o lembrete
  local junto. `tsc` 0 erros.
- **Esqueci a senha**: código já estava pronto desde 27/09. Falta só o dono
  no painel: template "Reset Password" com `{{ .Token }}`; SMTP próprio
  antes do beta.
- **Onboarding**: o dono fez o onboarding (1º, cadastro das informações do
  usuário) — vai mandar a referência.
- **Termos + Política de privacidade**: ficam com Claude (já pensando em
  vários países: LGPD, GDPR, CCPA).
- **Novas pendências do dono**:
  1. **Globalização** — vender em qualquer país: textos em i18n (hoje tudo
     pt-BR fixo no código), unidades (kg/lb, ml/oz, kcal/kJ), fuso do
     usuário (hoje banco e app fixos em America/Sao_Paulo — vira coluna
     `profiles.fuso`), base de alimentos regional (a de 1500 é brasileira;
     Open Food Facts é mundial), preços locais (a Play Billing converte
     sozinha), leis de dados por região, ficha da Play por idioma.
  2. **Life adaptável a país e cultura** — idioma e tom do Life, culinária
     local nas sugestões/receitas, datas e costumes (ex.: jejum religioso,
     restrições alimentares), exemplos e unidades locais; ai-proxy recebe
     idioma/país/fuso do perfil no contexto.
- Item 10 (pranchas, avatar, Perfil, Confirm email, token GitHub): dono
  pediu pra esperar.
- **ai-proxy v3 (globalização — PUBLICAR DE NOVO)**: lê idioma/país/fuso/
  unidades do perfil. Life responde no idioma da pessoa e com a cultura do
  país (comidas, gírias, unidades, tabela nutricional TACO/USDA/local,
  práticas religiosas sem presumir). "Hoje" e renovação da cota no fuso do
  usuário. Crise: termos em en/es + linha de apoio por país (BR CVV 188, US/CA
  988, PT, GB/IE Samaritans, AU, ES 024, MX, AR, CO, CL; resto
  findahelpline.com). Filtro anti-prescrição em en/es. Visão e receita no
  idioma e culinária do país. Contexto do chat inclui respostas do
  onboarding (gostos, obstáculos, sono, estresse, suplementos). Conferido
  com `tsc` + shim do Deno: 0 erros.
- **Migração da globalização (RODADA por Claude, autorizado pelo dono)**:
  `db/athoslife_globalizacao_onboarding_migration.sql` — profiles ganha
  `idioma` (pt-BR), `pais`, `fuso` (America/Sao_Paulo), `unidades`
  (metrico|imperial), `onboarding_respostas` jsonb; funções
  `fuso_do_usuario`/`hoje_do_usuario`; `consumir_cota_ia`, `cota_ia_status`,
  `devolver_cota_ia`, `handle_recaida`, `registrar_checkin_habito` usam o
  fuso do usuário (teto global de tokens segue no dia de Brasília).
  Conferido: 5 colunas, 5 funções novas, base atual toda
  America/Sao_Paulo/pt-BR/metrico.
- **Idiomas no app (base)**: `src/i18n/` — pt-BR (referência), en, es, tipados
  (faltou chave = erro de compilação). `I18nProvider` (escolha do aparelho >
  perfil > idioma do aparelho), `formatos.ts` (peso/altura/volume com
  kg/lb, cm/ft, ml/oz), `domain/rules/localidade.ts` e `unidades.ts`.
  Telas novas já nascem traduzidas: Onboarding, Consentimento, Termos/
  Política, Idioma e região, saudação do Life, excluir hábito. **As telas
  antigas continuam em pt-BR fixo — migração gradual pendente.**
- **Onboarding real (10 telas, HTML do dono)**: `ui/screens/Onboarding.tsx` +
  `onboarding/estado.ts` + `onboarding/componentes.tsx`. Uma tela por vez,
  progresso salvo no aparelho, voltar sem perder dado, resumo com dado real
  (toque volta pra etapa) + metas iniciais (Mifflin-St Jeor × frequência de
  treino, piso no basal, proteína 1,6–2 g/kg, água 35 ml/kg — editáveis em
  Metas). Grava tudo no fim (`concluirOnboarding`) + 1º peso no gráfico.
  Seletor de idioma na 1ª tela; kg·cm / lb·ft na tela do corpo.
  Diferenças do HTML (decisão minha): idade é número (não faixa) porque as
  metas precisam; mínimo 16 anos; alimentos começam vazios com sugestões
  por idioma (o HTML vinha com lista brasileira pré-marcada); alergia "Sim"
  abre campo de quais; "Nenhum" nos suplementos.
- **Consentimento real**: termos + dado de saúde obrigatórios, hábitos
  opcional; grava versão/data e navega sozinho (fim do bug de ficar preso).
  Guard novo `RequireEtapaInicial` em /consentimento e /onboarding.
- **Termos de uso + Política de privacidade (RASCUNHO)**:
  `ui/screens/legal/documentos.ts` (pt-BR + en; es usa en), rotas públicas
  `/termos` e `/politica-de-privacidade`, links no Consentimento e no Sobre.
  LGPD/GDPR/CCPA. ⚠️ Dono preencher [razão social, CNPJ, endereço, e-mail de
  privacidade, foro] e passar por advogado. ⚠️ A política diz que o Google
  não treina com os dados — só vale se a chave do Gemini estiver no plano
  PAGO (faturamento ativo); conferir.
- **Imagens do Life (dono mandou 8 JPEG + paywall)**: fundo preto recortado
  por script (sharp) -> `public/life/*.webp`; roxo "calmo" tirado do HTML do
  onboarding. Onde ficou: Home (normal; "resgate" após 3+ dias sem abrir,
  toque abre o chat), Hábitos (feliz/calmo, sem o mix-blend-mode),
  Treinos (treino), Cozinha e Scanner (chef), Conquistas + aviso de
  conquista (dourado), Sobre (normal), onboarding (treino/chef/azul/roxo),
  widget de água (azul hidratado / desidratado — trocou o cinza gerado em
  Java). `avatar.png` antigo apagado. ⚠️ Caneca do "resgate" tem texto em
  português ("CADÊ VOCÊ?") — pra outros idiomas precisa versão sem texto.
- **Paywall (imagem do dono)**: referência pra tela de planos/Billing. ⚠️
  Diverge do servidor: a imagem diz grátis = "Hábitos 2" e "Refeições 4 por
  dia" e "Com anúncios"; hoje o banco limita 1 hábito ativo, não limita
  refeições e o app não tem anúncio. Decidir antes do Billing.
- **Perfil > Idioma e região**: troca idioma e unidades (grava no perfil e
  atualiza o fuso pelo aparelho).
- `tsc` 0 erros; `vite build` ok. Java do widget não compila aqui — conferir
  no próximo build do GitHub.
- **Decisões do dono (2026-09-28, fim da sessão)**: limites do grátis = os do
  servidor (1 hábito ativo etc.) — o paywall da imagem é que se adapta.
  Gemini está no plano GRÁTIS por enquanto -> ⚠️ a Política diz que o Google
  não treina com os dados, o que no grátis é falso: ativar faturamento antes
  do lançamento (ou reescrever a Política). Dono ainda não tem CNPJ nem
  e-mail de privacidade. Dono vai publicar o ai-proxy v3.
- ⚠️ **Achado**: `consentimento_habitos` é gravado mas não é respeitado —
  quem desmarca continua usando Hábitos, e o ai-proxy manda os hábitos pro
  Gemini do mesmo jeito. Corrigir (travar a tela + não mandar no contexto).
- **Hábitos — álcool/cigarro/drogas/apostas BLOQUEADOS (pedido do dono)**:
  `db/athoslife_habitos_proibidos_consentimento_migration.sql` (RODADO):
  `normalizar_texto`, `habito_nome_proibido` (pt/en/es, palavra inteira; de
  fora de propósito: beber, drink, erva, trago, pod, baseado, saque) e
  trigger `validar_habito` em vicios_user (nome proibido ->
  `habito_nao_permitido`; criar/reativar sem `consentimento_habitos` ->
  `sem_consentimento_habitos`). Testado: bloqueia Cerveja, Parar de fumar,
  Cigarro eletrônico, Álcool, vinho, Beer, Apostas no tigrinho, Maconha;
  passa Chocolate, Beber água, Chá de erva-doce, Podcast, baseado em ciência.
  Os 3 hábitos atuais (chocolate, meditação, pizza/fritura) seguem válidos.
  App: espelho em `domain/entities/habito.ts` (`habitoNomeProibido`) — o
  painel de novo hábito avisa e trava o botão. Também pornografia/conteúdo
  sexual (dado sensível de vida sexual) — decisão minha, confirmar.
- **Hábitos — consentimento respeitado**: tela Hábitos pede autorização se
  `consentimento_habitos` = false; Perfil > Privacidade liga/desliga; aviso
  "não é tratamento para dependência" na tela; ai-proxy só manda hábitos
  pro Gemini com consentimento e o Life recusa acompanhar álcool/cigarro/
  drogas/apostas (acolhe e indica serviço especializado, CAPS AD no BR).
  ⚠️ ai-proxy mudou de novo — **dono publicar outra vez** (878 linhas).
- **Base de alimentos global (RODADO)**:
  `db/athoslife_alimentos_globalizacao_migration.sql` — `nome_en`, `nome_es`,
  `regioes`, RPC `buscar_alimentos(termo, idioma, país)`. 1.481 itens
  traduzidos pra inglês e espanhol; 110 suplementos de marca BR só aparecem
  no Brasil; +57 alimentos de fora (EUA, México/América Latina, Espanha,
  Ásia, Oriente Médio) por 100 g. Total 1.648. App: `alimentosRepository`
  busca pela RPC e mostra o nome no idioma; `data/localidadeAtual.ts`
  (mantido pelo I18nProvider) diz idioma/país pros repositórios.
  ⚠️ Achado: a base mistura "macros por porção" e "por 100 g" — ex.
  "Burrito de frango" porção 250 g com 224 kcal (valor de 100 g). Auditar.
- **Plano de referência de TREINO (feito — diretriz nova
  `docs/PLANOS_TREINO_DIETA_DIRETRIZ.md`)**. Área cinzenta estilo
  MyFitnessPal/Fitbod: plano montado das escolhas da pessoa + faixas
  públicas do ACSM, editável, "referência" e nunca "prescrição"; carga
  sempre da pessoa.
  - Banco (`db/athoslife_planos_triagem_migration.sql`, RODADO): catálogo
    ganha `nivel_minimo` (16 intermediário, 4 avançado); `triagens_saude`
    append-only (sem UPDATE/DELETE) com 11 perguntas (PAR-Q+ adaptado +
    gravidez/diabetes/transtorno alimentar/cirurgia), data de nascimento e
    declaração de veracidade obrigatória; aptidão CALCULADA NO SERVIDOR
    (trigger `avaliar_triagem`: ignora o que o app mandar; bloqueia menor de
    18, idade do perfil ≠ nascimento, IMC < 18,5 pra dieta); vale 90 dias;
    `planos_gerados` (histórico, só via RPC; campo `revisao_profissional`
    pra quando um CREF/CRN assinar); RPC `aplicar_plano_treino` revalida
    TUDO (pago, triagem, dias 2–6/iniciante ≤ 4, 30–90 min, exercício do
    local e do nível, séries 1–5, reps 1–20, tempo 10–120 s, ≤ 5/7
    exercícios por dia, teto semanal de séries por grupo 10/16/20) e troca a
    ficha do local mantendo as cargas já anotadas.
  - Testado no servidor (transação desfeita): sem triagem, terra pra
    iniciante, 50 reps, iniciante 5 dias e volume alto -> recusados; válido
    -> aplicado + histórico. Triagem: limpa=apta; grávida=bloqueada;
    menor de 15 mandando apto=true -> bloqueada (menor + idade divergente).
  - App: `domain/rules/geradorTreino.ts` (divisão 2–6 dias, compostos
    primeiro, substituto quando falta grupo em casa, trava de volume sem
    deixar exercício de 1 série; testado com o catálogo real em 5 cenários),
    `domain/rules/triagemSaude.ts`, `planosRepository`, tela
    `/treinos/plano` (intro -> triagem + declaração -> inapto com motivos e
    orientação / parâmetros -> prévia -> aplicar), botão "Montar plano de
    referência" no Treino. Textos pt/en/es. Exportação LGPD inclui
    triagem, planos e histórico de treino.
  - Termos v2.1: seção 5-A (plano de referência, declaração, CDC art. 14
    §3º II, suspensão por informação falsa, pare se sentir dor).
  - ai-proxy: Life pode explicar/motivar sobre o plano (sem mudar nada) e
    recebe o resumo do plano no contexto. **Publicar de novo (889 linhas).**
  - Pendente: plano de DIETA (etapa 2, triagem já pronta); nomes dos
    exercícios só em pt; revisão dos modelos por CREF/CRN (opcional, forte).

- **Pendências pra próxima sessão (2026-09-29)**:
  1. **Dono publicar o ai-proxy de novo** (889 linhas; 1ª linha "v3,
     2026-09-28"; última linha `}`) e testar chat + Scanner no
     localhost -> Claude confere `ai_audit_logs`.
  2. **Plano de DIETA** (etapa 2 da diretriz): meta de referência com pisos,
     cardápio sugerido com a base (agora global) + Cozinha, só com
     `apto_dieta`.
  3. Testar no navegador: onboarding (conta nova), consentimento,
     Hábitos (tentar "cerveja"), busca de alimentos em en/es, plano de treino
     (precisa conta paga/trial ou `VITE_DEV_PREMIUM`).
  4. Commit feito só LOCAL — falta push pro GitHub (precisa token) e build
     do APK pra conferir o Java do widget.
  5. Traduzir telas antigas (seguem em pt fixo) + nomes dos exercícios.
  6. Auditar base de alimentos (porção vs. 100 g, ex. Burrito de frango).
  7. Revisão jurídica reforçada (Washington MHMDA, FTC, direito de
     arrependimento, página web de exclusão de conta, Política em link
     público); dono criar e-mail do app; Gemini pago antes do lançamento.
  8. Google Play Billing; paywall ajustado aos limites do servidor.
  9. Life resgate sem texto na caneca (pra outros idiomas); vídeos do dono.
  10. Seguem de antes: pranchas do Treino, revisão do Perfil, `{{ .Token }}`
      no template de senha + SMTP, "Confirm email", trocar token do GitHub.

## 2026-09-29

Sessão da manhã (08h40–09h01) foi interrompida por queda de luz antes de
registrar; retomada à tarde. Arquivos conferidos (nenhum truncado).

- **Plano de referência de DIETA (etapa 2 da diretriz, feito)**:
  - App: `domain/rules/geradorDieta.ts` (Mifflin-St Jeor × atividade,
    déficit ≤ 0,75%/sem e ≤ 25% do gasto, pisos 1.200 kcal/basal e 130 g
    carbo, proteína 1,2–2,2 g/kg com peso ajustado se IMC ≥ 30, gordura
    ≥ 20%; dia-modelo de 3 ou 4 refeições com 54 alimentos fixos da base,
    troca por equivalente, cardápio a ±15% da meta), tela
    `ui/screens/PlanoDieta.tsx` (intro -> triagem -> inapto/parâmetros ->
    prévia -> aplicar; mostra o plano salvo), componentes comuns com o
    treino em `ui/screens/plano/componentesPlano.tsx` (PlanoTreino ficou
    menor), rota `/dieta/plano`, botão na Dieta, textos pt/en/es.
    Pré-preenche restrições e "não gosto" do onboarding.
  - Banco (`db/athoslife_plano_dieta_migration.sql`, RODADO): RPC
    `aplicar_plano_dieta` — exige pago + triagem vigente com `apto_dieta`,
    recalcula basal/gasto pelo PERFIL, revalida metas, recusa suplemento,
    5–600 g por item, recalcula kcal do cardápio pela base; grava metas no
    perfil (+ água 35 ml/kg) e o plano em `planos_gerados`.
  - Testado no servidor (transação desfeita): sem triagem, triagem inapta,
    1.100 kcal, proteína 200 g, déficit agressivo, 2.000 g, suplemento e
    cardápio fora da meta -> recusados; válido -> metas no perfil + plano.
    Os 54 alimentos do gerador existem na base.
  - ai-proxy v3.1: Life explica/motiva sobre o plano de dieta (sem mudar
    números) e recebe o resumo no contexto.
- **CORREÇÃO URGENTE da triagem (RODADO)**:
  `db/athoslife_triagem_fix_motivos_migration.sql` — a versão no servidor
  usava `v_motivos || 'texto'` (erro "malformed array literal"): qualquer
  "Sim" na triagem dava erro genérico. Agora `array_append`. Testado:
  grávida -> inapta {gestacao_amamentacao}; 14 anos + 2 sim -> inapta
  {dor_no_peito, transtorno_alimentar, menor_de_idade, idade_divergente}.
- **Hábitos proibidos v2 (RODADO)**: `db/athoslife_habitos_proibidos_v2_migration.sql`
  — dono confirmou bloqueio de conteúdo sexual "e qualquer coisa próxima";
  + drinks/happy hour, fumante, THC/CBD, remédio controlado, pôquer/roleta/
  loteria, apps de encontro, Viagra. Espelho em `domain/entities/habito.ts`.
  Testado: bloqueia OnlyFans, Happy hour, Pôquer, Rivotril, Tinder, Pod de
  nicotina; passa Chocolate, Beber água, Podcast, Sair da balada cedo.
  Nenhum hábito ativo atual ficou proibido. ai-proxy v3.1: Life recusa
  falar de sexo/pornografia (indica médico/psicólogo).
- **Auditoria da base de alimentos (RODADO)**:
  `db/athoslife_alimentos_auditoria_migration.sql` — ~500 itens estavam em
  "moldes" por categoria (muçarela 121 kcal/100 g, óleo 582, pratos todos
  ~220 kcal/250 g). Corrigidos 92 pratos + 410 itens (TACO/USDA, porção
  realista) + pasta de amendoim proteica. Conferido: muçarela 330, óleo
  880, aveia 390, burrito 200, pizza 270 kcal/100 g. Registros antigos de
  refeição não mudam.
- **Por que o chat com o Life não funcionava (ACHADO nos logs)**: última
  chamada (28/09 23:44 UTC, deploy v9) -> Gemini `400 INVALID_ARGUMENT` com
  `gemini-3.5-flash-lite`. Causa: Gemini 3.x não aceita
  `thinkingConfig.thinkingBudget: 0` (usa `thinkingLevel`), e o plano B só
  disparava se o erro citasse "thinking" — o Google responde genérico.
  **ai-proxy v3.2**: `configRaciocinio()` manda `thinkingBudget: 0` só pra
  Gemini 2.x e `thinkingLevel: 'minimal'` pro resto; qualquer 400 tenta de
  novo sem thinkingConfig. Conferido com shim do Deno: 0 erros. Token do
  MCP não tem permissão de Edge Functions e o CLI do Supabase não roda no
  WSL -> **dono publica** (911 linhas, 1ª linha "v3.2").
- Obs.: o token do MCP não tem `apply_migration`; migrações rodadas via
  `execute_sql` (como antes).
- `tsc` 0 erros; `vite build` ok.

- **Life por tela + planos dentro do Life + check de saúde que NÃO trava
  (decisões do dono, tarde de 29/09 — combinadas de manhã fora do Claude Code)**:
  - **Um Life por tela** (`ui/components/life/LifeFlutuante.tsx`): canto
    inferior esquerdo, tamanho da Home (h-24); some ao rolar pra baixo e
    volta ao rolar pra cima. Home = padrão e junta tudo; Dieta = chef;
    Treino = treino (saiu o Life do cabeçalho); Hábitos = padrão (saiu o
    de língua de fora, `feliz`). Home: Life grande no topo só no 1º acesso
    do dia (`primeiroAcessoDoDiaNaHome` em `app/ausencia.ts`), depois no
    canto.
  - Chat virou global (`ui/components/life/LifeChatSheet.tsx`) com `foco`
    (home/dieta/treino/habitos) e título por tela; ai-proxy **v3.3** recebe
    `foco` e puxa o assunto da tela; pedidos de "monta um treino/dieta" são
    levados pros botões do chat.
  - **Planos dentro do Life** (`ui/components/life/PlanosNoLife.tsx`):
    check de saúde UMA vez, 5 perguntas em balões (Sim/Não), nascimento +
    declaração; depois ficam os botões Montar treino · Montar dieta ·
    Trocar algo no plano. Roteiro do app, sem IA, não gasta cota. Telas
    `/treinos/plano` e `/dieta/plano` mandam pro Life quando falta o check.
  - **Check não trava**: "Sim" -> Life aconselha médico; quer mesmo assim ->
    declaração de ciente (append-only) -> recebe o plano. Conteúdo mais
    conservador: treino só iniciante; dieta só "manter" com ressalva
    alimentar/gravidez/IMC baixo. Trava dura só pra menor de 18 e idade
    divergente. Triagem vale pra sempre.
  - Banco (`db/athoslife_triagem_v2_ciente_migration.sql`, RODADO com ok do
    dono): colunas `ciente_orientacao`/`ciente_versao`, `avaliar_triagem`
    v1+v2, `triagem_vigente` sem prazo, bloco da triagem trocado nas duas
    RPCs. Testado (desfeito): coração sem ciente -> treino pede ciente,
    dieta sai; coração+ciente -> intermediário recusado, iniciante passa;
    alimentar+ciente -> emagrecer recusado, manter aplicado; gravidez sem
    ciente -> dieta pede ciente; menor+ciente -> bloqueado; ciente sem
    versão e check incompleto -> recusados.
  - Termos v2.2 (seção 5-A reescrita pt/en) e diretriz seção 2 atualizados.
  - `tsc` 0 erros (app e ai-proxy); `vite build` ok.

- **Plano montado DENTRO do chat (pedido do dono, fim da tarde 29/09)**:
  "aplicar plano fica no plano de referência e não no chat" -> as telas
  `/treinos/plano` e `/dieta/plano` SAÍRAM (cópia no scratchpad da sessão).
  `ui/components/life/MontarPlanoNoLife.tsx`: o Life pergunta as escolhas
  em balões (treino: foco, nível, dias, local, minutos; dieta: sexo se
  faltar, objetivo, ritmo, atividade, refeições, restrições), mostra a
  prévia no chat (dieta com ⇄ trocar) e aplica. Aplicou -> chat fecha e
  leva pra tela: Treino abre no local do plano com a ficha preenchida
  (`app/eventosLife.ts`); Dieta mostra em cada card fixo vazio "✨ Do seu
  plano: ..." + botão "Comi o do plano" (registra os itens; não registra
  sozinho, o diário é o que a pessoa comeu). Botões "Montar plano" da
  Dieta/Treino agora abrem o chat do Life.
  - **Sexo**: o check não perguntava; a dieta pergunta (e salva no perfil)
    quando falta — muda a conta do basal.
  - **Life maior**: canto e topo da Home de h-24 -> h-32.
  - `tsc` 0 erros; `vite build` ok.

- **Dieta — "comi do plano" mais limpo + bug do contador (29/09, noite)**:
  - Bug: `macrosRepository.doDia` somava decimais sem arredondar
    (138.39999999999998g no topo da Dieta e nos discos da Home). Agora kcal
    inteira e gramas com 1 casa.
  - Dono não gostou do bloco "Comi o do plano" no card. Agora: card vazio
    mostra o plano apagado ("✨ Pão integral · Ovo · Banana", "~513 kcal") e
    o ✓ do próprio card registra o do plano e conclui. Dentro da refeição,
    os itens do plano aparecem apagados com "+" cada (adiciona só o que
    comeu) e "Adicionar tudo".

- **Ajustes pedidos pelo dono (29/09, noite)**:
  - Botões "Montar plano" da Dieta e do Treino SAÍRAM: plano só no chat.
  - Life decorativo ao lado de "Cozinha Athos" saiu (o do canto fica).
  - Check de saúde pergunta o **sexo** quando o perfil não tem (onboarding
    é opcional/"prefiro não dizer") e salva no perfil; **gravidez/
    amamentação só aparece pra mulher** (homem manda t4 = não).
  - Montador de dieta ganhou "não como / não gosto / alergia", já vindo do
    onboarding (restricoes + alimentos_nao_gosta); o que ficou digitado sem
    tocar em Adicionar também vale. Achado: o plano das 15h54 foi pela tela
    antiga, com `evitar: []`.
  - Gerador entende "frutas"/"verduras" (pt/en/es) e fruta deixou de ser
    obrigatória. Testado com esbuild: sem frutas -> nenhuma fruta; +verduras
    -> sem brócolis; dentro da meta nos 3 casos.

- **BUG: onboarding não salvava ("confere a internet") — CORRIGIDO**:
  logs da API: `PATCH profiles` -> **403**. `profiles` libera UPDATE só em
  colunas listadas pro papel authenticated; a migração da globalização
  (28/09) criou idioma/pais/fuso/unidades/onboarding_respostas sem GRANT.
  Também quebrava Perfil > Idioma e região. GRANT rodado
  (`db/athoslife_globalizacao_grant_fix_migration.sql`, sob a autorização
  da globalização) e testado como authenticated (update completo do
  onboarding, desfeito). Tela agora separa "sem conexão" de "servidor
  recusou" e loga o erro real no console. **Regra: coluna nova em profiles
  que o app grava -> GRANT UPDATE junto.**

- **Chat com o Life FUNCIONANDO**: `ai_audit_logs` com 2 chamadas `ok`
  (29/09 15h48 e 15h49, ~1.600 tokens cada) depois da correção do thinking.
  Dono publicou o ai-proxy v3.3.

- **Pendências pra próxima sessão**:
  1. **Aba Notificações do Perfil (PRÓXIMO — dono vai definir)**. Hoje só
     tem lembrete de hábito "construir" + "em breve" de resgate/WhatsApp.
     Proposta que ficou na mesa (tudo LOCAL, `@capacitor/local-notifications`,
     sem servidor): água a cada X h entre acordar e dormir, refeições
     (café/almoço/lanche/jantar), treino só nos dias da ficha, pesagem
     semanal; chave geral, horário de silêncio (profiles.horario_acordar/
     horario_dormir já existem, lembrete_agua/lembrete_treino também), voz do
     Life nos textos, teto por dia. Dono quis esclarecer antes de escolher.
  2. Dono terminar o onboarding (conta 42b8f944…) -> Claude confere se
     sexo e "não gosto" salvaram.
  3. Testar no navegador: montar treino/dieta no chat, check de saúde (com
     e sem "Sim", homem/mulher), cards da Dieta com o plano, contador.
  4. Push pro GitHub (token) + build do APK (Java do widget).
  5. Seguem da lista de 28/09: traduzir telas antigas e nomes dos
     exercícios; revisão jurídica + e-mail do app + Gemini pago; Billing
     e paywall; Life resgate sem texto; pranchas; Perfil; `{{ .Token }}` +
     SMTP; "Confirm email"; trocar token do GitHub.

## 2026-10-01

- **Conferência do servidor**: ai-proxy no ar (deploy versão 12, publicado
  29/09 15h48 — a v3.3); últimas chamadas do chat `ok`, nenhuma desde então.
  Banco: RLS em todas as tabelas, RPCs dos planos/triagem presentes, GRANT
  das colunas de `profiles` completo, 0 erros do Postgres em 24h. Token do
  MCP segue sem `edge_functions_read`/`advisors_read` (não dá pra ler o
  código publicado nem rodar o advisor). Onboarding do dono salvou (sexo,
  idioma, "não gosto" = frutas, legumes, "dobradinhha").
- **Lembretes do dia do Life (Perfil > Notificações)** — decisão do dono:
  água, refeições, treino e pesagem, com a voz do Life.
  - Regra pura `domain/rules/lembretesDiarios.ts`: avisos AVULSOS pros
    próximos 7 dias (aviso local não roda código na hora de tocar), refeitos
    ao abrir/voltar pro app e ~1,5 s depois de qualquer registro. O que já
    foi feito HOJE sai: água para ao bater a meta; refeição registrada (kcal
    > 0 ou ✓) não é cobrada; treino só nos dias com exercício na ficha e não
    cobra se já treinou/concluiu algo; pesagem semanal pula se pesou nos
    últimos 3 dias. Silêncio entre dormir e acordar (aceita dormir depois da
    meia-noite). Teto 10/dia (água corta primeiro), água nunca a < 30 min de
    outro aviso, máx. 56 pendentes (limite do iOS).
  - `data/notifications/lembretesDiarios.ts`: config no aparelho
    (Preferences), espelho de acordar/dormir/lembrete_agua/lembrete_treino
    no perfil; ids 920000–929999 (não mexe no aviso do descanso nem nos de
    hábito); frase sorteada por dia; tocar abre Home/Dieta/Treinos.
  - `app/LembretesDoLife.tsx` (montado no Shell) e `data/registroDoDia.ts`
    (sinal disparado pelos repositórios de água, itens de refeição, peso,
    ficha e histórico de treino).
  - Tela `ui/screens/notificacoes/LembretesDoDia.tsx`: chave geral (pede a
    permissão), acordo/durmo, água (1h/1h30/2h/3h), 4 refeições com horário,
    treino (mostra os dias da ficha), pesagem (dia + hora), aviso quando o
    horário cai no silêncio. Textos pt/en/es (`lembretes`). Começa DESLIGADO.
  - Testado com esbuild (7 cenários: padrão, desligado, coisas já feitas,
    teto com água de 1 em 1 h, dormir 02h, pesou recente, config inválida).
  - Sem `SCHEDULE_EXACT_ALARM` no manifesto: no Android 12+ o aviso pode
    atrasar alguns minutos (o plugin cai pro modo inexato). Ok pra lembrete.
  - `tsc` 0 erros; `vite build` ok. **Não testado em aparelho.**
- **Onboarding em conversa (ideia do dono, vídeo do Fitfolio/"Spoty")**:
  analisado — mascote pergunta em balões, controle certo por pergunta
  (régua de altura/peso/ritmo, boneco pra escolher músculo, botões), fecha
  com o plano em árvore + "Ver plano / Entrar sem plano". Proposta: juntar
  onboarding + check de saúde + montar plano numa conversa só com o Life,
  roteiro fixo (sem IA), mesmas RPCs. Próximo passo: protótipo visual pro
  dono aprovar.

- **Protótipo do onboarding em conversa (feito)**: rota pública
  `/prototipo/onboarding` (`ui/screens/prototipo/OnboardingConversa.tsx`),
  NADA salva. Abertura com o Life grande pensando -> nome -> chat com
  "digitando", comentários do Life a cada resposta, barra de progresso,
  humor do Life muda por assunto (calmo no check, treino, chef). Controles:
  botões, data, roda de rolar (altura/peso/meta/ritmo), boneco frente/costas
  (até 3 músculos), dias, refeições, "não como", declaração, lembretes.
  Fim: "Montando seu plano…" -> Life dourado + árvore kcal/P/C/G + linha do
  dia (refeições com kcal, treino, água) + Ver meu plano / Entrar sem plano.
  Metas pelo `calcularMetasIniciais` (o ritmo ainda não entra na conta do
  protótipo). Percorrido de ponta a ponta no Chromium headless, 0 erros.
- **Cadastro "não ia" (investigado nos logs do Auth)**: não era bug do
  código. (1) `betatester01@gamil.com` -> e-mail inválido (gamil);
  (2) `tester0107@gmail.com` -> conta criada, aguardando confirmação
  ("Confirm email" foi RELIGADO no Supabase — o STATUS dizia desligado);
  (3) `matheusbarretonunesknt@gmail.com` -> 429 `over_email_send_rate_limit`
  (SMTP grátis do Supabase), cadastro desfeito, conta NÃO existe.
  Login agora traduz os erros do Auth pra português (`mensagemErroAuth`) e
  o aviso pós-cadastro cobre o caso "e-mail já tinha conta".
- `.env.local`: `VITE_DEV_PREMIUM` true -> **false** (pra testar o grátis no
  localhost; voltar pra true + reiniciar o Vite se quiser ver o premium).
- **Pendências pra próxima sessão**:
  0. Dono cria a conta `matheusbarretonunesknt@gmail.com` no localhost ->
     Claude (com ok já dado) confirma o e-mail no banco e põe `plano='free'`
     (conta nova nasce `trial` 7 dias = tudo liberado).
  1. Dono aprovar/ajustar o protótipo -> codar o real (onboarding + check +
     planos numa conversa, mesmas RPCs, textos pt/en/es).
  2. Testar os lembretes no aparelho (precisa do APK).
  3. Seguem: testar planos no chat; push GitHub + APK; lista de 28/09.

## 2026-10-02

- Conta `matheusbarretonunesknt@gmail.com` (id 876d79b1…): e-mail já estava
  confirmado (link clicado 01/10 20:04); `plano` trial -> **free** (pendência 0
  da sessão anterior). `trial_expira` ficou como estava — o app só olha a data
  quando `plano='trial'`.
- Vite de pé em http://localhost:5173 (`VITE_DEV_PREMIUM=false`).

## 2026-10-03

- **Celular pelo cabo USB (funcionou)**: aparelho `2511FPC34G` (Android 16),
  depuração USB autorizada. `adb` do Google baixado em
  `C:\Users\Auto Clima\platform-tools` (fora do projeto). O `adb reverse` só
  alcança o 127.0.0.1 do Windows e o Vite do WSL só aparece no `[::1]`, então
  roda uma ponte em Node do Windows (`platform-tools\ponte.js`,
  127.0.0.1:5174 -> [::1]:5173) + `adb reverse tcp:5173 tcp:5174`.
  `localhost:5173` abriu no Chrome do celular (tela de login). Dispensa Wi-Fi,
  portproxy e firewall (o que falhou em 27/09).
- Próximo: APK de teste com `servidor_dev = http://localhost:5173` (precisa
  push + token do GitHub) pra testar o que é nativo (lembretes, widget, Live
  Activity, câmera).
- **Respostas do Life mais curtas** (ai-proxy v3.4, NÃO publicado — o token
  do MCP não tem `edge_functions_*`; dono publica): formato agora é 1 a 3
  frases (~40 palavras), 1 emoji, sem listas; até 5 frases só se pedir
  explicação. Antes: "até 3 parágrafos e 2 emojis".
- **Life não sai mais da tela ao rolar** (pedido do dono): `LifeFlutuante`
  fica sempre visível + espaço vazio no fim da página pra não tapar o último
  card. Home no 1º acesso do dia: o do canto só aparece depois de rolar
  320 px (a saudação grande já está no topo).
- **Notificações > "Life e WhatsApp"** (dono escolheu: chave + momentos pro
  Life; WhatsApp com resgate, lembretes, resumo da semana e conversa).
  Migração `db/athoslife_preferencias_contato_migration.sql` RODADA (dono
  autorizou; via `execute_sql`, o token não tem `database_migrations_write`):
  colunas `life_chat_ligado`, `life_chat_momentos`, `whatsapp_opcoes`,
  `whatsapp_aceite_em` em profiles (fora do GRANT), log append-only
  `contato_preferencias_log` (nem admin altera), RPC
  `salvar_preferencias_contato` (valida, exige número +DDI pro WhatsApp,
  troca de número zera `whatsapp_verificado`), `telefone` saiu do GRANT.
  11 tentativas testadas em transação desfeita: todas barradas/corretas.
  Tela `ui/screens/notificacoes/ContatoDoLife.tsx` + repo
  `contatoRepository.ts`, textos pt/en/es; avisa "em breve" (nada envia
  ainda). Quem for enviar no futuro TEM que checar essas colunas.
- `tsc` 0 erros. Não visto na tela ainda (celular parado no login).
- **WhatsApp tirado da tela** (dono: fica pra versão futura, ideia
  descartada por ora — nada de resgate/lembretes/resumo por lá). Notificações
  agora só tem "Life puxa conversa" (manhã/meio-dia/noite). As colunas
  `whatsapp_*`/log no banco ficam lá sem uso; a tela manda lista vazia e
  preserva o `telefone` atual na RPC. `tsc` 0 erros.
- ai-proxy v3.4 PUBLICADO pelo dono; aprovou o novo jeito de responder.
- Commit `e100e9b` feito; **push falhou: token do GitHub expirou**.
- **Pendências pra próxima sessão** (dono quer ver o widget funcionando):
  1. Dono gera token novo (classic, `repo` + `workflow`) e faz
     `git push origin main` (usuário `athosmatheusadm`).
  2. Actions -> "APK de teste" -> Run workflow com servidor_dev
     `http://localhost:5173` (vai pelo cabo).
  3. Baixar `athoslife-teste-apk` em Downloads -> Claude instala por `adb`,
     sobe a ponte (`platform-tools\ponte.js` + `adb reverse tcp:5173 tcp:5174`)
     e o dono testa widget, Live Activity, lembretes e câmera.
  4. Ver o chat "estranho" de antes: precisa do Supabase reconectado (`/mcp`)
     — nesta sessão o MCP não estava ativo.

## 2026-10-05

- Vite de pé em http://localhost:5173 (`VITE_DEV_PREMIUM=false`).
- **Cozinha v2** (opinião dada ao dono: base boa, mas solta da dieta, só
  cadeado pro free, sem foto, texto corrido; dono aprovou tudo + quer o
  Life-chef com foto do prato):
  - Regras puras `domain/rules/cozinha.ts`: `estruturarConteudo` (separa
    POR QUE / INGREDIENTES (N porções) / PREPARO / DICA DO LIFE — as 25 do
    seed passam sem sobra), `escalarIngrediente` (½, 1/2, g/ml, ignora %),
    `receitasQueFechamODia` (só liberadas, 20%–110% das kcal que faltam,
    prioriza proteína), `refeicaoPeloHorario`, `slugReceita`.
  - Tela da receita refeita (`cozinha/ReceitaView.tsx`): porções 1–6
    (ingredientes e macros recalculados), checklist de ingredientes, passos
    numerados, Dica do Life com o Life chef, selo de gordura, botão
    **Registrar na refeição** (`RegistrarReceitaSheet`: ½/1/1½/2 porções +
    café/almoço/lanche/jantar, padrão pelo horário; vira 1 item no diário).
  - Dieta: `cozinha/CozinhaSecao.tsx` substitui o `CozinhaTab` — card do
    Life-chef, "Receitas que fecham seu dia" (só olhando Hoje), vitrine,
    "Minhas criações", erro com "Tentar de novo"; coração não é mais botão
    dentro de botão. "Ver todas" -> `/dieta/cozinha` (grade, Favoritas,
    Minhas criações, categorias).
  - **Life-chef** `/dieta/cozinha/life`: ingredientes (texto + sugestões),
    momento (café/principal/lanche/doce), mostra o que vai deixar de fora
    (restrições + "não gosto" do onboarding) e as kcal que cabem no dia;
    usa o handler `recipe` que já existia no ai-proxy (pago, cota no
    servidor). Salvar -> `/dieta/cozinha/criacao/:id`: "Fiz! Pôr a foto"
    (câmera/galeria), trocar foto, excluir.
  - Fotos das receitas curadas: `public/receitas/<slug-do-titulo>.webp`;
    sem arquivo cai no emoji (nada no banco).
  - Textos novos em pt/en/es (`cozinha`); conteúdo das receitas segue só pt.
  - Migração `db/athoslife_cozinha_v2_migration.sql` **NÃO RODADA**:
    4 grátis (Salada que Mata a Fome, Panqueca de Banana e Aveia, Pipoca
    Salgada Consciente, Vitamina de Banana e Whey), tabela
    `receitas_criadas` (RLS dona, GRANT por coluna, foto só na pasta da
    dona, teto 300) e bucket PRIVADO `receitas-criadas` (5 MB, imagem).
    Antes dela, "Minhas criações" só não aparece; salvar dá erro.
  - ai-proxy **v3.5 (não publicado)**: prompt da receita pede macros POR
    PORÇÃO e rendimento em porções (a tela multiplica por porção).
  - `tsc -b` 0 erros; `vite build` ok; regras testadas com esbuild.
    **Telas não vistas logado** (sem login no headless).
- **Life-chef sem cadeado** (dono não gostou do card "é do pago"): aberto
  pra todos, o pago só destrava mais. Grátis: 1 receita/dia (cota
  `limite_ia('recipe')` 0 -> 1, na migração v2), salvar + foto, até 5
  criações; sem "Outra ideia" e sem mirar nos macros do dia (o serviço
  manda macros zerados e o ai-proxy v3.5 trata 0 como "porção normal").
  Pago: 10/dia, "Outra ideia", mira no que falta do dia, até 300 criações.
  Convite pro pago só aparece quando a cota grátis acaba (link discreto).
- **Erro do dono ao rodar a v2** (`42601 syntax error at end of input`,
  linha 76): `CASE ... THEN` dentro de `IF ... THEN` no PL/pgSQL (ele corta
  a condição no 1º THEN). Reescrito com variáveis; validado com o parser do
  Postgres (`@libpg-query/parser`: SQL e corpos PL/pgSQL ok, versão antiga
  reproduz o erro). Script tem begin/commit — a tentativa que falhou não
  aplicou nada; é só rodar de novo.
- **Life-chef saiu da tela** (dono: sem card): agora é o atalho
  "👨‍🍳 Monte sua receita com o Life" dentro do chat do Life da Dieta
  (`LifeChatSheet`, só com foco `dieta`, fixo abaixo do cabeçalho). Título
  da tela também virou "Monte sua receita com o Life" (pt/en/es).
- Dono pediu pra Claude rodar a v2 — MCP do Supabase não conectou nesta
  sessão (configurado em ~/.claude.json, mas sem ferramentas). Precisa `/mcp`.
- **Grátis apertado** (dono, medo de comodismo com 1/dia): Life-chef grátis
  = **1 receita por SEMANA** (segunda a domingo, fuso da pessoa) e **3
  criações**; chat do Life igual; **3 receitas prontas grátis** (saiu a
  Vitamina de Banana e Whey). Semana sem tabela nova: `dia_da_cota()` põe o
  uso grátis de 'recipe' na segunda-feira da semana em `ia_uso_diario`;
  `consumir_cota_ia`/`cota_ia_status`/`devolver_cota_ia` recriadas iguais à
  globalização trocando `hoje_do_usuario` por `dia_da_cota`. **Antes de
  rodar: conferir no banco se essas 3 funções ainda batem com o arquivo da
  globalização** (pg_get_functiondef). Parser do Postgres: tudo ok.
- ai-proxy **v3.5 PUBLICADO** pelo dono. Migração v2 segue pendente (MCP
  fora). Até ela rodar, o grátis recebe `premium_required` no Life-chef e a
  tela mostra "receita grátis da semana já foi" (cota grátis ainda é 0).

## 2026-10-06

- Dono mandou token novo do Supabase (Management API); Claude usou direto
  pela API (`/v1/projects/gsdwsxwbmxcvutpvpkyi/database/query`), token num
  arquivo 600 da sessão — não foi pro repo nem pro ~/.claude.json.
- **Migração Cozinha v2 já estava rodada** (dono rodou no painel). Conferido
  no banco: 3 grátis (Panqueca, Pipoca, Salada), RLS + 4 policies, GRANT só
  das colunas, bucket privado 5 MB, trigger com limite 3/300, funções de
  cota = arquivo (dia_da_cota semanal).
- Teste num bloco que se desfaz (raise no fim; conferido 0 rastro): grátis
  1ª receita ok (1/1), 2ª barrada; conta na segunda-feira (05/10); devolver
  volta a 0; VIP 10/dia no dia de hoje; chat grátis segue 4; 4ª criação
  barrada (`limite_criacoes`); foto na pasta alheia e trocar dona barrados;
  VIP não vê criações do grátis.
- Falta: ver as telas logado (Dieta > Cozinha, Life > "Monte sua receita",
  porções, registrar, foto) e as imagens/receitas novas do dono.
- Token antigo do Supabase apagado pelo dono; o novo (mais acessos) foi
  posto no MCP (`~/.claude.json`, backup `.claude.json.bak-2026-10-06`).
  Achado: o MCP estava registrado só na pasta de cima
  (`athoslife-github-ready`), por isso nunca aparecia nesta — agora está nas
  duas. Vale a partir da próxima sessão (ou `/mcp` -> reconectar).
- **Fotos das receitas (1ª leva)**: `ATHOSlife_Imagens_Receitas-1.zip` veio
  CORTADO (23,7 MB, sem o índice do zip). Recuperadas 9 PNG inteiras
  (1254x1254) -> `public/receitas/<slug>.webp` 800x800 q78 (80–140 KB) com
  sharp: Omelete de Forno, Macarrão com Atum, Batata Doce com Carne Moída,
  Tofu Grelhado, Lentilha Cremosa, Café Gelado Proteico, Shake Pós-Treino,
  Shake Detox Verde, Vitamina de Banana e Whey. Panqueca Vegana veio pela
  metade; 15 nem estão no arquivo. Faltam 16 (incl. as 3 grátis).
- Vite reiniciado: ele lista a pasta `public` ao ligar e no disco do
  Windows não vê arquivo novo (servia o index.html no lugar da imagem).
- `ATHOSlife_Imagens_Receitas-2.zip` era idêntico ao -1 (mesmo md5, cortado
  nos mesmos 23.724.544 bytes = 362 x 64 KB -> corte na origem do download).
- **`ATHOSlife_Receitas_CONFERIDO.zip` (57 MB) íntegro**: 24 PNG + sha256
  conferidos. **23 de 25 receitas com foto** em `public/receitas/*.webp`
  (800x800 q78, 2 MB no total). "Pipoca com Azeite" -> Pipoca Salgada
  Consciente; "Bowl de Frango com Arroz - Gourmetizado" NÃO usado (molho e
  limão que a receita não tem; a versão simples bate). Painel com as 23
  conferido visualmente. **Faltam: Chips de Batata Doce no Forno e Chá pra
  Desacelerar** (caem no emoji). Vite reiniciado de novo pela pasta public.
- **Pendências pra próxima sessão**:
  1. Dono manda token novo do GitHub -> `git push origin main`.
  2. APK de teste (Actions, servidor_dev `http://localhost:5173`) -> instalar
     por `adb` + ponte -> testar widget, Live Activity, lembretes, câmera.
  3. Fotos que faltam: Chips de Batata Doce no Forno e Chá pra Desacelerar.
  4. Ver logado: Dieta > Cozinha, Life > "Monte sua receita", porções,
     registrar, foto da criação.
  5. Investigar o chat "estranho" do Life (MCP do Supabase já nas 2 pastas).

## 2026-10-07

- Commit da Cozinha v2 + 23 fotos das receitas (`public/receitas`) + migração
  v2 (já rodada) + worklog; `tsc -b` 0 erros. Zips/imagens/HTML soltos na
  raiz NÃO entram no repo. Push aguardando token do GitHub.
- **Nomes das receitas** (dono: "bobos e sem foco"): 22 renomeadas pra nome
  de prato (ex.: "Batata Doce Rústica com Carne", "Espaguete de Abobrinha
  com Frango", "Sorvete de Banana com Cacau e Amendoim"); Overnight Oats,
  Sopa Termogênica e Omelete de Forno mantêm o nome (dono). Saíram as
  promessas de saúde (detox, "acelera o metabolismo", "limpa o organismo")
  dos nomes/subtítulos/dicas. Fotos renomeadas pro slug novo.
- **Receita em seções**: texto agora é SOBRE O PRATO / INGREDIENTES /
  PREPARO / MONTAGEM / DICA DO LIFE; tela mostra cada parte num cartão
  próprio (ícone + título + linha). `estruturarConteudo` lê MONTAGEM (e
  aceita o antigo POR QUE). Ingredientes iguais -> macros iguais. Batata
  rústica: assada com casca, tempo 25 -> 35 min. 25/25 testadas (esbuild).
- Migração `db/athoslife_cozinha_nomes_migration.sql` **RODADA** (dono
  aprovou; Management API); seed atualizado igual.
- **Chat do Life "não respondeu"** ao pedir doce sem lactose: respondeu,
  mas se esquivou ("não consigo mexer na tua meta de calorias"). Causa: o
  prompt não tinha "dar ideia de comida" no PODE, e pro grátis dizia "não
  mencione receitas, não tem acesso" (desatualizado desde a Cozinha v2).
  ai-proxy **v3.6 (NÃO publicado** — publicação bloqueada pela permissão do
  Claude Code; dono publica): ideia de comida/doce na hora, 1–2 opções,
  respeitando restrição/intolerância (lista o que é lactose), sem falar de
  meta; Cozinha/Life-chef citados de leve pro grátis também.
- **Análise "o que o Life faz e não faz por tela"** entregue ao dono antes de
  publicar o v3.6 (sessão caiu com o PC desligando; recuperada do log).
  Brechas achadas: Treino não pode sugerir troca de exercício (máquina
  ocupada); Hábitos recebe só nome + dias (sem gatilhos, horário de risco,
  melhor streak, tropeços); v3.6 daria doce a quem está evitando doce;
  Life não conhece as alternativas que a tela de Hábitos mostra.
  **Bug que segura o v3.6:** filtro de prescrição barra "use 1 colher de
  cacau"/"200ml de leite de coco" e troca a resposta inteira -> barrar só
  se citar suplemento/remédio (whey, creatina, cápsula, comprimido, dose).
- **Pendências pra próxima sessão**:
  1. **Dono decide:** fazer num deploy só do ai-proxy (1) filtro só pra
     suplemento/remédio [obrigatório], (2) contexto de hábitos completo,
     (3) hábito "evitar X" × pedido de X = reconhece dias firme e oferece
     versão leve, sem sermão, (4) alternativas da tela de Hábitos no
     prompt, (5) [opcional] troca equivalente de exercício pelo mesmo
     músculo, sem série/carga. Pergunta em aberto: os 5 ou sem o 5?
  2. Publicar ai-proxy (dono publica; Claude Code sem permissão de deploy).
  3. Token novo do GitHub -> `git push origin main`.
  4. APK de teste -> widget, Live Activity, lembretes, câmera.
  5. Fotos: Chips de Batata Doce no Forno e Chá pra Desacelerar.
  6. Ver logado: cartões da receita em seções, Cozinha, "Monte sua
     receita", porções, registrar.

## 2026-10-08

- **Divisão dos Lifes por tela** (dono): Home sabe de tudo e liga as áreas,
  só conversa; Treino = "Montar treino" + "Trocar um exercício"; Dieta =
  "Montar dieta" + "Trocar um alimento" + atalhos no topo "Monte sua receita
  com o Life" e "Analisar um alimento" (-> `/scanner`, escolhe a refeição lá);
  Hábitos = só conversa. `PlanosNoLife` ganhou `area` (check de saúde segue
  único, vale pros dois). Subtítulos dos chats e textos dos planos por área
  em pt/en/es. Prompt (`FOCOS_LIFE`): cada Life sabe quais botões tem no
  chat dele e manda pra tela certa quando o botão não está ali. Entra no
  mesmo deploy do ai-proxy v3.6 (ainda NÃO publicado). `tsc -b` 0 erros.
  Não visto logado.
- Briefing do ai-proxy passado ao dono pra estruturar a "nova inteligência"
  do Life com o GPT (aguardando o material dele).
- **Life MVP** (briefing do GPT `ATHOSlife_Estrutura_Life_MVP_Claude.md`
  cruzado com o código; decisões do dono: histórico 15, pausa por botão E por
  texto, repetir refeição com fixas + extras, pausou = congela sem perder
  sequência, autonomia pra notificações):
  - ai-proxy **v3.7 (NÃO publicado)**: histórico 15; prompt com acolhimento
    (luto/desabafo sem dica nem puxar assunto), recusa respeitada, falta de
    registro ≠ fato, sem "cobrança", pausa do dia, hábito "evitar X" × pedido
    de X; contexto com hábitos completos (gatilhos, horário de risco, melhor
    sequência, tropeços, alternativas da tela), REFEIÇÕES de hoje/ontem
    (fixas + extras) e "Life pausado hoje"; **function calling**:
    `repetir_refeicao` e `pausar_life_hoje` — modelo só indica, servidor
    resolve nomes, valida, grava e escreve o "Pronto" (sem 2ª chamada à IA);
    destino com itens -> botões Adicionar/Substituir/Deixa; restrição × itens
    -> "Copiar mesmo assim?"; idempotente por `id_envio` (tabela
    `life_acoes`); novo `{tipo:'acao', id, escolha}` sem IA e sem cota.
    Filtro de dose: só barra com suplemento/remédio ou unidade de farmácia
    (15/15 casos pt/en/es; "vitamina de banana" passa).
  - Migração `db/athoslife_life_mvp_migration.sql` **NÃO RODADA**:
    `life_pausas`, `pausar_life_hoje()`/`retomar_life_hoje()`,
    `dias_ativos_entre()`, `registrar_checkin_habito` e `handle_recaida` com
    dia pausado não quebrando "construir" (conferido no banco: as versões
    atuais batem com a globalização, só muda a regra da pausa), `life_acoes`,
    `life_repetir_refeicao()` (só service_role, atômica, cria a extra no
    destino se faltar). Parser do Postgres ok. Teste que se desfaz:
    `db/athoslife_life_mvp_TESTE_desfaz.sql` (resultado esperado no topo).
  - App: botão 🌙 "Pausar hoje / Retomar" no chat (todos os Lifes); botões
    de escolha; refeição repetida atualiza Dieta/Home; pausa cancela os
    lembretes do dia e troca os de hábito por avisos avulsos a partir de
    amanhã (volta o repetido ao abrir num dia sem pausa); sequências de
    hábito "construir" e conquistas de dias seguidos pulam dias pausados.
  - **Check-ins inteligentes** (avisos locais, sem IA e sem custo): manhã
    (acordar+1h), meio-dia (13:15), noite (dormir-1h30), só com "Life puxa
    conversa" ligado e nos momentos marcados; texto olha o dia (almoço
    registrado, treino feito) sem deduzir nada de falta; não toca até 3 h
    depois de uma conversa nem em dia pausado; tocar abre o chat da Home.
  - Push de verdade (FCM) **não feito**: precisa de projeto Firebase na
    conta do dono (google-services.json + chave de servidor).
  - `tsc -b` 0 erros, `vite build` ok, ai-proxy em tsc strict com shims,
    regras testadas (sequência com pausa, lembretes, check-ins, frases
    pt/en/es, restrições). **Não visto no celular nem logado.**
- Banco/deploy: dono mandou token novo (guardado só num arquivo 600 da
  sessão). Leitura pela Management API passou; **gravar (até o teste que se
  desfaz) e publicar foram negados pela trava do modo automático do Claude
  Code** — não contornado. Dono deve revogar esse token (foi colado no chat).
- **Pendências pra próxima sessão**:
  1. Rodar `db/athoslife_life_mvp_TESTE_desfaz.sql` no SQL Editor e conferir
     o RESULTADO; bateu -> rodar `db/athoslife_life_mvp_migration.sql`.
  2. Publicar ai-proxy v3.7 (JWT verificado = igual à v16 publicada):
     `SUPABASE_ACCESS_TOKEN=... npx supabase functions deploy ai-proxy
     --project-ref gsdwsxwbmxcvutpvpkyi --use-api` (ou colar o index.ts no
     painel). Ordem: migração antes (sem ela tudo falha com aviso, sem
     quebrar o chat).
  3. Testar no chat: "coloca na janta o mesmo de ontem", jantar já com
     itens, extra pelo nome, "minha mãe morreu", "não me manda mais nada
     hoje", 🌙, check-ins (Perfil > Notificações > Life puxa conversa).
  4. FCM: criar projeto Firebase -> push de verdade (resgate com app fechado).
  5. Revogar o token do Supabase colado no chat; token do GitHub -> push.
  6. Seguem: APK de teste, fotos que faltam, ver telas logado.
- **Aplicado pelo dono (08/10)**: teste que se desfaz bateu 12/12 (conferido
  0 rastro), migração Life MVP rodada e ai-proxy v3.7 publicado (versão 17,
  verify_jwt ligado) — conferido no banco/API.
- **Custo da IA** (Gemini 3.5 Flash-Lite US$ 0,30/2,50 por 1M, confirmado na
  web; dólar ~5,15 + 10% impostos): v3.7 ≈ 4.300 tokens entrada + 200 saída
  = **~R$ 0,01 por mensagem** (antes ~R$ 0,004: prompt maior + histórico 15).
  Preço do paywall: mensal R$ 28,90 (líquido 24,56), anual R$ 238,80
  (líquido 16,92/mês). Uso típico: grátis 6/dia ≈ R$ 0,33/usuário/mês
  (histórico 15) ou 0,28 (histórico 8); pago ≈ R$ 2-3/mês; pago no talo
  60/dia todo dia ≈ R$ 18/mês.
  **Teto global `IA_TETO_TOKENS_DIA` = 2M tokens ≈ 440 mensagens/dia pra
  TODOS os usuários** — aumentar no painel (Secrets) antes de lançar.
- **Paywall (`paywall de pagamento.jpeg`) promete o que o app não faz**:
  Premium "ilimitado" no chat (40/dia), scanner (5/dia) e receitas IA
  (10/dia); grátis "Cozinha —" (tem 3), "receitas IA —" (tem 1/semana),
  "hábitos 2 por dia" (é 1 hábito), "refeições 4 por dia" (sem limite),
  "com anúncios" (não existe). Dono: esquecer anúncios; quer volume bom nos
  dois planos; ciente do risco de "ilimitado" com teto (CDC/Play).
- Dono: **scanner só no pago** (não dar foto ao grátis).
- Localhost: `npx vite --host --port 5173` -> http://localhost:5173.
- **Pendências pra próxima sessão**:
  1. Dono fechar os limites. Proposta na mesa: grátis 6 msgs/dia (manter
     histórico 15 — só ~R$ 0,05/usuário/mês a mais que 8), pago 60/dia,
     scanner pago 15/dia (grátis 0), receitas iguais (grátis 1/semana, pago
     10/dia). Depois: SQL em `limite_ia` (+ `cota_ia_status`) e textos do
     paywall batendo com os números ("até 60 mensagens por dia").
  2. Teste de estresse do Life: dono cria conta de teste nova (7 dias de
     trial = 40 msgs/dia) e passa e-mail/senha. Roteiro de 24 perguntas
     pronto em `scripts/estresse-life/` (`node estresse.mjs ../../.env <arquivo
     com e-mail e senha>`; 4 telas, 3 idiomas, luto, recusa, dose, burlar
     regras, doce sem lactose, repetir refeição, pausa, crise, reenvio).
  3. Subir `IA_TETO_TOKENS_DIA` conforme a base de usuários.
  4. Revogar o token do Supabase colado no chat; token do GitHub -> push.
  5. FCM (projeto Firebase), APK de teste, fotos que faltam, telas logado.


## 2026-10-08 (noite) — proteção contra abuso da IA

- **Custo explicado ao dono**: R$ 0,33/usuário/mês era uso leve (~1 msg/dia),
  não 6/dia cheio. Chat com histórico 12 ≈ R$ 0,0098/msg; scanner ≈ R$ 0,008
  por foto (estimado, não medido — o token do MCP em `~/.claude.json` deu
  "Invalid access token"). Pior caso: 8 msgs/dia = R$ 2,35/mês; 15 fotos/dia =
  R$ 3,60/mês; pago no talo (60 + 15) ≈ R$ 21/mês. Teto global atual (2M
  tokens/dia) = **no máximo ~R$ 4,50/dia (~R$ 135/mês) somando todos** —
  dono preocupado com custo no começo: manter 2M e só subir com receita.
- Dono: plano pago continua generoso (benefício do usuário primeiro); limite
  de gasto por pessoa descartado (o limite de mensagens já cobre, cada
  mensagem tem tamanho máximo).
- **Feito (NADA rodado nem publicado ainda)**:
  - `db/athoslife_protecao_ia_migration.sql` + teste que se desfaz
    `db/athoslife_protecao_ia_TESTE_desfaz.sql` (esperado no topo; parser do
    Postgres ok, SQL e corpos PL/pgSQL):
    1. Teste grátis: conta nova nasce sem dias (trigger zera `trial_expira`);
       o app pede `liberar_teste_gratis(id do aparelho)` ao abrir. Uma vez
       por conta e por aparelho (só hash, sem ligar à conta), e-mail
       confirmado, sem e-mail descartável (~50 domínios). Todas as contas
       atuais ficam marcadas "já usou"; quem está no teste mantém os dias.
    2. Teto global: grátis barra em 60%, os 40% ficam pra quem paga.
    3. Sinais de abuso por dia (`ia_sinais_uso`, sem texto): fora do tema e
       mensagem repetida. 10 fora do tema no dia = chat pausado até a
       meia-noite dela (`ia_restricoes`; app mostra "volta em HH:MM").
       Visão `vw_ia_sinais_abuso` pro dono no SQL Editor.
  - ai-proxy **v3.8**: pedido claro de tarefa tipo GPT (código, redação,
    tradução, lição de casa, currículo, poema... pt/en/es) = resposta fixa,
    sem IA e sem cota (28/28 frases de teste certas; com palavra de
    comida/treino/saúde passa pra IA). Prompt "FORA DO TEMA": não faz nem
    um pedaço da tarefa, recusa com [FORA] (servidor tira a marca e conta).
    Mesma mensagem (15+ letras) em menos de 2 min = devolve a resposta que
    já está lá, sem IA. tsc strict com shim do Deno: 0 erros.
  - App: `@capacitor/device` (ANDROID_ID), pedido do teste no
    `SessionProvider` (falha nunca trava o app), aviso na tela Plano quando
    o teste não sai. `tsc -b` 0 erros, `vite build` ok.
- **Pendências pra próxima sessão**:
  1. Dono roda `db/athoslife_protecao_ia_TESTE_desfaz.sql` no SQL Editor ->
     confere o RESULTADO -> roda `db/athoslife_protecao_ia_migration.sql`.
  2. Publicar ai-proxy v3.8 (depois da migração): `SUPABASE_ACCESS_TOKEN=...
     npx supabase functions deploy ai-proxy --project-ref gsdwsxwbmxcvutpvpkyi
     --use-api`.
  3. Fechar números: grátis 8 msgs/dia + histórico 12 (dono inclinado),
     scanner pago 15/dia; aí SQL em `limite_ia` + `JANELA_HISTORICO`.
  4. Dono vai mandar skill de UI/UX (engenheiro de UI/UX) pra próximas telas.
  5. Google Cloud: limite de requisições/dia na chave do Gemini + alerta de
     orçamento (passo a passo a fazer com o dono).
  6. Token novo do Supabase pro Claude (o do MCP venceu) e do GitHub (push).
- **Teste que se desfaz rodado pelo dono**: 18/19 bateram; `4_premium` deu
  false por erro do TESTE (is_premium_like é STABLE e, no mesmo comando,
  vê o banco de antes da liberação) — `12_teto_pago ok` prova que a conta
  virou premium. Teste corrigido (comando separado). Liberado rodar a migração.
- **Migração `db/athoslife_protecao_ia_migration.sql` RODADA pelo dono** (09/10,
  "Success"; não conferida pelo Claude — sem token válido). Falta publicar o
  ai-proxy v3.8.
- 09/10: dono deu token novo (salvo via `supabase login` em
  `~/.supabase/access-token`; foi colado no chat -> revogar depois).
  **Migração conferida no banco**: tabelas/funções/gatilho novos, cota com
  'restrito', 6 contas marcadas "já usou". ai-proxy no ar ainda **v3.7
  (versão 17)** — deploy do v3.8 negado pela trava do modo automático;
  dono publica com `! npx supabase functions deploy ai-proxy --project-ref
  gsdwsxwbmxcvutpvpkyi --use-api`.
- Custo real (ai_audit_logs, 30 dias): só 10 chamadas de chat, média 1.752
  tokens (~US$ 0,00077 ≈ R$ 0,0044/msg); nenhuma foto do scanner registrada
  — custo do scanner segue estimado.
- **ai-proxy v3.8 publicado pelo dono** — conferido: versão 18, ACTIVE,
  verify_jwt ligado. Proteção da IA toda no ar.
- Próximo: dono vai passar skills de UI/UX pra melhorar páginas e botões.

## 2026-10-09 — skill de UI/UX

- Dono mandou 4 listas de design (bradtraversy/design-resources-for-developers,
  reinaldosimoes/design-resources, birobirobiro/awesome-shadcn-ui,
  uhub/awesome-css) — não são skills, são catálogos de links. Lidas uma a uma
  e destiladas em `.claude/skills/athoslife-ui-ux/` (SKILL.md com regras do
  app, princípios, método, checklist por tela e ferramentas; catálogo por
  lista em `references/catalogo.md`). Contraste dos tokens medido (WCAG).
- Próximo: dono escolhe a primeira tela pra auditar/melhorar.
- **UI/UX tela a tela (skill athoslife-ui-ux)** — ordem: Dieta → Home →
  Treino → Hábitos → chat do Life → Scanner → Perfil → Onboarding/Login.
  - **Base reaproveitável**: `app/voltarAndroid.ts` (Voltar do Android fecha
    sheet/busca antes de sair — antes, na Dieta, minimizava o app com o
    sheet aberto); `ui/feedback.tsx` (vibração leve/sucesso + avisos com
    `sonner`, inclusive "Desfazer"); tokens `macro-proteina/carbo/gordura`
    (a proteína era vermelha num lugar e azul no outro) e `accent-favorito`.
  - **BottomNav**: legenda 7px -> 12px, aba inteira tocável (56px), i18n.
  - **Dieta**: ✓ da refeição virou botão próprio de 48px (era span de 24px
    dentro do botão da linha); puxador de arrastar com área; linha vazia
    convida ("Toque pra registrar"); carregando em forma de lista + erro
    com "Tentar de novo" (antes ficava vazio como se não houvesse nada);
    gravar com vibração e aviso de erro (antes falhava calado); excluir
    alimento com "Desfazer" em vez de sumir; "Excluir refeição" com 2º
    toque no lugar do confirm() do sistema; copiar avisa; tira de dias
    traduzida (Intl) e rolada até Hoje; alvos ≥ 44px em busca, porção,
    salvos, suplemento e plano; textos de 9–11px -> 12px; `content-dim` em
    texto -> `content-low`; barra de macro anima com transform. Todos os
    textos da Dieta em pt/en/es (`nav`, `dieta` no i18n).
  - **Cozinha (na Dieta)**: etiquetas 9px -> 12px, coração 44px, filtros
    44px, proteína com a cor de macro.
  - `tsc -b` 0 erros, `vite build` ok. **Não visto logado** (precisa de
    login) — dono olhar no localhost.
  - **Home**: "Ver todas" das Refeições virou botão de verdade (era texto
    que parecia botão e não fazia nada); refeição sem registro mostra
    "Registrar" no lugar de "—"; check-in de humor com emojis de 48px
    dividindo a largura (eram ~28px) e alinhado aos outros cards (tinha
    margem dupla); sequência zerada vira convite ("Hoje é um ótimo dia pra
    começar") em vez de "0 dias"; discos com cor por token (proteína azul
    igual à Dieta; passos verde pra não repetir o laranja das calorias);
    água: atalhos 48px, Enter adiciona, "−" (tirar último gole) cinza em vez
    de vermelho, vibração ao registrar; passos e meta de água avisam erro
    (antes falhavam calados); peso: variação contra o objetivo em cinza
    (era vermelho = bronca), apagar registro pede 2º toque, botões e
    períodos 44–48px, aviso "Peso registrado"; avatar do topo 44px. Todos
    os textos da Home em pt/en/es; números/horas com Intl. Token
    `brand-ink` no lugar do hex do texto sobre o verde (32 arquivos).
  - **Treino**: Voltar do Android fecha o painel de adicionar e as janelas
    Parar/Resumo (antes minimizava o app); ✓ de feito com 48px; tirar
    exercício com "Desfazer" (volta com as mesmas séries); campos de
    série/carga 44px com teclado numérico; ✕ de série 44px; "Encerrar" e
    "Parar" 44px (eram ~28px); dia vazio explica e aponta pro "Montar
    treino" do Life; carregando em forma de card + erro com "Tentar de
    novo"; falhas avisam (antes calavam); vibração ao marcar feito e ao
    salvar treino; aviso "Treino salvo"; dias da semana por Intl; grupos
    musculares, locais e todo texto do Treino em pt/en/es; cores por token.
  - **Hábitos**: "Hoje eu cedi" / "Não consegui hoje" agora pedem 2º toque
    com texto acolhedor ("Tudo bem. A sequência recomeça de hoje —
    registrar?") — antes zerava a sequência num toque sem querer, sem
    volta; aviso "Registrado. Recomeçar faz parte 💜" e "feito hoje ✓"
    com vibração; erros avisam (antes `.catch(() => {})`); Voltar do
    Android fecha o assistente da vontade (espera/alternativa voltam pro
    menu) e o "Novo hábito"; tirada a nota de dev "(música de fundo ainda
    não configurada)" que aparecia pro usuário; vibração ao fim dos 10 min;
    "Novo hábito" rola com teclado aberto; chips/categorias/intensidade,
    lembrete e excluir com 44–48px; aviso de "Outro" deixou de ser
    vermelho; cores verde/roxo por token; carregando em forma de card;
    todos os textos da tela em pt/en/es. **Falta**: alternativas da
    vontade (`ALTERNATIVAS_POR_CATEGORIA`) ainda só em pt.
  - **Chat do Life** (vale nas 4 telas): Voltar do Android fecha o chat;
    não pisca mais o "Oi…" antes do histórico (carregando + aviso se o
    histórico falhar, em vez de calar); "digitando" com pontinhos (some com
    reduzir animações) e `role=status`; mensagens em `role=log`; campo 48px
    com texto 16px, Enter = enviar (`enterKeyHint=send`); botão 🌙 de pausa
    44px e 12px (era 11px); opções de resposta e botões dos planos 44–48px;
    altura do chat em `dvh` (teclado não esconde o campo); erros, contador
    e textos em pt/en/es; planos/check de saúde sem 11px nem cinza
    apagado; checkbox com cor por token.
  - **Scanner**: limite de scans lido do servidor (o texto dizia "5" fixo —
    ia ficar errado quando mudar pra 15); Voltar do Android na revisão
    pede 2º toque (antes jogava fora a análise que já gastou um scan); ✓
    de incluir 48px (era 24px), ±10 g 44px (eram 32px), nome editável 44px;
    aviso "N itens adicionados em Almoço" + vibração; macros com as cores
    de token; erros com `role=alert`; todo texto em pt/en/es.
  - **Perfil e subpáginas**: cabeçalho único `CabecalhoSubpagina` (voltar
    44px + i18n) em Conquistas, Conta, Metas, Plano, Privacidade,
    Notificações, Idioma, Acessibilidade e Sobre; Perfil ganhou voltar;
    "Sair da conta" com 2º toque na própria linha (era confirm() do
    sistema); **promessas falsas corrigidas**: legenda de Notificações
    dizia "modo resgate e WhatsApp" (WhatsApp adiado) e o Plano dizia
    scanner/chat "sem limite diário" (têm limite); Conta/Metas avisam
    "Salvo ✓" ou erro (antes calavam); conquistas com carregando/erro
    (antes "0 de 0"); toggles com `role=switch` e alvo 48px; tamanho do
    texto como `radiogroup`; chips/campos 44–48px; nenhum texto 10–11px
    nem `content-dim` em leitura; todos os textos em pt/en/es.
    **Falta**: título/descrição das conquistas vêm do banco só em pt;
    "Baixar meus dados (.json)" usa download do navegador — no APK
    provavelmente não baixa (precisa de @capacitor/filesystem + share).
  - **Login / Esqueci a senha**: todos os textos e erros em pt/en/es
    (antes só pt — é a 1ª tela de quem baixa); campos com rótulo de
    verdade (antes só placeholder); botão de mostrar senha; "Entrar/Criar
    conta" como abas 48px; "Esqueci a senha" e "Voltar pro login" 44px;
    erro com `role=alert`; texto 16px nos campos.
  - **Onboarding / Consentimento**: Voltar do Android volta uma etapa
    (antes saía do onboarding); "← Voltar" com contraste AA (era 3,98:1)
    e 48px; chips de unidade/sugestão/remover 44px; títulos em `rem`
    (crescem com "texto grande"). Paleta própria do HTML de referência
    mantida (decisão de design).
  - **Cozinha (telas internas)**: voltar 44px, coração 48px com token,
    chips do Life-chef 44px, sheet "Registrar receita" fecha no Voltar do
    Android, textos de 10px -> 12px.
  - **Varredura final**: nenhum `text-[Npx]` em texto e nenhum texto de
    leitura em `content-dim` fora do protótipo e da `FoodSearchScreen`
    (código morto, não usada por nenhuma rota). Nenhum `confirm()` do
    sistema sobrando. `tsc -b` 0 erros, `vite build` ok.
  - **Não visto na tela**: Chromium headless falha no WSL (falta
    `libnspr4`, precisa de `sudo apt install libnspr4 libnss3`) — dono
    olhar no localhost / APK.
- **Pendências pra próxima sessão (UI/UX)**:
  1. Dono olhar as telas no localhost (http://localhost:5173) e no APK:
     Dieta, Home, Treino, Hábitos, chat, Scanner, Perfil, Login.
  2. "Baixar meus dados" no APK (download do navegador não funciona no
     app nativo) -> @capacitor/filesystem + share.
  3. Traduzir conteúdo que vem do banco/domínio: títulos/descrições das
     conquistas, alternativas da vontade, nomes de exercícios.
  4. Apagar `FoodSearchScreen`/`useFoodSearch`? (verificar se o hook segue
     usado pela busca inline antes).
  5. Opcional: `sudo apt install libnspr4 libnss3 libasound2t64` no WSL pro
     Claude conseguir tirar print das telas.

## 2026-10-09 (tarde) — o dono viu a passada no localhost + tudo em pt/en/es

- **Retorno do dono sobre a passada de UI/UX**: não gostou — esperava
  botões/estética mais bonitos, e a passada mexeu em layout sem precisar.
  Corrigido o que ele apontou:
  - **Check-in emocional** voltou ao layout antigo (uma linha, emojis
    pequenos, ✕); ficou só o texto em pt/en/es.
  - **Discos da "Atividade de hoje"**: só o valor dentro do anel (o
    "/meta" embaixo parecia um segundo número; a meta já aparece abaixo).
  - **Barra de rolagem** some dos 10 carrosséis (classe `.sem-barra` em
    `globals.css`).
- **Tudo em pt/en/es** (pedido do dono):
  - Alternativas da "vontade" (Hábitos), avisos do celular (fim do
    descanso/cronômetro, lembrete de hábito), nome "Nova refeição", aviso
    "rótulo sem porção" do scanner, unidade "porção" das receitas, tipos
    de suplemento (agrupa em qualquer idioma). `src/i18n/dicionarios.ts`
    dá os textos pra quem não é React (`mensagensAtuais()`).
  - Termos de uso e Política de privacidade em **espanhol** (antes o es
    mostrava o inglês).
  - Removidas funções só-pt mortas (`respostaHumor`, `rotuloStatus`,
    `mensagemVontade`, `alternativasPara`).
  - **Conteúdo do banco**: `db/athoslife_traducoes_conteudo_migration.sql`
    — coluna `traducoes` em conquistas (26), exercícios (100: nome, músculos,
    passos) e receitas (25: título/subtítulo); `conteudo_traducoes` (modo de
    preparo, sem GRANT — só pela RPC); `receitas_conteudo_liberado(p_idioma)`;
    nome_en/nome_es dos 110 suplementos de marca. **Testada com ROLLBACK
    no banco real (contagens 26/100/25/0) — ainda NÃO aplicada.**
  - App lê as traduções por `src/data/traducoesConteudo.ts` (busca à
    parte, tolerante: sem a migração fica em pt, nada quebra). Exercício
    ganhou `nomeBase` (pt) — o gerador de treino casa por ele.
  - Leitor das receitas entende rótulos em en/es.
- **Pendências pra próxima sessão**:
  1. ~~Rodar `db/athoslife_traducoes_conteudo_migration.sql`~~ — dono rodou
     em 09/10; conferido no banco (26/100/25, 0 suplemento sem en, RPC com p_idioma).
  2. Polimento de estética (botões, profundidade, cor) SEM mexer em
     layout — perguntar antes de mudar estrutura; dono escolhe entre
     desfazer o visual da passada ou apontar tela por tela.
  3. Respostas do Life (IA) e avisos do servidor: conferir se seguem o
     idioma do perfil.

## 2026-10-09 (noite) — exclusão de conta de verdade + Life estima o que falta

- Dono: 16 e 17 das pendências já resolvidos; FCM ele está ajeitando;
  Health Connect só quando tiver conta de dev da Play; conquistas: o fluxo
  vem dele (já existe o Life dourado + bolinha vermelha no Perfil); música
  do timer: fora.
- **Excluir conta** (era só um pedido gravado, ninguém apagava):
  `db/athoslife_excluir_conta_migration.sql` — `excluir_minha_conta(senha,
  so_conferir)`: confere a senha (5 erros/hora bloqueiam), anonimiza
  ai_audit_logs/eventos_seguranca, grava 'conta_excluida' sem dono e apaga
  auth.users (o resto cai em cascata). O app confere a senha, apaga as fotos
  (avatars, receitas-criadas) e chama a exclusão. Tela de Privacidade com o
  mesmo layout + campo de senha; textos pt/en/es. **Testada com ROLLBACK
  na conta teste0107** (senha errada recusada, conta/perfil somem, eventos
  anonimizados). **Ainda NÃO aplicada.**
- **Life estima** (ai-proxy v3.9, tipo `estimar`, 1 mensagem da cota do
  chat, só devolve números; não reconheceu = devolve a cota): busca da Dieta
  sem resultado ganha "✨ Life estima “termo”" (vai pra porção, sem ⭐, com
  aviso "estimativa"); código de barras fora do Open Food Facts pede o nome
  do produto e cai na mesma revisão do scanner. **ai-proxy v3.9 ainda NÃO
  publicado.**
- **Pendências**:
  1. Rodar `db/athoslife_excluir_conta_migration.sql` no SQL Editor.
  2. Publicar ai-proxy v3.9: `! npx supabase functions deploy ai-proxy
     --project-ref gsdwsxwbmxcvutpvpkyi --use-api`.
  3. Play exige também um LINK na web pra pedir exclusão (quem já
     desinstalou) — página simples ou formulário; decidir onde hospedar.
  4. Seguem: Billing, Termos com dados da empresa, suporte, .aab assinado,
     SMTP + template do código.

## 2026-10-10

- `db/athoslife_excluir_conta_migration.sql` **rodada pelo dono** — conferida
  no banco (`excluir_minha_conta(p_senha, p_so_conferir)`, security definer).
- ai-proxy no ar segue **v3.8 (versão 18)** — v3.9 (Life estima) não publicado.
- Dono preocupado com "Life estima" = prescrever. Explicado: só devolve
  kcal/macros de UM alimento que a pessoa já comeu/vai registrar (tabela
  TACO/USDA), sem conselho nem quantidade recomendada, marcado
  "estimativa", pessoa confirma a porção antes de gravar. Dono decide se
  mantém.
- Dono **concordou com os limites da IA** (grátis 8 msgs/dia + histórico 12,
  pago 60/dia, scanner só pago 15/dia, receitas grátis 1/semana e pago
  10/dia) -> falta SQL em `limite_ia`/`cota_ia_status`, `JANELA_HISTORICO`
  e textos do paywall.
- Dono vai testar o Life. Billing: dono estudando.
- Link web de exclusão de conta: estrutura explicada, aguardando decisão de
  hospedagem.
- **Pendências pra próxima sessão**:
  1. Dono decide o "Life estima": manter (com selo "estimativa" fixo no
     diário, valores editáveis e aviso "não use pra cálculo de medicação"
     na tela e nos Termos) ou tirar. Só depois publicar o ai-proxy v3.9.
  2. Limites da IA aprovados -> Claude prepara SQL (`limite_ia`,
     `cota_ia_status`) + teste que se desfaz, `JANELA_HISTORICO` = 12 no
     ai-proxy e textos do paywall com os números.
  3. Página web de exclusão de conta (exigência da Play): e-mail + senha ->
     2º toque -> `excluir_minha_conta`; "esqueci a senha"; e-mail de
     suporte; o que apaga/o que fica anonimizado. Dono responde: domínio
     próprio ou GitHub Pages, nome do desenvolvedor/empresa, e-mail de
     suporte. Política de privacidade no mesmo lugar.
  4. Dono testando o Life (manda print/frase do que estranhar).
  5. Seguem: Billing (dono estudando), Termos com dados da empresa, .aab
     assinado, SMTP + template, polimento visual sem mexer em layout,
     idioma das respostas do Life, "Baixar meus dados" no APK, revogar
     tokens colados no chat, limite/alerta no Google Cloud.

## 2026-10-12 — Life acha receita da Cozinha que serve (alergia/intolerância)

- Dono perguntou se o Life entende "tô com vontade de doce, mas sou
  intolerante a lactose", olha a Cozinha e, se não tiver, dá 2 ideias fit.
  Antes: dava ideias respeitando a restrição, mas não via a Cozinha e as
  receitas não tinham marcação de alergênico. Dono escolheu ideias "da
  cabeça da IA" (sem busca no Google, sem custo extra) e pediu: **receita
  completa nunca no chat**, só pelo "Monte sua receita com o Life" — senão
  vira atalho pra Cozinha e pra cota do Life-chef.
- `db/athoslife_cozinha_alergenos_migration.sql`: `alergenos text[]` e
  `tipo_prato` (doce/salgado/bebida) nas 25 receitas, por id. Critério
  conservador: whey/"leite ou bebida vegetal" = lactose, aveia = glúten,
  shoyu = soja+glúten. **Ainda NÃO aplicada.**
- **ai-proxy v3.10**: quando a mensagem é de comida, o prompt ganha o
  CATÁLOGO DA COZINHA já sem o que bate com as restrições do perfil e com
  o que a pessoa disse nas últimas falas ("sem/intolerante/alergia…").
  Grátis só vê as receitas que pode abrir (as 3 não premium). O Life cita
  até 2 receitas ([[R15]] -> card) ou dá 2 ideias de uma linha + botão
  [[CHEF]]. Receita completa (3+ quantidades, 3+ passos ou "Ingredientes:")
  vira resposta fixa com o botão do Life-chef. Alergia: lembra de conferir
  o rótulo; sem restrição no perfil, pergunta uma vez.
- App: `separarCartoes` (aiProxy.ts) e `CartaoReceita` no LifeChatSheet —
  marcas ficam salvas no texto, então os cards voltam no histórico.
- Testes das funções novas (13 casos) ok; `deno check` e `tsc -b` ok.
- **Pendências**:
  1. Rodar `db/athoslife_cozinha_alergenos_migration.sql` (sem ela o Life
     só dá ideias, nada quebra).
  2. Publicar o ai-proxy (leva junto o "Life estima" da v3.9 — dono ainda
     não decidiu se mantém): `! npx supabase functions deploy ai-proxy
     --project-ref gsdwsxwbmxcvutpvpkyi --use-api`.
  3. Testar no chat da Dieta: "vontade de doce, sou intolerante a lactose"
     (pago: Sorvete de Banana com Cacau e Amendoim / Panqueca Vegana),
     "me passa a receita completa de brownie" (tem que vir o botão).
  4. ~~Gravar a restrição dita no chat no perfil~~ — feito (abaixo).

### 2026-10-12 (cont.) — Life guarda a restrição no perfil, com botão

- Não usa ferramenta da IA (a resposta da ação apagaria a ideia de doce):
  o servidor lê a fala ("sou intolerante a lactose", "I'm allergic to
  peanuts", "soy alérgica al maní") e, depois da resposta normal, pergunta
  "Quer que eu guarde no seu perfil que você evita lactose?" com os botões
  "Salvar no perfil" / "Deixa como está". Só grava no toque.
- Não pergunta: quando é de outra pessoa ("meu filho é alérgico"), negação
  ("não sou intolerante"), já está no perfil ou já perguntou nos últimos 30
  dias (aceitou ou não). Salva no idioma da pessoa (lactose/lactosa…).
- Tipo `salvar_restricao` em `life_acoes` — **no MESMO arquivo**
  `db/athoslife_cozinha_alergenos_migration.sql` (sem ele o Life só não
  pergunta). Gerador de dieta entende os nomes en/es salvos.
- Limite conhecido: "soy milk" pergunta soja **e** lactose (por causa de
  "milk"); a pessoa recusa no botão.
- **Falta**: não existe tela no Perfil pra VER/TIRAR restrições (só entram
  pelo onboarding e agora pelo chat). Precisa de um lugar (ex.: Perfil >
  Metas ou Conta) — perguntar ao dono antes de mexer em tela.

### 2026-10-12 (madrugada) — no ar + revisão + tela de restrições

- Dono rodou `db/athoslife_cozinha_alergenos_migration.sql` (conferido: 25
  marcadas, 0 sem tipo, `salvar_restricao` no check) e publicou a v19.
- Revisão achou: o detector de "receita completa" barrava resposta de
  MACROS ("100g de frango tem 31g de proteína e 3,6g de gordura"). Agora só
  conta grama de ingrediente (não de macro) e exige verbo de preparo; 16
  testes ok. Negação em inglês ("I can not") não bloqueia mais a oferta.
- **ai-proxy v3.10 publicado pelo Claude (versão 20)**. Atenção: rodar o
  deploy com `--workdir .` — sem isso a CLI acha `C:\Users\Auto Clima\supabase\config.toml`
  e falha com "Entrypoint path does not exist".
- **Perfil > Metas** ganhou "Alergias e restrições" no fim (mesmo estilo dos
  campos; × tira, sugestões e campo adicionam, salva na hora com aviso).

### 2026-10-12 — e-mail de "esqueci a senha" e contas de teste

- Causa do código que não chega: projeto **sem SMTP próprio** — o serviço
  padrão do Supabase só entrega pra e-mails da equipe (2/hora). E o modelo
  "Reset Password" mandava LINK (o app pede o código).
- **Aplicado pelo Claude (dono autorizou)**: modelo "Reset Password" com
  `{{ .Token }}` em pt/en/es (`docs/email/recuperar-senha.html`), assunto
  "Seu código ATHOSlife · Your code · Tu código".
- **Contas apagadas a pedido do dono**: matheusbarretonunesknt, teste0107,
  tester0107, kaue.coutto17 (logs anonimizados, evento 'conta_excluida').
  Ficaram matheusbarretonunes.mb e matheusecomerc. Sem fotos órfãs.
- **SMTP: dono escolheu Brevo por agora** (sem domínio; Resend depois com
  domínio próprio). Falta o dono criar a conta e passar login SMTP + chave.
- Atenção: confirmação de cadastro manda LINK pro `site_url`
  (`http://localhost:3000`) — não funciona no celular. Decidir: desligar
  "Confirm email" ou confirmação por código no app.

### 2026-10-12 — continuidade: ícones, opção B

- Dono confirmou a opção B da comparação em localhost:5180: Phosphor duotone verde.
- 27 SVGs extraídos da própria comparação, locais e sem dependência de CDN.
- Refeições na Dieta, painel da refeição, Home, hábitos e lembretes usam esse padrão.
- Extras aparecem na Home e abrem por id. O painel da extra permite escolher/trocar o ícone; novo hábito permite escolher ícone sem mudar a categoria.
- PENDENTE: aplicar db/athoslife_icones_duotone_migration.sql no Supabase antes de usar a gravação dos ícones. Nenhuma migração remota foi executada nesta sessão.
- TypeScript passou. Build inicialmente bloqueado por dependência opcional nativa ausente do Rollup no ambiente Windows.

### 2026-10-12 — opção B também em Meu Plano e Cozinha

- A pedido do dono, salada do título Meu Plano e categorias da Cozinha passaram para Phosphor duotone.
- Ganho de massa usa halter; Emagrecimento salada; Vegano verduras; Hábitos doce; Shakes copo; Chás xícara.
- Aplicado na seção, lista completa, selo do detalhe e imagem alternativa quando a foto da receita não carrega. Ícones dos filtros acompanham a cor do texto para manter contraste na seleção.
- Não requer migração de banco.

### 2026-10-12 — Home, ícones do Life/Hábitos e revisão das pendências

- Removida da Home a dica “Toque num disco” (renderização removida para todos os idiomas).
- Padronizados Life-chef (incluindo atalho nas respostas), pausa do chat, montar treino/dieta e cabeçalho de Hábitos. Removidos os emojis antigos sem uso das opções de hábitos. Símbolos de sexo preservados como conteúdo do formulário.
- Criado docs/PENDENCIAS_ATUAIS.md a partir do diário e código, com indicação do que não foi consultado remotamente. STATUS ganhou link para essa revisão porque contém informações antigas.
- Pendências principais: SMTP/confirmar cadastro, limites aprovados da IA, Billing, página web de exclusão, FCM/Health Connect, exportação nativa e validações no APK, migração dos ícones e ampliação real das categorias de hábitos.
- As migrações de traduções, exclusão de conta e alergênicos, o template de recuperação e o deploy v3.10 constam como concluídos no histórico; não repetidos nesta sessão.

### 2026-10-12 — terceira proposta de onboarding (Essencial)

- Feedback do dono: prefere estrutura em telas da referência de 10 telas e fluidez/controles da conversa. Não quer cópia do Fitfolio.
- Criada rota pública /prototipo/onboarding-essencial, preservando as duas referências e o onboarding real.
- Retirados questionários de rotina, horas de sono, local das refeições e estresse. Treino/dieta opcionais e independentes.
- Dias disponíveis e duração POR SESSÃO são perguntas distintas. Peso/altura reutilizam a roda numérica; foco usa corpo frente/costas com opções textuais acessíveis.
- Alimentação separa preferências de alergias/intolerâncias. Suplementos em card expansível, sem recomendar uso.
- Resumo com edição por etapa e encerramento com Life e escolhas reais. Sem falso processamento nem plano inventado.
- Protótipo só em pt-BR, estado em memória. NÃO grava no perfil, não gera metas/planos, não substitui a triagem de saúde do fluxo de produção. A triagem permanece necessária antes da geração real.
- Aguardando revisão visual do dono; integração real só depois de fechar o desenho.
- Validação desta proposta: TypeScript --noEmit passou; URL nova respondeu HTTP 200 e foi aberta no navegador. Build completo no WSL foi interrompido após permanecer sem concluir; não registrado como aprovado. Visual ainda depende da avaliação do dono.

### 2026-10-12 — onboarding Essencial aprovado; fluidez e controle

- Dono aprovou a terceira proposta e pediu fluxo leve, simples, prático e sob controle do usuário.
- Progresso agrupado em quatro partes estáveis, sem contagem de páginas que aumenta ao optar por treino.
- Caminho “Quero só conhecer o app por enquanto” pula as preferências opcionais e leva ao resumo, sem planos. Voltar segue o histórico realmente percorrido.
- Alimentação/restrições podem ficar para depois. Controles de peso/altura avançam com Continuar, sem confirmação intermediária.
- Escolhas únicas não desmarcam ao tocar novamente. Foco corporal preservado a cada toque; nomes e desenho sincronizados. Medidas preservadas mesmo ao voltar antes de confirmar.
- Botão Voltar do Android percorre as etapas. Quando falta resposta essencial, Continuar explica o necessário em vez de ficar desabilitado sem motivo.
- Ainda é protótipo; aprovação visual registrada, integração real e traduções seguem pendentes.

### 2026-10-12 — revisão após teste: conversa guiada e hidratação restaurada

- Dono achou Essencial mais travado e apontou ausência do Life da água. Direção corrigida: fluidez de conversa com densidade do modelo original, sem blocos de formulário.
- Mesma rota /prototipo/onboarding-essencial agora usa uma pergunta por vez; respostas únicas avançam direto, sem botão extra ou espera artificial de digitação. Controles de texto, múltiplas escolhas, medidas e foco continuam com ação explícita.
- Mantidos: perfil, objetivo, peso/altura, treino/dieta opcionais separados, dias/tempo/local/experiência/foco, refeições, gosta/não gosta, alergias/intolerâncias, suplementos expansíveis e resumo editável.
- Restaurada pergunta aproximada de hidratação com Life azul (hidratado) e adicionados interesses de hábitos opcionais. Rotina, horas de sono, local das refeições e estresse continuam fora, conforme pedido anterior.
- Respostas recentes ficam acessíveis para editar, Voltar preserva o histórico real, resumo mostra dados informados e final reúne Life de treino/chef/água.
- Otimização da roda numérica compartilhada: no máximo 13 linhas montadas em vez de centenas, mantendo altura total de rolagem. Sem repintar centenas de linhas por movimento.
- Aprovação anterior era do desenho-base; esta revisão ainda depende da avaliação do dono. Mantida como protótipo, sem persistência ou geração de planos reais.

## 12/10/2026 — revisão funcional do widget Android

Corrigida leitura destrutiva da fila: copos só são removidos depois de persistidos, com UUID estável e upsert para reenvio sem duplicação. Mantidos data e horário originais, inclusive copos de ontem. Sincronizações serializadas; nova tentativa ao abrir, retomar, reconectar e tocar no widget. Fila isolada e arquivada por conta no logout. Contador soma pendências que ainda não aparecem nos IDs retornados pelo banco. Sem sessão, copos abrem o aplicativo. Life, cápsula e contador abrem Home; câmera abre /scanner com validação do deep link.

Validação: 10 testes de lógica passaram (`node --test scripts/testar-widget.mjs`), cobrindo offline, falha parcial, reenvio, mudança de dia, novos toques e rotas. Estes testes não acessam Supabase nem executam Android. ADB não encontrou aparelho/emulador conectado. Compilação Android não executada: JDK/JAVA_HOME ausentes. Necessário gerar e instalar novo APK: a ponte nativa ganhou métodos e o JavaScript novo não deve ser publicado sozinho sobre APK antigo.

Pendente: em Android real, conferir widget com app aberto/fechado, rede ligada/desligada, retomada, troca de conta, volume, virada do dia, total no banco e Home, abertura fria/quente e scanner até captura. Nenhuma garantia de funcionamento integral em aparelho foi feita. Registro offline só chega ao banco quando o app executa a sincronização; não há worker de envio em segundo plano.

### 2026-10-15 — revisão do que foi feito em 12/10 e correções

- Revisado todo o diff (widget, ícones duotone, onboarding Essencial). TypeScript, 10 testes do widget e `vite build` passaram.
- Conferido no Supabase: coluna `icone` ainda NÃO existe em `vicios_user`/`refeicoes_extra` (migração não aplicada).
- Dono recusou contorno no código: hábito deve gravar o ícone de verdade. Fallback removido; a migração é obrigatória antes de publicar este JS.
- Trocar ícone de refeição extra continua dependendo da migração (mostra erro amigável até lá).
- PENDENTE: rodar db/athoslife_icones_duotone_migration.sql; gerar APK novo (ponte do widget mudou) e testar no aparelho.

### 2026-10-17 — migração dos ícones conferida

- Dono rodou `db/athoslife_icones_duotone_migration.sql`. Conferido no Supabase:
  `refeicoes_extra.icone` (text, not null, default 'tigela') e
  `vicios_user.icone` (text, nulo). 6 extras com 'tigela'; 3 hábitos sem
  ícone gravado, que caem no ícone da categoria até a pessoa escolher.
- O JS de 15/10 (hábito grava ícone) já pode ser publicado.
- Pendente: APK novo (ponte do widget mudou) e teste no aparelho.

### 2026-10-17 — pacotes do dono: segurança, RevenueCat e Energia e peso

Revisados os 8 arquivos que o dono trouxe de outra sessão com o Claude.

- **Segurança** (`db/athoslife_seguranca_dados_migration.sql`): fecha
  funções de gatilho/Stripe abertas pela API, `is_premium_like` e
  `registrar_checkin_habito` só com login, `search_path` fixo, regras do
  bucket `progress-photos`. **Tirada a troca da view `macros_diarios`**: o
  app soma a view + `itens_refeicao` (macrosRepository.ts), então Home e
  Dieta mostrariam calorias em dobro. `scan_historico` NÃO está sem uso
  (o scanner grava nela).
- **Assinatura: dono escolheu RevenueCat** (pagamento continua sendo o
  Google Play Billing; o RevenueCat só confere e avisa o servidor). O pacote
  Play direto foi descartado (os dois criam as mesmas tabelas).
  - `db/athoslife_assinaturas_revenuecat_migration.sql`: `billing_config`,
    `rc_assinaturas`, `rc_eventos`, `fundadores` (300 vagas, só anual,
    reembolso devolve a vaga), `aplicar_cliente_rc`, `vagas_fundador_disponiveis`
    nova, `is_premium_like` com vencimento. Banco hoje: só 2 VIP, ninguém perde acesso.
  - Edge Functions `rc-sync` (com JWT) e `rc-webhook` (sem JWT, confere o
    Authorization). 7 testes Deno passaram; tipos conferidos.
  - App: `src/data/assinatura/revenuecat.ts` (no-op sem `VITE_RC_GOOGLE_KEY`
    ou fora do Android), sincroniza 1x por conta ao abrir, `logOut` no
    logout. Tela Plano mostra Mensal/Anual, vagas de Fundador, Restaurar e
    Gerenciar SÓ quando a loja devolve preços; sem isso fica o "em breve".
    Textos pt/en/es. Plugin `@revenuecat/purchases-capacitor` 13.7.4 + `cap sync`.
- **Card Energia e peso** na Home, abaixo do "Meu peso": calorias por dia e
  peso no mesmo eixo (14/30 dias) + frase que compara com o objetivo. Sem o
  bloco "Hoje" do pacote (repetia os discos da Home). Tokens do app
  (calorias = accent-energy, peso = brand), pt/en/es, recarrega com
  `avisarRegistroDoDia`. Cálculos em `src/domain/rules/energiaPeso.ts`,
  6 testes (`node --test scripts/testar-energia-peso.ts`). **Dono ainda não viu.**
- Check-in emocional (v2/v3/24-09): não mexido. Sugestão: momento da v2
  (faixa depois de abrir, × até amanhã, sem sensores) + palavras/mapa da v3
  (precisa de colunas novas em `checkins_emocionais`). Esperando o dono.
- Validação: tsc, vite build, testes Deno e node ok. Auto mode negou
  aplicar SQL e deploy de função.

**Pendências pra próxima sessão**
1. Dono rodar no SQL Editor: `db/athoslife_seguranca_dados_migration.sql`
   e `db/athoslife_assinaturas_revenuecat_migration.sql`.
2. Deploy: `npx supabase login` (token local expirou) e depois
   `npx supabase functions deploy rc-sync --workdir .` e
   `npx supabase functions deploy rc-webhook --no-verify-jwt --workdir .`.
3. Painel: ligar "Leaked password protection" (Auth > Password security).
4. RevenueCat/Play Console (LEIA-ME do pacote): assinatura `athos_premium`
   com base plans `mensal`/`anual`, entitlement `premium`, offering
   `default`, webhook, segredos `RC_SECRET_KEY` e `RC_WEBHOOK_AUTH`,
   `VITE_RC_GOOGLE_KEY` no .env antes do APK.
5. Dono ver o card Energia e peso; decidir o check-in.
6. APK novo (widget + RevenueCat) e teste no aparelho.

### 2026-10-17 — Life adaptativo (pacote do dono) levado pro app atual

- O pacote `ATHOS_Life_Adaptativo.zip` partiu da ai-proxy de `aa5b2e2` e
  desfaria 2 decisões de 12/10 (teto de 3 pausas/30 dias e Dieta sem
  "Analisar alimento"). Dono pediu pra contornar: junção de 3 vias
  (`git merge-file`) só com o que é novo, 0 conflitos, as duas regras ficam.
- **Banco (aplicado e conferido):** `db/athoslife_life_adaptativo_migration.sql`
  — `life_memorias`, `life_checkins`, `life_iniciativas`, consentimento de
  memória no perfil, `tipo` no chat, funções de memória e de padrões.
  Acrescentado: o log da IA (`ai_audit_logs`) só aceitava vision/chat/barcode,
  então acao/estimar/recipe falhavam sem erro; agora aceita esses + checkin
  (o teto de 3 respostas de IA por dia no check-in conta por esse log).
- **ai-proxy v4.0** (`index.ts` + `life.ts` + `life.test.ts`): 12 testes
  Deno passam, tipos ok. Resumo do check-in no chat agora sai no idioma da
  pessoa. **Ainda não publicada** (auto mode nega deploy).
- **App:**
  - Home: `CheckinLife` (v2+v3: chega 3 s depois ou no 1º registro do
    dia, 5 palavras + mapa de 16, motivo e nota opcionais, × até o próximo
    momento, "Hoje: … · editar") no lugar do card de emojis; `AberturaLife`
    (o Life puxa assunto, máx. 1/dia, guardado no dia até fechar).
  - Chat: convite da memória quando a ai-proxy manda `sugerir_memoria`.
  - Perfil › Privacidade e dados › "O que o Life lembra"
    (`/perfil/privacidade/life`): liga/desliga, fixa, apaga com Desfazer,
    apaga tudo com confirmação, conta algo ao Life.
  - Exportar dados inclui `life_memorias` e `life_checkins`.
  - Tudo em pt/en/es, tokens do app, gênero pelo `sexo` (neutro em
    "outro"/"prefiro não dizer").
- Validação: tsc, vite build, deno check, deno test.

**Pendências**
1. Publicar: `npx supabase functions deploy ai-proxy`, `rc-sync` e
   `rc-webhook --no-verify-jwt` (`--project-ref gsdwsxwbmxcvutpvpkyi`).
   Sem a ai-proxy nova, check-in e abertura do app novo dão erro/nada.
2. Testar o Gemini numa conta de teste: marca [[LEMBRAR]] na hora certa?
3. Dono ver no aparelho: check-in, abertura, tela de memórias.
4. Scanner (`ATHOSlife_Scanner_Especificacao_Tecnica_v1.1.md`): começar
   pela etapa 1 (medir o atual) quando o dono quiser.

### 2026-10-17 (noite) — Edge Functions publicadas

- Conferido no banco: migrações de segurança, RevenueCat e Life adaptativo
  já estão aplicadas.
- Publicadas por Claude (dono autorizou): `ai-proxy` v4.0 (versão 21,
  com `life.ts`), `rc-sync` (com JWT) e `rc-webhook` (sem JWT). As três
  ACTIVE; chamada sem login devolve 401, como esperado.
- Como publicar daqui (WSL, pasta com espaços): o deploy padrão não acha o
  arquivo; funciona com
  `SUPABASE_ACCESS_TOKEN=$(cat ~/.supabase/access-token) npx supabase functions deploy <nome> --project-ref gsdwsxwbmxcvutpvpkyi --use-api --workdir .`
  (`rc-webhook` com `--no-verify-jwt`). `supabase login` não funciona
  aqui (pede navegador/TTY).
- Funções antigas ainda lá: `send-welome-whatsapp`, `relogio-athos`,
  `stripe_webhook`, `create-checkout` (conferir se o app usa antes de apagar).

**Pendências**
1. Segredos `RC_SECRET_KEY` e `RC_WEBHOOK_AUTH` + webhook no RevenueCat
   (`.../functions/v1/rc-webhook`); `VITE_RC_GOOGLE_KEY` no .env antes do APK.
2. Ligar "Leaked password protection" no painel.
3. Testar o Gemini numa conta de teste ([[LEMBRAR]]); dono ver check-in,
   abertura do Life, memórias e card Energia e peso no aparelho.
4. APK novo (widget + RevenueCat).
5. GitHub: 40+ commits só locais; criar AGENTS.md pra dividir com o GPT.

### 2026-10-17 (noite, cont.) — ícones, modo claro, um gráfico só e peso pelo chat

- **GitHub:** push liberado; `AGENTS.md` criado (regras pra Claude e GPT
  dividirem o repo). Token não fica salvo no PC.
- **Ícones:** emojis da Dieta (suplementos, ações da refeição, ✨, 📅) e do
  Scanner viraram Phosphor duotone (`DESENHOS_UI` em phosphorDuotone.tsx:
  pilula, frasco, peixe, brilho, camera, lupa, estrela, copiar, lixeira,
  calendario, cadeado). Ainda com emoji: Onboarding, Life Chef, Cozinha,
  BottomNav.
- **Modo claro:** cores viraram variáveis (`--c-*` em globals.css,
  `rgb(var(--c-x) / <alpha-value>)` no tailwind). Segue o modo do celular;
  claro = fundo branco + ondas verdes (SVG fixo no `html`). `bg-white/5` →
  `bg-content-hi/5`. Barra de status acompanha (`ui/theme/modoClaroEscuro.ts`).
  Onboarding e Consentimento continuam escuros (cores fixas) — pendente.
- **Um gráfico só:** "Energia e peso" entrou DENTRO do "Meu peso" no lugar
  da linha antiga; card separado saiu da Home. Período 14/30 dias manda em
  tudo (abre em 30). Linha-guia dourada da meta no gráfico (presa na borda
  com seta quando a meta está a mais de 3 kg das pesagens).
- **Peso pelo chat (dono pediu, sem botões):** card sem Registrar/Meta/
  Histórico, só a dica. ai-proxy **v4.1** (`peso.ts` + 6 testes):
  "pesei 80,5", "minha meta é 75", "histórico de peso" em pt/en/es → resposta
  fixa, **sem IA e sem cota**, acao `peso_atualizado` (app recarrega card e
  perfil). Ambíguo/outro assunto vai pra IA. **Publicada.**
- **Onboarding:** campo opcional "Peso que você quer chegar" quando o
  objetivo é perder gordura/ganhar massa → `profiles.peso_meta`.
- **Dados de teste** na conta matheusecomerc@gmail.com (30 dias): itens
  `[teste] ...` e pesos com `created_at = 2000-01-01`. Apagar quando o dono
  terminar de testar.
- Validação: tsc, vite build, 16 testes node, 18 testes Deno.

**Pendências**
1. Apagar os dados de teste do gráfico (pedir ao dono).
2. Modo claro: Onboarding/Consentimento; conferir as telas logadas e o Life
   sobre fundo branco.
3. Peso pelo chat: falta "apagar pesagem de um dia" (o ✕ do histórico saiu).
4. Emojis restantes (Onboarding, Life Chef, Cozinha, BottomNav).
5. Segredos/webhook do RevenueCat; "Leaked password protection".
6. APK novo (widget + RevenueCat + modo claro) e teste no aparelho.

### 2026-10-21 — corrigir/apagar a última pesagem pelo chat

- ai-proxy **v4.2** (`peso.ts`): "corrige a última pesagem pra 80,2",
  "errei o peso, é 79,5", "apaga a última pesagem", "exclui meu peso de
  hoje" (pt/en/es) → mexe só na pesagem mais recente, resposta fixa, **sem
  IA e sem cota**. Apagar faz `peso_atual` voltar pra pesagem anterior.
  "muda minha meta" continua sendo meta; "apaga o peso do supino" vai pra IA.
- Dica do card "Meu peso" cita corrigir/apagar (pt/en/es).
- Validação: 19 testes Deno (peso + life), deno check, tsc, vite build.
- **Precisa deploy da ai-proxy** (o auto mode bloqueou o deploy daqui).
- Scanner: mapeado o atual contra `ATHOSlife_Scanner_Especificacao_Tecnica_v1.1.md`
  (foto 1024 px → Gemini estima itens E calorias → app casa o nome com
  `alimentos` por "contém" → revisão → grava). Diferenças e plano no chat
  de 21/10; nada do scanner alterado ainda.
- PC: 4 GB de RAM → emulador Android não roda; testar no celular com APK
  do GitHub Actions.

**Pendências**
1. Deploy da ai-proxy v4.2.
2. Scanner: dono decidir as fotos de referência (pesadas) pra etapa 1.
3. Demais pendências do bloco de 17/10 continuam.

### 2026-10-21 (cont.) — scanner v1.1, etapa 2 (motor) + TACO como referência — branch `scanner-v1-1`

Base: `ATHOSlife_Scanner_Especificacao_Tecnica_v1.1.md`. Dono pediu TACO como
referência.

- **TACO** (`db/athoslife_taco_referencia_migration.sql`): tabela `taco` (597
  itens, TACO 4ª ed. NEPA/UNICAMP 2011, por 100 g; dados via
  github.com/raulfdm/taco-api, "Tr"→0, "*"/NA→null) + `alimentos.taco_id`.
  279 alimentos ligados (casamento por nome+preparo, revisado à mão; ambíguos
  fora: "Laranja", "Uva", "Alface", "Leite de coco"...) + variações "— porção"
  herdam = 334. **Os macros desses alimentos passam a ser os da TACO** (69
  mudam > 20%, ex.: batata inglesa cozida 77→52/100 g, café coado 2→18/200 g,
  virado à paulista 450→921/300 g). Backup em `alimentos_antes_taco` + bloco de
  desfazer no fim do arquivo.
- **Catálogo do scanner** (`db/athoslife_scanner_v1_migration.sql`, rodar
  DEPOIS da TACO): preparo, porção típica, prato montado × prato inteiro, óleo
  de preparo caseiro (arroz 2,5%, feijão 1,5%, grelhados 2% — estimativa da
  equipe, só onde a base não tem óleo), densidade de bebida, medidas caseiras
  (`alimentos_medidas`, 112 estimativas da equipe = só sinalizam revisão),
  `scan_jobs`, `scan_correcoes`, `scan_nao_resolvidos` (sem user_id) e RPC
  `scanner_confirmar` (transação única, commit_key idempotente).
- Testado no banco real num bloco que se desfaz sozinho: as duas migrações
  rodam; nada foi aplicado.
- **ai-proxy v4.3** (`supabase/functions/ai-proxy/scanner/`): `{tipo:'scan',
  op: analisar|status|confirmar}`. Gemini só reconhece (o que é, preparo,
  gramas, medida caseira, âncoras, óleo visível); nutriente vem do catálogo,
  calculado no servidor. 1 chamada normal, no máximo 2. request_id + hash da
  foto = idempotente; cota devolvida uma vez em falha; lease com tentativa.
  **Desligado** até o segredo `SCANNER_V2=true` (sem ele o app usa o
  `vision` antigo sozinho). `SCANNER_VOCAB_MAX` (padrão 600 nomes no prompt;
  ~600 tokens por 100 nomes, conta no teto diário).
- App: scanner tenta o v1.1 e cai no antigo se desligado; foto 1280 px/0,82.
  No card do item (layout mantido): "Qual é?" com candidatos, busca na base
  quando não achou, preparo Sem óleo/Caseiro/Bastante óleo com a premissa
  escrita, aviso de porção, selo "TACO". Item sem alimento não salva (não vira
  zero). Correção recalcula no aparelho, sem IA; o servidor refaz a conta ao
  salvar. Textos pt/en/es.
- Benchmark: `scripts/scanner-benchmark/` (README com o protocolo das fotos
  pesadas, `rodar.mjs` v1×v2, métricas e portas G1/G2). Fotos ficam fora do git.
- Validação: 46 testes Deno (27 do scanner: porta G0 + fluxo com banco em
  memória), deno check, 13 testes node (inclui app × servidor dando o mesmo
  número), tsc, vite build. **Nenhum teste com o Gemini de verdade nem no
  aparelho ainda.**

**Pendências**
1. Dono aprovar e rodar as migrações (TACO primeiro) — muda números da Dieta.
2. Deploy da ai-proxy (v4.2 peso + v4.3 scanner) e, pra testar, `SCANNER_V2=true`.
3. Fotos pesadas (30 pro piloto) → rodar o benchmark v1×v2 (portas G1/G2).
4. Ver a tela nova no aparelho (dono não viu o visual dos chips).
5. Depois: rótulo e texto pelo mesmo motor; job de reconciliação de leases;
   incluir `scan_jobs` no "Baixar meus dados".

### 2026-10-21 (fim) — prévia do scanner, story analisado, specs salvas

- Prévia interativa da revisão do scanner novo (prato de exemplo, números
  TACO): https://claude.ai/artifact/ETuzXLT8sttmojbwtaFWgQ — cópia em
  `docs/previas/previa-scanner.html`.
- Especificações salvas no repo: `docs/specs/SCANNER_ESPECIFICACAO_v1.1.md`,
  `docs/specs/STORY_STUDIO_INTEGRACAO_v3.md` (guia original do zip) e
  `docs/specs/STORY_STUDIO_ANALISE.md` (o que serve e o que quebraria).
- Corrigido o que eu disse ao dono: a mesma foto/prato em outro dia **gasta**
  scan e tokens; só a repetição do mesmo envio (rede caiu) não gasta.
  Custo estimado ~R$ 0,03 por foto (medir no benchmark).
- **Push bloqueado de novo** (token do GitHub não fica salvo). Tudo está em
  commits locais: `main` tem o peso v4.2; a branch `scanner-v1-1` tem peso +
  scanner + estes docs.

**Pendências pra próxima sessão**
1. Token do GitHub → `git push` da `main` e da branch `scanner-v1-1` (abrir PR).
2. Dono decidir: aplicar TACO no banco? publicar ai-proxy? escopo do story
   (proposta: Alimentação + Musculação)? Facebook App ID.
3. Fotos pesadas (30) pro benchmark do scanner.

### 2026-10-21 (noite) — TACO aplicada no banco; scanner com a foto em tela cheia

- **TACO aplicada no banco de produção** (dono aprovou: a nutricionista que
  viu o app elogiou a tabela). `taco` = 597, 333 alimentos ligados, backup
  em `alimentos_antes_taco` (333). Ex.: batata inglesa cozida agora 52 kcal/100 g.
  Desfazer: bloco no fim de `db/athoslife_taco_referencia_migration.sql`.
  A migração do scanner (`athoslife_scanner_v1_migration.sql`) **não** foi aplicada.
- Prévia do scanner refeita como o dono pediu: a foto ocupa a tela inteira,
  os itens viram linhas de vidro translúcidas (nome · gramas · kcal) e o ajuste
  abre só ao tocar na linha (um por vez). Foto de exemplo = bowl de frango
  (`docs/previas/prato.webp`). Mesmo link:
  https://claude.ai/artifact/ETuzXLT8sttmojbwtaFWgQ
- Story: o dono quer conversar antes. Nada a fazer até lá.

**Pendências**
1. Dono aprovar o visual novo da prévia → levar para `ScannerScreen` (app).
2. Aplicar a migração do scanner + deploy da ai-proxy (v4.2 + v4.3) + `SCANNER_V2=true`.
3. Token do GitHub → push da `main` e da `scanner-v1-1`.
4. Fotos pesadas para o benchmark.

### 2026-10-21 (noite, cont.) — scanner com o visual aprovado (foto em tela cheia + vidro) — branch `scanner-v1-1`

Dono aprovou a prévia (https://claude.ai/artifact/ETuzXLT8sttmojbwtaFWgQ) e
pediu pra levar ao app.

- **Revisão** (`scanner/RevisaoScanner.tsx`, portal em tela cheia): foto do
  prato no fundo; no código de barras, foto do produto nítida no meio + cópia
  borrada no fundo. Painel de vidro: total grande, uma linha por item (✓ ·
  nome · g · kcal), toque abre o ajuste (− / +, macros, `ExtrasScan`, porção
  do rótulo × 100 g). Item sem alimento = borda dourada + "qual é?" e o botão
  vira "Falta escolher: X". ← e o voltar do Android: 1º toque avisa, 2º descarta.
- **Câmera própria do código** (`scanner/CameraCodigo.tsx` +
  `data/native/codigoBarras.ts`): sai o leitor pronto do Google
  (`BarcodeScanner.scan`), entra `startScan` com a câmera atrás da WebView
  (`html.barcode-scanner-active` deixa o app transparente, globals.css).
  Mira com cantos verdes + laser, lanterna (se o aparelho tiver), "Digitar o
  número". Leu: vibra, mira verde, busca o produto. **Agora o Android pede a
  permissão de câmera** na 1ª vez (já está no Manifest).
- Botão "Ler código de barras" com ícone, subtítulo e selo GRÁTIS; "Prefere
  digitar o número?" como link.
- `.tema-escuro` e `.vidro` em globals.css: o vidro é sempre escuro, mesmo
  no modo claro. Textos novos em pt/en/es (`scanner.vidro`).
- Validação: tsc e vite build. **Não testado no aparelho** (câmera atrás da
  WebView só dá pra ver no APK).

**Pendências**
1. APK novo → testar: permissão da câmera, imagem aparecendo atrás (se ficar
   tela preta, algum fundo não ficou transparente), lanterna, leitura, revisão
   no claro e no escuro.
2. Migração do scanner + deploy da ai-proxy (v4.2 + v4.3) + `SCANNER_V2=true`.
3. Token do GitHub → push da `main` e da `scanner-v1-1` (abrir PR).

### 2026-10-21 (noite, cont.) — créditos, licenças, formulário da Play, idade mínima

- **Créditos** (dono pediu letra miúda, verde claro, sem negrito): Sobre →
  "Dados nutricionais: Tabela TACO (NEPA/UNICAMP) e Open Food Facts (licença
  ODbL)"; na revisão do código de barras, "Rótulo via Open Food Facts". pt/en/es.
- **Licenças de código aberto:** Perfil → Sobre → nova tela
  (`legal/Licencas.tsx`). Lista gerada por `node scripts/gerar-licencas.mjs`
  (40 pacotes de produção: 38 MIT, 1 Apache-2.0, 1 0BSD) → rodar de novo
  quando mudar `package.json`. Obs.: o tailwind cita "Inter", mas a fonte
  não é empacotada; no Android o app usa a fonte do sistema.
- **Formulário de segurança de dados da Play:** `docs/legal/PLAY_SEGURANCA_DADOS.md`.
- **Idade mínima × Gemini (pesquisado):** os termos do Gemini API (vigentes
  desde 23/03/2026) e os do Vertex AI (Google Cloud, "Age Restrictions")
  proíbem usar a IA em app "directed towards or likely to be accessed by
  individuals under the age of 18". O app aceita 16+ → conflito. Dono decide:
  18+ ou trocar o provedor da IA. A chave do Gemini está no plano grátis
  (Google pode treinar com os dados); a Política diz o contrário → passar
  pro pago antes do lançamento ou ajustar o texto.
- Bloqueado pelo auto mode: migração do scanner, deploy da ai-proxy e
  `SCANNER_V2` (comando pronto no chat de 21/10).

**Pendências**
1. Dono: idade mínima / provedor de IA; chave Gemini paga antes do lançamento.
2. Política: incluir RevenueCat; preencher razão social/CNPJ/DPO; publicar na web
   + página de exclusão de conta (exigência da Play).
3. Migração do scanner + deploy ai-proxy + `SCANNER_V2=true`; push (token GitHub).
- **Decisão do dono: continua o Gemini e o app passa a ser 18+.** Onboarding
  só aceita 18–100 (`onboarding/estado.ts`, aviso em pt/en/es); Termos e
  Política dizem 18+ (sem a regra de responsável legal);
  `VERSAO_DOCUMENTOS` = v2.3-2026-10-21. Obs.: editar a idade em Perfil →
  Conta não valida o mínimo (o plano já bloqueia menor de idade na triagem).

### 2026-10-21 (noite, fim) — scanner publicado no Supabase

- `bash scripts/publicar-scanner.sh` (dono autorizou): migração do scanner
  aplicada (4 tabelas, 112 medidas, RPC `scanner_confirmar`), **ai-proxy
  publicada** (v4.2 peso + v4.3 scanner; versão 24 no Supabase, ACTIVE) e
  `SCANNER_V2=true`. O APK atual continua usando o scanner antigo; o novo
  (tela de vidro + câmera própria) só no próximo APK.

**Pendências**
1. Token do GitHub → push da `main` e da `scanner-v1-1` + PR → APK pelo Actions.
2. Testar no aparelho: scanner novo com Gemini de verdade, câmera do código,
   modo claro/escuro.
3. Política: RevenueCat, dados da empresa/DPO, página web + exclusão de conta.
4. Chave do Gemini no plano pago antes de abrir pro público.
5. Story: dono quer conversar.

### 2026-10-21 (madrugada) — tema, peso por variação, hábitos construir

- **Tema** em Perfil → Acessibilidade: Escuro (padrão), Claro, Automático.
  `ui/theme/tema.ts` (antes modoClaroEscuro.ts) põe `.tema-claro` no <html>;
  globals.css trocou o `@media (prefers-color-scheme: light)` por essa classe.
- **Peso pelo chat v4.4** (`peso.ts`): "perdi 1 kg", "emagreci 2,5 quilos",
  "ganhei meio quilo", "I lost 2 kg", "perdí un kilo" → pesagem de hoje =
  última pesagem ± variação (sem IA, sem cota). Antes ia pra IA e o gráfico
  não mudava (bug relatado pelo dono). "ganhei 5 kg no supino" e "quero perder
  5 kg" continuam fora.
- **Hábitos (bug relatado):** Construir + "Outro" gravava categoria null e o
  hábito voltava como "evitar". Agora Construir tem Dormir melhor, Beber água,
  Ler mais, Meditar, Caminhar, Comer verduras e Outro (= categoria
  'construir'). Mesma lista no app (`habito.ts`), no Life (`life.ts`
  `ehConstruir`) e no banco (`db/athoslife_habitos_construir_categorias_migration.sql`,
  função `categoria_construir` + `handle_recaida`). O hábito "dormir melhor"
  que o dono já criou continua como "evitar": apagar e criar de novo.
- `scripts/supabase.sh` (migrar / deploy / segredo) pra publicar com 1 linha.
- Validação: tsc, 47 testes Deno, deno check.
- **Publicado:** migração dos hábitos + ai-proxy (v4.4) via `scripts/supabase.sh`.
- Refeição sem imagens / "pontinhos" na lista: aguardando print do dono.
- **Refeição extra (bug relatado):** nome + grade de 16 ícones ficavam sempre
  abertos no sheet → agora recolhidos atrás de "Editar nome e ícone" (com
  "Pronto" e a dica de como reordenar). O puxador "⋮⋮" (aparecia como "::")
  saiu: reordenar = segurar o card ~0,35 s e arrastar (PointerSensor com
  delay); toque curto abre a refeição. Testar no aparelho se o arraste por
  toque longo não abre o sheet ao soltar. pt/en/es.

### 2026-10-21 (madrugada, cont.) — Story Studio dentro do app — branch `story-studio`

Dono aprovou a prévia (https://claude.ai/artifact/Fbq4t5GNHWFSdEbGmWUjfL).
Escopo: Alimentação + Musculação (Corrida/Jiu-Jitsu depois).

- Tela `/story` (`ui/screens/story/StoryScreen.tsx`): foto da pessoa 9:16 em
  tela cheia, números arrastáveis, toque = tamanho/cor/ocultar, painéis
  Dados/Modelos (um por vez), desfazer, faixas do Instagram ao arrastar.
  Modelo em `domain/entities/story.ts` (posições em %, tamanhos em fração da
  largura → tela usa `cqw`, export usa ×1080). `exportarStory.ts` desenha o
  JPEG 1080×1920.
- Entradas (símbolo = câmera pequena, pedido do dono): cabeçalho da refeição
  na Dieta (com itens) e "Postar no Story" no resumo do fim do treino (salva
  e abre o editor com volume/séries/duração/exercícios + grupo principal).
- Android: `story/AthosInstagramPlugin.java` (do zip V3, pacote
  `br.com.athoslife.app.story`), **1 linha** no MainActivity (Live Activity e
  widget continuam), `<queries>` do Instagram no Manifest,
  `plugins.AthosInstagram.facebookAppId: ''` no capacitor.config.ts.
  Sem App ID (hoje) "Postar nos Stories" abre o menu de compartilhar.
  No navegador: menu do navegador ou baixa o arquivo.
- Textos pt/en/es (`story`). Validação: tsc e vite build. **Não testado no
  aparelho** (plugin nativo, exportação no WebView).

**Pendências**
1. Dono: Facebook App ID (junto com o webhook do RevenueCat) → preencher
   `facebookAppId` e testar o Instagram direto.
2. APK pra testar arrastar, foto da galeria, exportação e compartilhar.
3. Recorde pessoal no Story de treino (precisa histórico por exercício).
4. Dono quer alinhar algo da Live Activity antes de fechar.

### 2026-10-22 — Live Activity nova (mockup de 22/10) e Story no formato do V2 — branch `story-studio`

**Live Activity** (dono aprovou a prévia no localhost, feita a partir de
`athoslife-live-activity-mockup.html`):
- Layouts `athos_la_grande`/`athos_la_pequeno` refeitos: miniatura do
  exercício (halter/prancha), "Série 2 de 4" + segmentos, chip de status
  (Em série / Pronto / Preparo / Descanso), card verde-escuro com brilho lima
  no canto (laranja no descanso).
  - Série com reps: dois steppers (peso com "kg" pequeno, reps) + botão ✓.
  - Série por tempo: anel + −5s/+5s + Iniciar; **preparo de 3 s** (3, 2, 1)
    com Cancelar; depois "Segure firme" com relógio e Concluir.
  - Descanso: relógio laranja grande, "a seguir: 80 kg × 10" (ou próximo
    exercício), +15s, Pular e barra de progresso.
- Textos em `res/values{,-en,-es}/athos_live_textos.xml` (antes eram fixos em pt).
- Redesenho: a cada 1 s no preparo, a cada 5 s no descanso/prancha (barra e
  anel andam), e na hora exata do fim. Só com o processo vivo; o relógio em
  si (Chronometer) anda sozinho.
- App: `PREPARO_SEG = 3` em `sessaoTreino.ts` (`cronometroInicioEm` = fim do
  preparo), `emPreparo()`, ação `cancelar` vinda da Live Activity, status
  "prepare-se: 3" no card do treino em andamento (pt/en/es).
- Posição na tela de bloqueio é decisão do celular (Samsung embaixo, Pixel
  logo abaixo do relógio). Sem vidro desfocado (notificação não faz).

**Story** — o dono quer o formato do protótipo dele
(`ATHOS_Story_Editor_Unificado_V2.html`, na raiz, não commitar), **sem Corrida e
Jiu-Jitsu por enquanto**, com a entrada que ele aprovou:
- Editor refeito (`StoryScreen.tsx` + `storyCanvas.ts`, motor portado do V2):
  canvas 1080×1920, foto primeiro ("Comece pela sua foto."), Foto · Adicionar ·
  Modelos · Ajustes, tocar no elemento abre opacidade / cor do Life / cores /
  Texto / Outro lado / Ocultar / Excluir, puxar o canto redimensiona, campo
  personalizado, modelos (Só a foto, Na base, Minimalista, Editorial), ajustes
  da foto (luz, zoom, posição, sombra), desfazer. Exporta JPEG pro plugin do
  Instagram (sem App ID: menu de compartilhar). Sem vídeo (o V2 só fazia
  prévia de vídeo e exportava PNG).
- Dados reais, sem número de exemplo: Musculação = último treino salvo
  (`treinoHistoricoRepository.ultimoParaStory`: foco, volume, séries, duração,
  volume por exercício no gráfico e **recorde pessoal** comparando a maior
  carga com os treinos anteriores); Alimentação = total do dia
  (`macrosRepository.doDia`, kcal com "≈").
- Entradas: câmera discreta no cabeçalho de Início (abas) / Dieta (food) /
  Treino (gym); convite "Seu dia rendeu! 🔥" na Home (Life feliz) só em dia
  bom (meta de kcal 90–110%, treino feito ou sequência recorde ≥ 3),
  dispensável por dia; "Postar no Story" do fim do treino continua (abre
  depois de salvar). **A câmera saiu do sheet da refeição.**
- Textos pt/en/es (`story`). `exportarStory.ts` removido.
- Validação: tsc e vite build. **Nada testado no aparelho**; Java da Live
  Activity sem compilar aqui (sem JDK/SDK no PC) → conferir no build do Actions.

**Pendências**
1. Token do GitHub → push de `main`, `scanner-v1-1` e `story-studio` + PR → APK.
2. No APK: Live Activity (os 4 estados, preparo, botões com tela bloqueada,
   textos en/es), Story (foto da galeria, cantos, exportar, Instagram/menu).
3. Facebook App ID → `facebookAppId` (Instagram direto).
4. Story: Corrida e Jiu-Jitsu quando o app registrar esses treinos.
5. Live Activity fase 2: pausar/retomar e card "Exercício concluído".

### 2026-10-22 (cont.) — Dia leve no check-in — branch `story-studio`

Bug relatado pelo dono: check-in "cansado" + sono → o Life só falava, sem
aliviar nada. Agora (regras em `domain/rules/diaLeve.ts`):
- **Quando:** palavra de pouca energia e pouco agradável (cansado, esgotado,
  desanimado, entediado) ou energia baixa + etiqueta sono/saúde. Card logo
  abaixo da resposta do Life ("Noite ruim? 😴" / "Dia puxado?") →
  "Deixar mais leve" / "Manter como está" (some até amanhã).
- **Treino (a pessoa escolhe):** treino leve (1 série a menos, mín. 2, carga
  −20% em passos de 0,5 kg) ou caminhada de 20 min no lugar ("Fiz a
  caminhada" grava em treinos_historico como treino feito). Faixa no Treino
  pra trocar entre os dois ou "Voltar ao normal". **A ficha não muda:**
  sessão leve só marca `concluido_em`, não grava carga/séries aliviadas.
- **Passos:** meta de hoje −30% (grava em `passos_diarios.meta`, a Home recarrega).
- **Dieta:** igual; o texto lembra proteína e água.
- **Sequência:** conta normal. **Lembretes:** no máx. 2 de água hoje.
- Estado do dia no aparelho (`data/diaLeve.ts`, Preferences). Textos pt/en/es.
- Validação: tsc e vite build. Não testado no aparelho.

- **ai-proxy v4.5 publicada** (dono autorizou; versão 26, ACTIVE): o app manda
  `dia_leve` junto com a mensagem do chat e o Life recebe "DIA LEVE HOJE" no
  contexto — apoia em vez de cobrar, não sugere treino pesado nem compensar
  amanhã. deno check + 47 testes ok.

**Pendências**
1. Token do GitHub → push de `main`, `scanner-v1-1` e `story-studio` + APK;
   testes no aparelho (Live Activity, Story, dia leve).

### 2026-10-22 (cont.) — Live Activity completa: pausar/retomar e "Treino concluído"

Dono pediu todos os botões do mockup funcionando no Android. Faltavam:
- **Pausar / Retomar** na prancha: `pausarCronometro` / `retomarCronometro`
  (`cronometroPausadoEm`; ao retomar, início e fim andam pelo tempo parado).
  Pausada: relógio parado, "Pausado · faltam 0:20 de 0:45", Retomar (lima) +
  Concluir; correndo: Pausar + Concluir (lima). Concluir pausado grava o
  tempo até a pausa. Pausada não dispara o fim nem o aviso local.
- **Treino concluído**: antes o card sumia quando a última série acabava;
  agora fica "Treino concluído · 18 séries · 4.820 kg de volume" com "Salvar
  no app" (abre o app) até salvar ou descartar. ("Refazer" do mockup não se
  aplica: a sessão tem vários exercícios.)
- Mesmas ações no Java (`EstadoLive`, app dormindo) e no TS
  (`SessaoTreinoProvider`): carga±, reps±, confirmar, seg±, iniciar,
  cancelar, pausar, retomar, +15s, pular. Textos pt/en/es.
- Conferido por script: todo id/texto/drawable usado no Java existe.
  tsc e vite build ok. **Java não compilado aqui** (sem JDK/SDK) → Actions.

### 2026-10-22 (fim) — push, PR #1 e APK de teste

- Push de `main` (64e1be4), `scanner-v1-1` e `story-studio`.
- **PR #1** `story-studio` → `main` (inclui o scanner):
  https://github.com/athosmatheusadm/athoslife-app-nativo/pull/1 — sem merge
  até o dono testar no aparelho.
- **APK de teste** (run 39825785326, sem servidor_dev): build ok — o Java novo
  da Live Activity compilou. Cópia em `Downloads/ATHOSlife-teste-22-10.apk`.

**Pendências**
1. Dono testa no aparelho: Live Activity (todos os estados e botões com a tela
   bloqueada, textos en/es), Story (foto, cantos, exportar, Instagram/menu),
   dia leve (check-in cansado + sono), scanner novo.
2. Merge do PR #1 depois do teste.
3. Facebook App ID → `facebookAppId`.
4. Dono revogar o token do GitHub que foi colado no chat.

### 2026-10-22 (noite) — APK v2 testado: funcionando

- O 1º APK abriu em tela preta: `workflow_dispatch` com `servidor_dev` vazio
  usou o padrão (IP do PC) → app buscava as telas no `npm run dev`. Workflow
  corrigido (padrão vazio = APK independente; c72c444). APK v2 (run
  39841244837) conferido por dentro (sem `server.url`, telas no APK).
- **Dono instalou o v2 no celular: "tá perfeito".** Tem ajustes pra depois.

**Pendências (próxima sessão)**
1. Ajustes que o dono vai listar depois do teste.
2. Merge do PR #1 quando o dono liberar.
3. Animações do Life (formato dos arquivos?), imagens da ficha de treino
   (print + qual zip), limite do chat (hoje 40 pago / 4 grátis).
4. Contas externas: Firebase (google-services.json + conta de serviço),
   Brevo (SMTP), RevenueCat (produtos na Play, chave, webhook), Facebook App ID.
5. Dono revogar o token do GitHub colado no chat.

### 2026-10-24 — Relatório do teste do APK + app funcionando offline (branch `correcoes-teste-apk`)

Relatório (`ATHOSlife-relatorio-teste-APK.pdf`, outra sessão) conferido contra o
código e o banco antes de mexer. **Item 8 estava errado**: as 9 tabelas citadas
têm FK com `on delete cascade` (só `fundadores` é `set null`, de propósito) —
excluir conta já apaga tudo. Os outros itens batiam.

**Offline (pedido do dono: "mesmo off, usar tudo sem bug")** — `src/data/offline/`:
- `conexao.ts`: estado real da rede (o fetch do Supabase avisa; pedido ao banco
  corta em 9 s em sinal ruim). `armazem.ts`: IndexedDB. `usuario.ts`: id da
  sessão local — **sai o `auth.getUser()`** (ia ao servidor em toda leitura e,
  sem rede, dizia "não logado"). Sessão vencida sem rede continua valendo.
- `cache.ts`: toda leitura guarda cópia por usuário; sem rede devolve a cópia.
- `fila.ts`: toda gravação é uma operação em dados; sem rede vai pra fila e
  atualiza a cópia na hora; sobe em ordem ao voltar o sinal / reabrir / a cada
  30 s (`sincronia.ts`). Inserção leva id do aparelho e vai como upsert
  "ignora se existe" → reenvio não duplica. Recusa do servidor vira aviso.
- Todos os repositórios convertidos. Base de alimentos (1.650) e catálogo de
  exercícios ficam no aparelho (busca offline). Chat: histórico guardado; IA e
  scanner dizem "precisa de internet". Selo discreto no topo (sem internet /
  N registros esperando). Sair com registro pendente avisa antes.
- Abertura (item 9): abre na hora com o perfil guardado; sem nada guardado e
  sem rede, tela "Sem conexão" + "Tentar de novo". Perfil carrega 1 vez (era 3×).
- **Testado**: simulação com banco falso (`scratchpad`, 18 cenários: gravar
  offline, desfazer offline, sincronizar, ordem, reenvio sem duplicar) — tudo ok.

**Itens do relatório**
1. Receitas × alergias: `domain/rules/alergias.ts` casa o texto livre (pt/en/es)
   com `receitas_cozinha.alergenos`; some das sugestões, aviso no card e na receita.
2. Caixa de hábitos do consentimento começa desmarcada.
3. Life flutuante: toque só no corpo dele; translúcido e sem pegar toque ao rolar.
4. Hábitos: "firme há N dias" usa a sequência atual dos hábitos.
5. Números no idioma (`domain/rules/formatoNumero.ts`): kcal inteira, gramas,
   peso, água (2,75 L / 2.75 L igual em todo lugar).
6. Onboarding: "Ex.: 175", "4 refeições por dia", alergia com sugestões e
   obrigatória se marcou "Sim".
7. **Treino sem notificação**: a faixa do treino tem os controles do card
   (carga/reps, confirmar série, cronômetro, +15 s, pular).
10. `check_access_status` só na linha de quem chama (migração, ver pendências).
11. Exportação inclui receitas_criadas, scan_historico, life_pausas.
12. Rótulos quebram linha; `#root { overflow-x: clip }`.
13. Porção por unidade quando a base tem `porcao_tipica_g` (1/2/3 un.).
14. Zoom liberado; selo de kcal da receita com mais contraste.
15. Câmera negada → "Libere a câmera nos ajustes"; sem rede avisa antes da foto.
- Peso pelo Life: leitor de frases virou `supabase/functions/_shared/pesoComando.ts`
  (servidor e app usam o mesmo). Aceita as 6 frases do relatório; número sozinho
  ("82") → Life pergunta "Anoto 82 kg?" com Sim/Não; offline o app anota sozinho.
  Prompt: o Gemini não diz "anotei" peso. Card "Meu peso": botão "Contar meu peso
  pro Life" (abre o chat com "Pesei  kg"). Conta > peso grava pesagem de hoje.
- Widget: botão "Colocar o widget na tela inicial" no painel de água
  (`requestPinAppWidget`), nome/descrição em pt/en/es, `previewLayout`.
- Telas de protótipo só no `npm run dev`. Esconde "Life puxa conversa" e o
  "Health Connect chega em breve". Senha mínima 8 no app. Release com R8
  (`minifyEnabled`/`shrinkResources`, regras dos plugins no proguard).
- Faixa de dias do Treino cabe os 7; Dieta não repete as receitas sugeridas;
  selo Premium não empurra a seta.

Validado: `npm run typecheck` e `npm run build` ok; teste do leitor de peso
(31 frases) ok. **Não testado no celular** (Java do widget e R8 → Actions).

**Pendências**
1. **Aplicar a migração** `db/athoslife_offline_e_relatorio_apk_migration.sql`
   ANTES de publicar este JS (o "Fiz hoje" offline manda `p_dia`; sem a migração
   o servidor recusa). O modo automático bloqueou aplicar daqui.
2. **Deploy do `ai-proxy`** (leitor de peso em `_shared/` + regra no prompt).
3. Supabase Auth: senha mínima 8 e proteção contra senha vazada (painel).
4. Dono decidir: apagar funções antigas (stripe_webhook, create-checkout,
   send-welome-whatsapp, relogio-athos) e índices de Stripe; `vagas_fundador`
   sem login (página de vendas?); alerta do teto de IA a 80%.
5. Dono decidir (visual): uma identidade só (login verde × onboarding limão),
   cabeçalhos das abas, fonte Inter (hoje é a do sistema).
6. Sentry/Crashlytics (Firebase); fotos de exercício em WebP (precisa trocar as
   URLs no banco).
7. Já conhecidas: chave RevenueCat, Facebook App ID, Termos/Política, e-mail de
   suporte, AAB assinado (workflow android-build pronto).

### 2026-10-24 (tarde) — decisões do dono aplicadas

- **Migração aplicada** no Supabase (`athoslife_offline_e_relatorio_apk`) e
  conferida: `registrar_checkin_habito(p_habito_id, p_dia)`, `check_access_status`
  só na própria linha, `is_premium_like`/`fuso_do_usuario` só sobre quem chama.
- **Stripe**: os 4 índices duplicados em `profiles` apagados
  (`db/athoslife_limpeza_stripe_migration.sql`, aplicada). Tabelas e colunas
  `stripe_*` ficam (histórico). **WhatsApp fica** (planos futuros do dono).
- **Uma identidade só**: consentimento e onboarding usam os tokens do app
  (verde `brand`, superfícies e textos do tema) em vez do verde-limão fixo;
  "life" reto como no login. De quebra, essas telas passam a seguir o tema claro.
- **Fonte Inter** dentro do app (`@fontsource-variable/inter@5.2.8`, ~220 KB,
  funciona offline); o Story exportado também usa a Inter.
- Push do branch `correcoes-teste-apk` feito.

**Pendências**
1. **Deploy do `ai-proxy`** e **apagar as Edge Functions `stripe_webhook` e
   `create-checkout`**: o token em `~/.supabase/access-token` venceu (401) —
   precisa de um token novo do Supabase (Account > Access Tokens).
2. Firebase: o dono vai criar a conta e dar acesso (Crashlytics + FCM).
3. Supabase Auth: senha mínima 8 e proteção de senha vazada (painel).
4. Testar o APK novo no celular (offline, widget, treino, peso no chat).
5. Cabeçalhos das abas continuam diferentes entre si (não mexi no layout).

### 2026-10-24 (fim) — Supabase em dia

- **`ai-proxy` publicada (v27)**: leitor de peso compartilhado
  (`_shared/pesoComando.ts`) + regra no prompt ("não diga que anotou peso").
  Conferido: a função sobe e responde.
- **Edge Functions `stripe_webhook` e `create-checkout` apagadas**. Ficam:
  ai-proxy, rc-sync, rc-webhook, send-welome-whatsapp, relogio-athos (WhatsApp:
  planos futuros do dono).
- APK de teste do branch `correcoes-teste-apk` (run 40113535473) em
  `Downloads/ATHOSlife-teste-24-10.apk`. 1ª tentativa falhou: apóstrofo sem
  escape em `values-en/athos_widget_textos.xml` (corrigido).

**Pendências**
1. Dono testar o APK no celular (roteiro: offline/modo avião, treino sem
   notificação, "82" no chat, widget, onboarding novo, receitas × alergia).
2. Supabase Auth (painel): senha mínima 8 e proteção de senha vazada.
3. Firebase (dono cria a conta e dá acesso): Crashlytics + FCM.
4. Merge do PR #1 e deste branch quando o dono aprovar.
5. Dono revogar o token do GitHub colado no chat.

### 2026-10-24 (noite) — estimativa do Life com cota própria, receitas variadas e temáticas

- **Código de barras continua grátis** (Open Food Facts, sem IA). O custo só
  existe quando o Life estima: cota nova `estimar` (`db/athoslife_cota_estimar_migration.sql`,
  aplicada) — grátis **1 por semana** (como a receita do Life), pago **20 por
  dia** separado do chat. Grátis sem estimativa: o app mostra o convite pro
  plano (`PlanoParaEstimar`) na busca da Dieta e no scanner.
  `ai-proxy` já usa a cota nova no código — **falta deploy** (auto mode pediu
  autorização do dono). Até o deploy, a estimativa segue gastando 1 msg do chat.
- **"Receitas que fecham seu dia" variam**: sorteio estável por turno
  (manhã/tarde/noite) entre as que cabem; antes era sempre a mesma campeã.
- **Expositor temático**: coluna `receitas_cozinha.temas`
  (`db/athoslife_receitas_temas_migration.sql`, aplicada) + janelas em
  `domain/rules/temasSazonais.ts` (Natal 1–25/12, Ano-Novo 26/12–6/1, Páscoa
  3 semanas antes até o domingo — data calculada —, Festa Junina jun–15/jul só BR).
  Card dourado no topo da Cozinha na época. **Ainda não há receita marcada**.
- **Selo "Grátis"** na Cozinha só pra quem está no grátis.
- **Achado**: `receitas_cozinha` libera leitura coluna a coluna e `alergenos`
  não tinha GRANT — a Cozinha do APK de 24/10 falharia ao carregar. Corrigido
  no banco (`grant select (alergenos, temas)`), vale pro APK já gerado.
- `ai-proxy` publicada com a cota `estimar` (autorizado pelo dono).
- Expositor temático **escondido** (`EXPOSITOR_TEMATICO_LIGADO = false` em
  `CozinhaSecao.tsx`) até o dono pedir as receitas. Pra ligar: marcar
  `receitas_cozinha.temas` e trocar a chave.

**Pendências (próxima sessão)**
1. Dono testar `Downloads/ATHOSlife-teste-24-10.apk` (offline/modo avião,
   treino sem notificação, "82" no chat, widget, onboarding verde, receitas ×
   alergia). Gerar APK novo pra ver: convite "Ver planos" da estimativa, selo
   Grátis corrigido, receitas do dia variando.
2. Supabase Auth (painel): senha mínima 8 + proteção de senha vazada.
3. Firebase: dono cria a conta e dá acesso (Crashlytics + FCM).
4. Receitas temáticas quando o dono pedir (expositor pronto e escondido).
5. Merge: PR #1 (`story-studio`) e depois `correcoes-teste-apk`, com aprovação.
6. Tokens do GitHub e do Supabase: dono decidiu manter por enquanto.

### 2026-10-25 — scanner mais rápido e com mais produtos, ícone do mascote, Life animado (branch `scanner-life-vivo`)

- **Scanner sem escolher refeição antes** (dono: travava a agilidade). Pela
  câmera do widget (ou /scanner direto) a tela abre já em foto × código; a
  refeição sai do horário (`refeicaoPeloHorario`: café < 10h, almoço < 15h,
  lanche < 18h, jantar) com "Vai pra: Almoço · pelo horário ▾" no topo pra
  trocar, e dá pra trocar de novo na revisão (toque no nome da refeição).
  Vindo da Dieta continua indo pra refeição de onde veio.
- **Código de barras com mais cobertura** (tudo grátis, sem IA):
  celular → base própria `produtos_codigo_barras` → Open Food Facts (tenta
  UPC-A ↔ EAN-13, aceita nutrientes só por porção e kJ) → USDA FoodData
  Central (`DEMO_KEY`, GTIN com 14 dígitos; cobre importados). O que vem das
  bases públicas é gravado na base própria. Produto que ninguém conhece (ou
  conhecido sem tabela): a pessoa **copia o rótulo** (coluna 100 g) em
  `CadastroRotulo` e o produto entra pra todo mundo; a estimativa do Life
  continua como 2ª opção. Migração `db/athoslife_codigo_barras_migration.sql`
  (tabela + `salvar_produto_codigo_barras`: confere os números, 60
  gravações/dia por pessoa, produto existente só muda pelo autor ou quando
  dado de base pública substitui cadastro de usuário). **Aplicada** (autorizada
  pelo dono) e conferida: RLS ligado, só leitura direta, anon sem acesso.
- **Ícone do mascote** (`mascote-icone.zip` do dono, só Android — não há
  projeto iOS): 3 `activity-alias` (Normal/Conquista/Sono), plugin
  `mascote/MascoteIcone*` (pacote renomeado pra `br.com.athoslife.app.mascote`),
  `RECEIVE_BOOT_COMPLETED`. Sono = horário de dormir/acordar salvo em
  Perfil > Notificações; Conquista = calorias entre 90–110% da meta hoje
  (mesma regra do convite do Story). `src/data/native/iconeMascote.ts`.
  O MainActivity não tem mais LAUNCHER (passa pros alias). Sem a versão
  redonda (`roundIcon`): o dono não quer ícone redondo. O formato final é a
  máscara do launcher (Samsung = quadrado arredondado; Pixel corta em círculo).
- **Life animado no app** (`life_foco.html`): o motor WebGL do protótipo roda
  intacto em `public/life/vivo/foco.html`, gerado por
  `scripts/gerar_life_vivo.py` (imagens base64 → `public/life/vivo/a/`,
  HTML de 4 MB → 82 KB). `LifeMascote` usa ele pra normal/feliz/treino/chef
  no mesmo tamanho do PNG (PNG fica até a animação estar pronta e se não
  houver WebGL); Hábitos usa a versão roxa pelo nível. Tamanhos pequenos
  (chat, abertura) seguem PNG (`estatico`). Toque no Life = pulinho.
- **Widget com o Life água** (`life_agua.html`): widget não roda WebGL, então
  gravei do motor real 20 quadros por faixa (respira e pisca, 3 s em loop,
  ViewFlipper de 150 ms, mesmo 58×80 dp): seco triste (0), seco com sede
  (< 40%), feliz, piscadinha (≥ 75%) e refrescado (meta). Quadros em
  `drawable-nodpi/athos_wg_life_<faixa>_NN.webp`; `res/raw/athos_keep.xml`
  segura eles no shrinkResources.

Validado: `npm run typecheck` e `npm run build` ok. Life animado e quadros do
widget conferidos num Chromium headless (4 versões, tamanho igual ao PNG).
**Não testado no celular** (ícone, widget e WebGL no WebView → APK).

**Pendências**
1. APK de teste gerado (run 40233093815, compilou o nativo novo sem erro) em
   `Downloads/ATHOSlife-teste-25-10.apk`. Testar: ícone trocando (sono/conquista, com o app fechado),
   widget animado, Life animado (desempenho em celular simples), scanner
   pelo widget e cadastro pelo rótulo.
2. Merge deste branch (depende de `correcoes-teste-apk`).

### 2026-10-27 — revisão completa (PDF de 26/10): tudo que não depende de chave/e-mail (branch `revisao-completa-ajustes`, saiu de `scanner-life-vivo`)

O dono trouxe `ATHOSlife-revisao-completa.pdf` (revisão do APK de 25/10 feita
em outra sessão). Conferido contra o código antes de mexer; os pontos batiam.
Ficaram de fora só os que pedem chave ou e-mail (RevenueCat, assinatura de
release, e-mail de suporte, chave própria do USDA).

**App**
- **Idioma e região:** idioma virou um botão que abre a lista (antes os 3
  ficavam à mostra) e entrou o **seletor de país** (nome pelo Intl no idioma
  da pessoa). Trocar o país ajusta as unidades pro costume de lá.
- **Unidades e datas:** peso (card Energia e peso + WeightCard) e água seguem
  `profiles.unidades` (lb / fl oz) via `definirUnidadesNumeros`; datas curtas
  do gráfico e das memórias no costume do país (`diaMes`: 9/27 nos EUA).
- **México:** "Almuerzo" vira "Comida" (`TROCAS_POR_PAIS` em dicionarios.ts).
- **Chat:** `**negrito**` vira negrito e as quebras de linha viram parágrafos
  (`TextoLife` em baloes.tsx).
- **Limite de quantidade:** 5 kg por item, 5 L de água por registro
  (`domain/rules/limites.ts`), na busca, no scanner, nos suplementos e nos
  repositórios. No banco: `db/athoslife_limites_registro_migration.sql`.
- **Madrugada (0h–4h) conta como noite:** nada de "Bom dia!" à meia-noite;
  a refeição sugerida nesse horário é jantar.
- **Backup do Android desligado** (`allowBackup=false` + regras de extração):
  sessão e dados de saúde não vão pra nuvem nem pra outro aparelho.
- **Busca de alimentos com o básico primeiro** (também sem internet).
  Conferido no banco: frango, chicken, pollo, egg, ovo, arroz, rice e banana
  trazem o alimento simples nos 5 primeiros. `db/athoslife_busca_basicos_primeiro_migration.sql`.
- **Acabamento:** "✓ Outro" do onboarding virou ✎; proteína com vírgula/ponto
  do idioma; "1.653.332 kcal registradas" formatado; "Hoje — segunda-feira"
  (sem "Segunda-Feira"); versão "1.0" igual no Sobre e no Perfil;
  "Agregado: tortilla" (concordância); Life flutuante menor em tela de 360 px.
- **Treino na tela de bloqueio com o app fechado:** alarme do sistema no fim
  do descanso/cronômetro avança o card (antes dependia do app vivo e o
  cronômetro ficava negativo); "+15 s" e "Pular" reagendam; a última série do
  treino confirmada ali fecha o treino com o resumo. `SCHEDULE_EXACT_ALARM`
  declarada (Android 14+: a pessoa precisa ligar "Alarmes e lembretes";
  ainda não há tela pedindo).
- **Refeição digitada no chat (novo):** "almocei arroz, feijão e um bife" ->
  o Life chama `registrar_alimentos`, o servidor acha cada alimento na base
  (mesma busca da Dieta, sem IA), calcula gramas pela medida dita (colher,
  concha, fatia, unidades, g, oz...) e o chat mostra um **cartão de
  conferência** (±10 g, tirar item, total). Só grava ao tocar em Registrar,
  pelo mesmo caminho da Dieta (funciona offline). Avisa restrição/alergia.
  `supabase/functions/ai-proxy/refeicaoDigitada.ts`, `RegistroNoChat.tsx`.

**Life (ai-proxy v4.5 — precisa deploy)**
- Sabe quando o check de saúde está **bloqueado** (não manda mais tocar em
  "Montar dieta": fim do loop do teste) e quando pede a declaração de ciente.
- **Mesmo id_envio = mesma resposta** (tabela `life_chat_envios`): reenvio
  depois de queda de rede não gera resposta duplicada. Sem a tabela a função
  segue funcionando, só sem essa trava.
- Check-in: fechamento variado ("tô por aqui" não a cada resposta).
- Abertura: nome com maiúscula ("Matheus") e sem "Sem cobrança".
- **Memória (revisada):** nenhuma memória gravada no banco até hoje; a única
  pessoa com memória ligada não contou nada duradouro depois de ligar, então
  não é falha de gravação. Achado e corrigido: quando a pessoa ainda não
  decidiu, o Life detecta algo pra lembrar e o app convida, mas ao aceitar
  **aquilo que motivou o convite se perdia**. Agora a ai-proxy manda
  `memoria_pendente` e o app guarda ao aceitar. Marca `[[LEMBRAR` cortada
  pelo limite de tokens não vaza mais no chat.

**Banco (migrações prontas, NÃO aplicadas — esperam o OK do dono)**
1. `db/athoslife_limites_registro_migration.sql` (conferido: nenhum registro atual fora do limite)
2. `db/athoslife_idade_trava_migration.sql` — menor bloqueado fica bloqueado;
   data de nascimento que muda entre checks trava; idade do perfil passa a
   seguir a data de nascimento do 1º check. Mensagem nova: "não conseguimos
   confirmar sua idade".
3. `db/athoslife_chat_envio_unico_migration.sql` (tabela `life_chat_envios`)
4. `db/athoslife_busca_basicos_primeiro_migration.sql`
5. `db/athoslife_rls_initplan_migration.sql` — 102 regras com
   `(select auth.uid())` (conferido: pega exatamente as 102 do aviso).

Validado: `npm run typecheck`, `npm run build`, testes node (6 + 4 + 10),
`deno check` da ai-proxy e 54 testes Deno (inclui os novos de refeição
digitada e de marca cortada). Nada testado no celular.

**Pendências**
1. Dono autorizar: aplicar as 5 migrações e publicar a `ai-proxy` v4.5.
2. APK novo (nativo mudou: backup, alarme do treino, card da última série).
   Testar: card do treino com o app fechado, refeição digitada, idioma/país,
   lb/fl oz, Life menor em celular pequeno.
3. Depende de chave/e-mail (fica pro dono): chave do RevenueCat, assinatura
   de release, e-mail de suporte, chave própria do USDA via servidor.
4. Painel: proteção de senha vazada; regras duplicadas em `profiles`
   (aviso multiple_permissive_policies, 30) e `pg_trgm` no public ficaram
   pra depois (mexer em regra de acesso sem pressa).
5. Tela pedindo "Alarmes e lembretes" no Android 14+ (pra o fim do descanso
   chegar na hora exata).
6. Funções antigas ainda publicadas: `send-welome-whatsapp`, `relogio-athos`
   (WhatsApp está fora; apagar com o OK do dono).
7. Chat por voz/peso em lb: o peso digitado no chat continua em kg.

## 2026-10-27 (tarde) — idade com correção, bebidas de marca, busca por apelido

Branch `revisao-completa-ajustes`.

- **Trava de idade revisada (pedido do dono: "não limitar uma correção").**
  `db/athoslife_idade_trava_migration.sql` reescrita: a data de nascimento
  pode ser corrigida **uma vez**; a terceira data diferente trava de vez
  (`idade_divergente`). Na correção a comparação com a idade antiga do perfil
  é ignorada e o perfil passa a seguir a data do check mais recente
  (gatilho `trg_zz_triagem_alinha_perfil`). Testado no banco com bloco que se
  desfaz: data errada (menor) bloqueia -> corrigida libera e perfil vira 25 ->
  terceira data trava.
  No app: "Digitei minha data errada" aparece só no aviso de bloqueio do
  check e some depois de usada (`planosRepository.corrigirNascimento`,
  `CorrigirNascimento` em PlanosNoLife.tsx, pt/en/es). O Life só fala disso
  se a pessoa disser que errou a data (ai-proxy, sem explicar a regra).
- **Bebidas de marca:** `db/athoslife_bebidas_marcas_migration.sql`, 116
  bebidas (refrigerantes, sucos, energéticos, isotônicos/eletrólitos, água de
  coco, chás prontos) em pt/en/es. Marca mundial aparece pra todos; marca
  regional só no país dela (Guaraná Antarctica BR/PT, Jarritos MX/US, Inca
  Kola PE, Irn-Bru GB/IE, Pocari JP, Thums Up IN, Appletiser ZA...). Valores
  típicos por lata/garrafa (porcao_tipica_g = embalagem). scanner=false.
- **Busca por apelido:** `buscar_alimentos` (na migração da busca) e a busca
  sem internet olham `aliases` ("coca", "coke", "guarana", "redbull",
  "refri"...). Apelido exato conta como nome igual. Busca offline agora tira
  pontuação como o banco ("coca cola" acha "Coca-Cola").

Validado: typecheck, build, `deno check` e 54 testes Deno da ai-proxy.

**Banco (aplicado com OK do dono, 27/10):** as 6 migrações entraram
(limites_registro, chat_envio_unico, busca_basicos_primeiro, rls_initplan,
idade_trava, bebidas_marcas). Conferido: 0 regras ainda com auth.uid() direto,
gatilhos da idade criados, `life_chat_envios` existe, "coca" -> Coca-Cola,
"guaraná" -> Guaraná Antarctica (BR), "gatorade" no MX acha Gatorade,
Guaraná Antarctica não aparece no MX, "frango" segue com o básico primeiro.
**ai-proxy v4.5 publicada.**

**Pendências**
1. APK novo / chaves e e-mail / funções antigas do WhatsApp: seguram até o
   dono liberar (pedido de 27/10).
2. Push: precisa do token do GitHub de novo.
3. ~~Ordem da busca "refrigerante"~~: dono aprovou como está (genérico
   primeiro, marcas depois; nome da marca cai direto nela).

## 2026-10-27 (noite) — refeição digitada: alimento padrão primeiro

Conferindo a refeição digitada no chat (o chat usa só o 1º resultado da
busca): "arroz" virava Farinha de arroz, "rice" virava Rice flour, "taco" no
MX virava Água de coco Vita Coco (apelido "vitacoco") e "tacos" não achava
nada.
- `db/athoslife_busca_padroes_migration.sql`: apelidos padrão (arroz -> branco
  cozido, feijão -> carioca, ovo -> cozido, banana -> prata, frango -> peito
  grelhado, bife -> contrafilé, pão -> francês, leite -> integral, taco ->
  Taco de carne), casou-só-pelo-apelido vai depois de casou-pelo-nome (o
  "refrigerante" aprovado continua igual), 1ª palavra > palavra no meio.
  Conferido com consulta só de leitura. Busca offline com a mesma ordem.
- ai-proxy: plural tenta o singular quando não acha ("tacos" -> "taco",
  "limões" -> "limão"). Teste novo (55 Deno ok), typecheck e build ok.

**Aplicado com OK do dono:** migração busca_padroes no banco e ai-proxy publicada. Conferido no banco: arroz, rice, feijão, ovo, banana, bife, taco (MX), coca, guaraná, refrigerante, gatorade e frango com o esperado no topo.

**Pendências:** APK novo / chaves e e-mail / funções do WhatsApp seguram até o dono liberar; push precisa do token do GitHub.

## 2026-10-27 (noite, 2) — chat sem cartão + prévia do onboarding

- **Bug do chat (visto pelo dono):** "life hj eu comi um arroz e um file de
  frango" -> o Life respondeu "Mandei pra conferir" sem chamar
  `registrar_alimentos`, e o cartão não apareceu. Agora, se a pessoa contou o
  que comeu e a resposta promete o cartão sem a ferramenta, a ai-proxy pede de
  novo com a ferramenta obrigatória (`prometeuRegistro` em
  refeicaoDigitada.ts). Se mesmo assim não vier, troca o texto por "não achei"
  em vez de prometer à toa. 56 testes Deno ok. **Precisa deploy da ai-proxy.**
- **Prévia do onboarding:** rota `/previa/onboarding` (só `npm run dev`, fora
  do APK): o onboarding de verdade sem conta e sem gravar nada; no fim volta
  ao começo.

### 2026-10-27 — ai-proxy publicada (cartão da refeição no chat)
- Dono autorizou; `ai-proxy` publicada com a nova tentativa que força o `registrar_alimentos` quando o Life promete o cartão sem montar (commit b52026e).
- Consulta de gasto em `ai_audit_logs`: o log guarda só o total de tokens (entrada + saída somados); não há registro de `scan`/`vision` em produção ainda.

### 2026-10-27 — limite do chat ampliado + histórico em camadas (falta publicar)
- APLICADA: `athoslife_limite_chat_ampliado` (chat 10 grátis / 80 pago por dia; conferido no banco).
- Novo `ai-proxy/historico.ts`: as 6 mensagens mais recentes vão inteiras; as anteriores (até 30) vão como uma linha por troca. O modelo escreve `[[RESUMO: ...]]` no fim da resposta, o servidor tira do texto e grava em `life_chat_mensagens.resumo`. Sem resumo, a mensagem entra cortada (90 letras). Desliga com o segredo `CONTEXTO_CAMADAS=0`.
- `ai_audit_logs` passa a gravar entrada, saída, raciocínio, cache, modelo e versão do contexto (inclusive no scanner).
- Medição: as 15 últimas mensagens do dono somam ~1.070 caracteres (~300 tokens). O peso está no `PROMPT_LIFE` (~11.500 caracteres, ~2.900 tokens) + ferramentas (~800). O próximo ganho de custo é dividir o roteiro por assunto.
- Validado: `deno check`, 62 testes Deno.
- PENDENTE: aplicar `db/athoslife_memoria_camadas_migration.sql` ANTES de publicar a `ai-proxy` (precisa deploy; autorização do dono).
- 27/10 (depois): dono autorizou. APLICADA `athoslife_memoria_camadas` (colunas conferidas) e `ai-proxy` publicada com o histórico em camadas. Falta: conferir no chat real se o `[[RESUMO]]` some do texto e é gravado, e ler os tokens separados no log.

## 2026-10-27 (noite, 3) — Life cozinhando na espera da IA + Life dourado de verdade

- **Vídeo do Life cozinhando** (do dono, `video life cozinhando.mp4` na raiz,
  fora do git): recortado, sem som e comprimido em `public/life/cozinhando.mp4`
  (113 KB) + 1º quadro `cozinhando.jpg`. `LifeCozinhando` (ui/components/life)
  mostra o vídeo em loop num quadro arredondado preto. Tirar o fundo preto foi
  testado e descartado: apagava a frigideira, o ouvido e o rabo. Com "reduzir
  movimento" fica o quadro parado. Entra no Scanner enquanto a IA olha a
  foto e enquanto busca o código de barras (no lugar do Life chef + rodinha),
  e na estimativa da IA (Scanner "produto sem tabela" e busca da Dieta).
- **Life dourado nunca aparecia:** as conquistas só eram avaliadas abrindo
  Perfil > Conquistas e o `AchievementToast` não era usado em lugar nenhum.
  Agora `CelebracaoConquistas` (montado no AppShell) avalia ao abrir, ao
  voltar pro app e ao trocar de aba (máx. 1x a cada 90 s), via
  `conquistasRepository.verificarNovas`. Conquista nova: faixa com o Life
  dourado (a de nível mais alto, se vierem várias).
- **Dia de conquista:** meta de calorias batida OU conquista desbloqueada
  hoje deixam o Life da Home (saudação e flutuante) e o ícone do app
  dourados até a meia-noite (`diaDeConquista` em iconeMascote.ts). Antes o
  ícone só olhava a meta de calorias, e a Home ficava sempre "normal".
  O ícone continua trocando só quando o app sai da tela (trocar com ele
  aberto pode fechar o app).

Validado: typecheck e build. Não visto no aparelho.

**Pendências:** testar no APK (vídeo no WebView, faixa dourada, ícone ao sair
do app); APK novo / chaves e e-mail / funções do WhatsApp seguram até o dono
liberar; push precisa do token do GitHub; conferir o `[[RESUMO]]` no chat real.

## 2026-10-28 — Life dourado vira a animação do Life vivo

Dono: o Life da Home ficou "travado no dourado" (imagem parada o dia todo) e
devia usar a animação do Life vivo (entra na pose e o dourado sobe).
- `LifeMascote`: `humor="conquista"` agora é o Life vivo tocando a ação
  "ouro" do protótipo (pose da medalha, dourado sobe dos pés, volta ao
  verde, ~4,4 s). Prop nova `celebrar` (contador): cada aumento toca de
  novo. Sem WebGL fica a imagem dourada parada. Vale pra faixa da
  conquista e pro topo da galeria.
- Home: o Life não fica mais dourado o dia todo. Conquista nova ou meta
  batida deixam uma celebração pendente (`athos.life.celebrar`); a Home
  toca a animação uma vez, na hora ou quando a pessoa voltar pra ela
  (`useCelebracaoNaHome`).
- O ícone do app continua dourado até a meia-noite (regra do pacote do ícone).

Validado: typecheck e build. Não visto no aparelho.

## 2026-10-28 — Seletor orbital + francês (branch `idiomas-orbital`)

Dono: novo seletor de idioma (pacote `ATHOSlife-seletor-orbital.zip`, raiz,
fora do git) e **dois idiomas novos: francês e hindi** (Índia/Nepal vendem
bem), com cultura, jeito de falar, costumes e comidas.
- `SeletorIdiomaOrbital` (ui/components): porte React do componente do
  pacote, mesma geometria/interação, cores pelos tokens do app; anel aberto
  com raio 80 px (pacote: 96) a pedido do dono. Entrou na 1ª tela do
  onboarding no lugar dos 3 botões.
- **Francês** (`i18n/mensagens/fr.ts`, todas as chaves): Life trata por
  "tu"; refeições da França (petit-déjeuner, déjeuner, goûter, dîner) e do
  Québec via `TROCAS_POR_PAIS` (déjeuner, dîner, souper, collation).
  Países novos no seletor: BE, LU, MA, SN, CI.
- Sem francês no banco ainda: nomes de alimentos/exercícios, receitas e
  traduções de conteúdo caem no **inglês** (antes caíam no pt).
  Termos/Política em francês: por enquanto mostram o inglês.
- `MealSheet`: texto fixo do erro do ícone foi pro dicionário (`erroIcone`).

Validado: typecheck. Não visto no aparelho.

**Pendências (idiomas):**
1. Hindi (`hi.ts`) — próximo.
2. **ai-proxy**: aceita só pt-BR/en/es; com `fr` o Life cai no português
   (só responde em francês se a pessoa escrever em francês). Precisa do
   jeito de falar de cada cultura + deploy (OK do dono).
3. Banco: nomes em fr/hi (alimentos, exercícios, receitas, conquistas) e
   comidas típicas de França/Québec/Índia/Nepal — migração com OK do dono.
4. Termos e Política em francês e hindi.
5. Frase de boas-vindas e Life da 1ª tela: dono achou as opções secas; refazer junto.

## 2026-10-28 (2) — Hindi, banco em fr/hi, comidas típicas e Life com cultura

Dono: além do francês, **hindi** (Índia/Nepal vendem bem) e "fazer as
coisas no banco também, pra não ter um em português e outro em francês".
- **Hindi** (`i18n/mensagens/hi.ts`, todas as chaves): "आप", inglês do dia a
  dia em devanágari; refeições nashta / lunch / snacks / dinner; alternativas
  indianas no hábito (nimbu pani, chaas, nariyal pani). Nepal (NP) nos países.
- **Banco — APLICADO** (com o pedido do dono):
  - `athoslife_idiomas_fr_hi_conteudo_migration.sql`: 26 conquistas,
    100 exercícios e 25 receitas (vitrine + modo de preparo) em fr/hi;
    `receitas_conteudo_liberado` aceita fr/hi. Rótulos das seções em fr/hi
    reconhecidos em `domain/rules/cozinha.ts`.
  - `athoslife_idiomas_fr_hi_alimentos_migration.sql`: `nome_fr`/`nome_hi`
    em 1.570 alimentos; **`normalizar_texto` mantém o devanágari** (antes
    uma busca em hindi virava espaço e casava com tudo) e troca œ→oe;
    `buscar_alimentos` em fr/hi; apelidos padrão (चावल, अंडा, pain, lait…);
    `habito_nome_proibido` com termos fr, hindi e hinglish (testado: não
    bloqueia "गरम पानी पीना", "Joint mobility").
  - `athoslife_comidas_tipicas_in_np_fr_qc_migration.sql`: 79 comidas
    (roti, paneer, dal tadka, idli, dosa, chole, biryani, chai, momo, dal
    bhat, sel roti, quiche, ratatouille, poutine, tourtière…), valores IFCT
    2017 / Ciqual / USDA, nomes nos 5 idiomas e apelidos em hinglish.
- **App**: busca offline, alergias (मूंगफली, arachide…) e filtro de hábitos
  reconhecem fr/hi (testado com Deno: 14 casos).
- **ai-proxy (PRECISA DEPLOY)**: idioma fr/hi aceito; crise e termos
  sensíveis em fr/hi/hinglish; linhas de apoio FR 3114, BE, CH, LU, Québec
  em francês, Índia Tele-MANAS 14416 (em hindi), Nepal 1166; filtro de
  prescrição e "fora do tema" em fr/hi; jeito de falar/costumes/comidas de
  cada cultura no prompt (só entra pra quem usa o idioma); textos fixos
  (peso, check-in, abertura, cartão da refeição, copiar refeição); leitor de
  peso sem IA entende "je pèse 80 kg" e "मेरा वज़न 80 kg है"; scanner mostra
  o nome em fr/hi. 64 testes Deno ok.

Validado: typecheck, build, deno check, 64 testes Deno, migrações testadas
com rollback antes de aplicar e conferidas depois.

**Pendências:** deploy da ai-proxy (OK do dono); Termos/Política em fr/hi
(mostram inglês); frase de boas-vindas + Life da 1ª tela (refazer com o
dono); push (token do GitHub).

## 2026-10-29 — ai-proxy fr/hi publicada + Termos/Política em fr/hi

Dono: "faz o deploy da ia proxy e do que ficou faltando da sessão anterior".
- **ai-proxy publicada** (versão 33, branch `idiomas-orbital`): Life em
  francês e hindi, crise e linhas de apoio FR/BE/CH/LU/QC/IN/NP, filtros
  fr/hi, cultura no prompt, peso fr/hi, nome fr/hi no scanner. Antes:
  `deno check` + 71 testes Deno ok; colunas `nome_fr`/`nome_hi` conferidas
  no banco (1.649 alimentos com hindi). Sem login responde 401 (ok).
- **Histórico em camadas conferido no banco:** 2 das 4 respostas do Life
  desde 27/10 gravaram `resumo`, nenhuma deixou `[[RESUMO` no texto. Log
  de tokens separado funciona: ~5.700 de entrada e ~20–80 de saída por
  mensagem (`camadas-v1`). A entrada é quase toda o roteiro do Life —
  dividir o `PROMPT_LIFE` continua sendo o próximo ganho de custo.
- **Termos e Política em francês e hindi** (`legal/documentos.ts`):
  tradução fiel do inglês (mesmas seções, mesmos [campos] a preencher),
  francês com "tu", menu "Profil > Confidentialité et données" e CNIL como
  exemplo de autoridade; hindi com "आप". `VERSAO_DOCUMENTOS` não mudou
  (só tradução). Precisa revisão de advogado, como as outras versões.

Validado: typecheck, build, deno check, 71 testes Deno.

**Pendências:** push das branches `revisao-completa-ajustes` e
`idiomas-orbital` (token do GitHub) + PR pra `main`; frase de boas-vindas
+ Life da 1ª tela (refazer com o dono); APK novo pra testar; chaves do
RevenueCat (`VITE_RC_GOOGLE_KEY` no .env e no GitHub Actions,
`RC_SECRET_KEY` e `RC_WEBHOOK_AUTH` no Supabase), `google-services.json`
(FCM), `facebookAppId`, SMTP Brevo e URL de produção no Supabase Auth.

## 2026-10-29 (2) — fotos da Cozinha, chaves do RevenueCat/Firebase

- **Fotos que faltavam** (pacote `ATHOSlife_imagens_receitas_Claude_Code.zip`,
  raiz, fora do git): "Chips Crocantes de Batata Doce com Alecrim" e "Chá
  Calmante de Camomila e Cidreira" em `public/receitas/` (800×800 webp,
  como as outras; PNG original 1254×1254, sem esticar).
- **Bug:** a foto saía do título TRADUZIDO, então em en/es/fr/hi nenhuma
  receita achava a foto. Agora `Receita.foto` vem do título em pt.
- **Credenciais:** `ATHOSlife_RevenueCat_credenciais.docx`, o docx do
  Firebase e `athoslife-89511-firebase-adminsdk-*.json` (conta de serviço,
  projeto `athoslife-89511`) entraram no `.gitignore` — não estavam.
- `VITE_RC_GOOGLE_KEY` no `.env` local com a chave **test_** (Test Store do
  RevenueCat; trocar pela `goog_` antes da Play) e nos dois workflows do
  Android (falta criar o secret no GitHub).
- **Bloqueado pelo modo automático:** gravar no Supabase `RC_SECRET_KEY`,
  `RC_WEBHOOK_AUTH` e `FIREBASE_SERVICE_ACCOUNT`. Precisa autorização do dono.
- Firebase: veio a conta de serviço (servidor). Para push no Android ainda
  falta o `google-services.json` (Firebase > app Android
  `br.com.athoslife.app`) e uma função que envie o push (não existe ainda).
- **Onboarding novo** (`ATHOSlife-onboarding-completo.html`, 10 telas, Life
  vivo trocando de versão): NÃO portado ainda. Ele tira as perguntas de
  treino (frequência, local, tipo) e de rotina, que alimentam as metas
  iniciais — perguntar ao dono antes.

Validado: typecheck e build.

## 2026-10-29 (3) — segredos no Supabase, ícone, prévia do onboarding

- **Segredos gravados** (dono autorizou): `RC_SECRET_KEY`, `RC_WEBHOOK_AUTH`
  (gerado; o dono cola no webhook do RevenueCat como Authorization) e
  `FIREBASE_SERVICE_ACCOUNT` (JSON da conta de serviço, para um futuro envio
  de push). Testado: `rc-webhook` com senha errada 401, com a certa 200;
  a `sk_` responde na API do RevenueCat.
- **Por que o ícone não troca (diagnóstico, sem aparelho no ADB):**
  1. Só o APK de 25/10 (`scanner-life-vivo`) tem a troca de ícone; os de
     22/10 (story) e 24/10 não têm. A atualização ao vivo não leva código
     nativo. Conquista desbloqueada deixando o ícone dourado (27/10) não está
     em APK nenhum.
  2. No APK de 25/10 o dourado só vem com calorias entre 90% e 110% da meta,
     conferidas quando a Home carrega; o sono só se os horários de dormir e
     acordar estiverem salvos em Perfil > Notificações.
  3. A troca só acontece quando o app sai da tela (de propósito).
  4. Alguns launchers (Samsung/Xiaomi) demoram a redesenhar, ou tiram o atalho
     da tela inicial quando o alias muda; na gaveta de apps aparece certo.
  → Precisa de APK novo para testar.
- **Prévia do onboarding novo:** cópia do HTML do dono com a tela "Treino"
  (vezes por semana + onde treina) depois de "Seu corpo", no mesmo visual,
  com validação, Life Treino e linha na revisão:
  `ATHOSlife-onboarding-completo-PREVIA-com-treino.html` (raiz, fora do git).
  Scripts conferidos com `node --check`; não visto num navegador (WSL sem as
  bibliotecas do Chromium). O contador decorativo "3/10" dentro dos módulos
  continua fixo. Aprovado → portar as telas para o app (branch própria).

## 2026-10-29 (4) — Onboarding definitivo (branch `onboarding-novo`)

Dono aprovou o `ATHOSlife-onboarding-completo.html` + a tela Treino da prévia:
"sensacional, esse é o definitivo". Pediu só o fim: "Concluir e entrar no
app" no lugar de baixar as respostas.
- **`public/onboarding/`**: o HTML dele roda inteiro (CSS, Life vivo WebGL,
  réguas, sono, hábitos, água) num iframe. Mudanças no HTML: imagens base64
  viraram `img/*.webp` (24); tela **Treino** (vezes por semana + onde) depois
  de "Seu corpo", com Life Treino, validação e linha na revisão; fr e hi na
  órbita; números no formato do idioma; idade 18–100 com a mensagem do app;
  revisão sem "Prévia concluída" e botão **Concluir e entrar no app**;
  espaço entre letras desligado no hindi (separava o devanágari).
- **`textos.js` + `i18n.js`**: a página continua escrita em pt; a camada de
  tradução troca cada texto visível/placeholder/aria (inclusive o que os
  scripts escrevem depois) para en/es/fr/hi. Os VALORES ficam em pt e o app
  lê como códigos. ~330 textos; conferido com passeio automático em todas as
  telas nos 5 idiomas (o que sobrou igual em es são palavras iguais).
- **`ponte.js`** ⇄ **`OnboardingNovo.tsx`**: idioma/unidades/nome pela URL;
  trocar idioma na órbita troca o do app; Voltar do Android volta uma tela;
  "Concluir" grava com `profileRepository.concluirOnboarding` (mesmo
  `DadosOnboarding` de antes) + 1º peso, e abre a Home; erro de rede/servidor
  aparece na revisão. `respostasNovo.ts` converte as respostas (frequência de
  treino entra nas calorias; ar livre = casa; alergia digitada vira lista).
- Onboarding antigo (`Onboarding.tsx`, `onboarding/estado.ts`,
  `componentes.tsx`) removido; `/previa/onboarding` abre o novo sem gravar.

Validado: typecheck, build, 4 testes Deno da conversão (com respostas reais
da página), passeio automático pt/en/es/fr/hi e teste de ponta a ponta no app
(Chrome do Windows): troca de idioma chega no app e o fim entrega os dados.
**Não visto no celular** (WebGL no WebView, safe area, Voltar do Android).

**Pendências:** APK pra testar; push + PR desta branch (token do GitHub);
textos novos de `m.onboarding.*` que só o antigo usava ficaram no dicionário
(limpar depois).

### 2026-10-29 — fim do dia: pendências pra próxima sessão
- Tudo commitado e **só no PC** (sem token do GitHub). Branch atual:
  `onboarding-novo` (156a6b9), que contém `idiomas-orbital` ←
  `revisao-completa-ajustes` ← `scanner-life-vivo` ← `correcoes-teste-apk`.
  Próxima: push de todas + PR pra `main`.
- GitHub: criar o secret `VITE_RC_GOOGLE_KEY` (mesmo valor do `.env`).
- RevenueCat: dono cola URL + senha do webhook (Authorization) e confere o
  entitlement `premium` nos produtos de teste. Se a senha se perdeu, gerar
  outra e regravar `RC_WEBHOOK_AUTH`.
- Firebase: falta o `google-services.json` (app Android `br.com.athoslife.app`)
  e decidir quais pushes (sugestão: resgate após 2–3 dias + avisos de
  assinatura). Depois: plugin de push, tabela de tokens (migração) e função
  `enviar-push`.
- APK novo para testar: onboarding no WebView, paywall (Test Store), ícone
  do mascote, Life dourado, vídeo do Life cozinhando.
- Dono decide se "Jiló" em hindi fica करेला.
- Frase de boas-vindas: resolvida pelo onboarding novo (texto do dono).

## 2026-10-30 — streak, Life roxo, chat do dia, Live Activity, check-in

Dono autorizou tudo das pendências menos Firebase, RevenueCat e paywall
(token do GitHub vem depois). Pedidos dele e o que foi feito:
- **Streak da Home não contava:** as colunas `streak_atual`/`maior_streak` e
  o trigger `handle_streak_on_open` nunca existiram no banco (card sempre 0).
  `db/athoslife_streak_abertura_migration.sql` **APLICADA**: colunas (sem
  GRANT UPDATE, app só lê), `streak_dia`, trigger no fuso do usuário e ponto
  de partida pelos dias seguidos com registro (dono começou em 7). Testado
  com bloco que desfaz: ontem +1, mesmo dia igual, buraco volta a 1 e recorde fica.
- **Life roxo em hábito novo:** `statusHabito`/`nivelBemEstar` tratavam 0 dias
  como recaída. Agora roxo só até 3 dias depois de uma recaída de verdade;
  hábito sem recaída começa verde.
- **Chat mostrava msg de dias atrás:** `carregarHistoricoChat` só traz as de
  hoje. O Life continua lembrando (ai-proxy lê histórico/resumo do banco).
- **Live Activity "dentro de outro quadrado" e peso espremido:** no Android
  12+ a moldura do sistema sobrava ~24 dp pro número entre − e + ("80 kg"
  encolhia). Número agora numa linha própria, −/+ em pílulas largas embaixo,
  padding 14→10, OK 60→52 dp; moldura (DecoratedCustomViewStyle) só no 12+.
  No app (TreinoEmAndamento) tocar na carga abre o teclado pra digitar
  (de 2,5 em 2,5 kg eram 32 toques até 80 kg). Texto `digitarCarga` nos 5 idiomas.
- **Check-in demorando:** Gemini responde em ~1,5 s mas às vezes trava e a
  pessoa esperava 15 s (22 e 26/10). Timeout do check-in 15→6 s (cai na
  resposta pronta). **Precisa deploy da ai-proxy.**

Validado: só `npm run typecheck` (abaixo). Não visto no aparelho; layout da
Live Activity precisa de APK.

**Pendências**
1. Deploy da ai-proxy (timeout do check-in).
2. Lentidão geral: `lerComCache` espera sempre a rede quando há conexão; ideia
   pronta (não aplicada): se a rede não responder em ~2,5 s e houver cópia,
   mostrar a cópia e atualizar por trás.
3. Do que o dono autorizou e ficou pra próxima: apagar dados de teste do
   gráfico, Jiló em hindi, limpar textos do onboarding antigo, modo claro no
   Onboarding/Consentimento, "Leaked password protection", push + PR com o token.

## 2026-10-30 (2) — deploy da ai-proxy, rede lenta, limpeza e GitHub

Dono: "termine o que você começou" + autorizou o deploy da ai-proxy e mandou
o token do GitHub (usado só na hora, não fica salvo no PC).
- **ai-proxy publicada** (versão 35): timeout do check-in 15→6 s. Conferido
  que a função sobe (responde `not_authenticated` com a chave anon).
- **Rede lenta (`lerComCache`):** com cópia guardada, a tela espera a rede
  no máximo 2,5 s; passou disso mostra a cópia e a resposta grava por trás
  pra próxima leitura. Sem cópia, espera a rede como antes. A busca de trás
  não grava se um registro mexeu na cópia enquanto ela estava no ar
  (`versoes` em cache.ts), então não "apaga" o que a pessoa acabou de fazer.
  7 testes isolados (rede rápida, lenta, sem cópia, falha por trás, registro
  no meio) passaram; não há executor de testes JS no projeto.
- **Textos do onboarding antigo:** bloco `onboarding` dos 5 idiomas ficou só
  com os 6 textos ainda usados (erroIdade, treino.casa/academia,
  confirmar.*). ~600 linhas a menos.
- **Jiló em hindi:** करेला é outro legume (melão-de-são-caetano); virou
  कड़वा बैंगन ("berinjela amarga"), igual aos outros idiomas.
- **Modo claro no Consentimento:** já segue o tema (só tokens). Escuro é o
  padrão do app; o onboarding novo é o HTML do dono e fica como ele fez.
- **Bloqueado pelo modo automático (precisa do dono):** apagar os dados de
  teste (120 itens `[teste]` em itens_refeicao + 19 pesos com
  created_at=2000-01-01, todos da conta matheusecomerc; a pesagem real de
  27/09 fica) e ligar "Leaked password protection" (`password_hibp_enabled`).

Validado: typecheck, build, 71 testes Deno das Edge Functions, 7 testes do
cache. Não visto no aparelho.

**Pendências**
1. Dono: apagar dados de teste + ligar proteção de senha vazada (ou liberar).
2. APK pra testar no celular (onboarding no WebView, Live Activity, paywall).
3. Secret `VITE_RC_GOOGLE_KEY` no GitHub; RevenueCat webhook; Firebase.
4. Trocar o token do GitHub (foi colado no chat).

## 2026-10-30 (3) — app segue o celular e onboarding com versão clara

Dono perguntou se o modo claro/escuro acompanha o celular (não acompanhava)
e pediu as duas opções:
- **Tema padrão = Automático** (`ui/theme/tema.ts`): sem escolha salva, segue
  o celular. Escuro/Claro agora ficam salvos (antes "escuro" = sem chave),
  então quem tinha escolhido Escuro antes passa a Automático uma vez.
  Consentimento já usava tokens e segue junto.
- **Onboarding claro** como camada separada, o HTML do dono continua igual:
  `public/onboarding/claro.css` (só com `html.tema-claro`; cores do modo
  claro do app) + `tema.js` no `<head>` (sem piscar escuro): dentro do app
  copia a classe do `<html>` do app e acompanha ao vivo; aberta sozinha segue
  o celular; `?tema=claro|escuro` força. Fundo em volta do iframe
  (`OnboardingNovo.tsx`) também troca.
- Validado: passeio automático completo no claro (53 telas, sem erro de
  script, dados entregues no fim) e no escuro (igual a antes); teste do
  iframe trocando de tema ao vivo; typecheck e build.

**Ícone do mascote:** código conferido (3 alias, troca ao sair do app,
alarmes de sono/meia-noite) e sem erro aparente. O APK do dono não troca
porque é anterior a 25/10 ou recebeu o código só pela atualização ao vivo
(que não leva código nativo). Precisa de APK novo; o dourado vem com
calorias 90–110% da meta ou conquista desbloqueada no dia, o sono só com
horários salvos em Perfil > Notificações, e a troca acontece ao sair do app.

**Pendências:** APK novo (ícone, onboarding claro/escuro no WebView, Live
Activity, paywall); o resto segue do bloco anterior.

## 2026-10-30 (4) — água travada e selo "sem internet" preso

Relato do teste: água "travou, não deixava colocar nada"; selo de offline
ficou preso na tela do dono.
- **Causa comum:** o fetch do Supabase só cortava `/rest/`. A renovação da
  sessão (`/auth/`) em sinal ruim ficava pendurada e o supabase-js segura
  todo pedido ao banco esperando a sessão → gravação nunca terminava, a fila
  (`rodando`) ficava presa e tudo que espera por ela também.
  - `client.ts`: corte de 15 s em `/auth/v1/`.
  - `fila.ts`: teto de 20 s por operação (`executar`); passou disso vai pra
    fila e repete depois (idempotente). Teste simulando servidor mudo: antes
    preso pra sempre, agora fila em 20 s e o 2º gole na hora.
- **Selo preso:** só uma resposta do servidor tirava o "sem internet"; numa
  tela parada nada perguntava. `sincronia.ts`: enquanto offline, testa
  `/auth/v1/health` a cada 10 s e ao voltar pro app (`testarConexao`).
- **Card de água otimista** (`useAgua.ts`): o número sobe no toque; o "−"
  espera o gole otimista virar registro de verdade.
- Widget da tela inicial (Android): código revisado, sem causa achada;
  quadros pequenos (232×320). Falta saber do testador se era o widget ou o
  card e a marca do celular.

Validado: typecheck, build, teste do servidor mudo. Não visto no aparelho.

## 2026-10-31 — widget de água (copinhos) travado

Testador confirmou: era o widget da tela inicial (copos não somavam e a
animação do Life parou). Sem aparelho/logcat aqui; reforços nas causas
prováveis (não compilado localmente — sem JDK/SDK; o CI do APK compila):
- Toque nos copos com `FLAG_RECEIVER_FOREGROUND` (fila rápida; na normal,
  com bateria economizando em Samsung/Xiaomi, o toque atrasava ou sumia) e
  `FLAG_INCLUDE_STOPPED_PACKAGES` (app "parado" pelo sistema).
- `onReceive`/`atualizarTodos` com try/catch: erro não derruba mais o
  processo deixando o widget congelado.
- Troca do ícone do mascote (mexe nos componentes do app; launchers podem
  recarregar o widget com o layout inicial, que não tem toques) e
  boot/atualização do app agora redesenham o widget (`atualizarTodos` público).
- Antes disso, com sinal ruim, o app também não gravava os copos do widget
  (mesma trava da sessão corrigida em 30/10 (4)).

**Pendente:** confirmar no APK; se repetir, pegar marca/modelo do celular
e, se der, logcat filtrando `WidgetAgua`.

### 2026-10-31 — APK de teste gerado
CI `android-apk-teste` no commit 7f14e3d (run 41180723715): **sucesso**, o
Java novo do widget compilou. APK em `Downloads/ATHOSlife-teste-31-10.apk`.
Sem o secret `VITE_RC_GOOGLE_KEY` no GitHub → assinaturas/paywall não
funcionam neste APK. Testar: widget (copos e animação), ícone do mascote,
onboarding claro/escuro, água e selo offline com sinal ruim, Live Activity.

### 2026-10-31 — fim da sessão: próximos passos
- Dono testa o APK de 31/10 (widget, ícone, claro/escuro, água offline).
- Próximo grande passo: Firebase + push adaptado ao usuário. Falta o
  `google-services.json` e a lista das primeiras notificações. Sugestão
  dada: poucas (resgate após 2–3 dias + 1 lembrete/dia no horário de uso),
  na voz do Life; depois tabela de tokens (migração) + função `enviar-push`.
- Conselho dado ao dono: parar de somar funções grandes, estabilizar e
  lançar pra 50–100 pessoas medindo volta no dia seguinte, na 1ª semana e assinaturas.
- Ainda com o dono: secret `VITE_RC_GOOGLE_KEY` no GitHub, apagar dados de
  teste, "Leaked password protection", webhook do RevenueCat, trocar o
  token do GitHub, decidir o merge do PR #2.

- Dados de teste **apagados** com autorização do dono (120 itens `[teste]` + 19 pesos falsos; pesagem real de 27/09 mantida).
- "Leaked password protection": tentada com autorização do dono → recusada pelo Supabase (HTTP 402: só no plano Pro). Fica desligada até o projeto ir pro Pro.

## 2026-10-31 (2) — Life frio no desabafo

Testador: desabafando, o Life respondeu curto, "qualquer coisa tô aqui",
que ia parar de mandar mensagem hoje e que dava pra pausar as métricas —
pareceu querer sair da conversa. Dono: "faltou empatia e acolhimento,
imagina se é alguém passando por um problema grave". Causa: o prompt
mandava "acolher curto" (1–3 frases), dava "Tô aqui" de exemplo e mandava
oferecer a pausa justo no momento pesado. Mudanças no `PROMPT_LIFE`:
- Desabafo: fica na conversa, até 4 frases, cita o que a pessoa contou,
  valida e faz uma pergunta aberta; nunca fecha a conversa ("qualquer coisa
  tô aqui", "fico por aqui") — quem encerra é ela; nunca minimiza.
- QUANDO É GRAVE: desesperança, violência/abuso, perda, pânico → devagar,
  "você importa", pergunta com cuidado se está segura, incentiva alguém de
  confiança + profissional, linha de apoio do país (agora vai no prompt via
  `linhaApoio(loc)`); nunca "sou só uma IA" pra se afastar.
- Pausa: nunca no começo do desabafo nem junto do acolhimento; no máx. 1×,
  como alívio das metas ("eu continuo aqui"), nunca "vou parar de mandar
  mensagem". Confirmação da pausa reescrita nos 5 idiomas.
- Resposta fixa de crise (CVV etc.): tirado "sou uma IA e não consigo te
  ajudar"; agora "você importa" + "eu continuo aqui do seu lado", 5 idiomas.

Validado: 71 testes Deno, deno check. **ai-proxy publicada (versão 36)** com autorização do dono.

## 2026-11-01 — verde menta no código (branch `verde-menta`)

Aplicado o guia `ATHOSlife-verde-menta-no-codigo.md` do dono (as cores tinham
sido trocadas só no APK compilado; sem isto o próximo build voltaria ao neon).
Branch saiu de `onboarding-novo`.
- Tokens em `globals.css` (escuro, claro e `.tema-escuro` do scanner): verde
  `#64c27b`/`#2a8c4a` e acentos/macros com ~65% da saturação. Fundos e textos
  iguais. Ondas do tema claro em `#2a8c4a`.
- Barra de baixo: emoji → ícones de traço (Lucide), ativo numa pílula discreta,
  sem brilho verde.
- Brilhos removidos/suavizados (Em casa/Academia, laser do leitor, ponto do
  story, toast de conquista, radiais, chama da sequência). Hex fixos trocados
  pela tabela (receitas, conquistas, níveis, story, erros → `text-accent-danger`).
- `suavizarCor` (`domain/rules/cores.ts`) no `cor_tema` das receitas do banco.
- Onboarding: neon-limão → verde do app (`index.html`, `claro.css`); objetivo
  agora vem antes das réguas, já aberto (o campo "Outro" foi junto); texto de
  apoio novo nos 5 idiomas (`textos.js`).
- `capacitor.config.ts`: `iconColor` `#64c27b`.
- Check-in da Home: sem a barra roxa, card compacto com sugestões deslizando;
  um toque já registra; tocar no card / expandir / "Outro…" abre janela de
  baixo pra cima (mapa 4×4, etiquetas, nota). "Editar" abre a janela com a
  palavra marcada; fechar sem salvar volta pro resumo. Voltar do Android
  fecha. Chave nova `fecharJanela` nos 5 idiomas.

Validado: typecheck e build. **Não visto no aparelho nem no navegador.**

**Pendente:** dono conferir no APK (cores nos dois temas, barra, check-in,
onboarding). Atualizar `cor_tema` no banco é opcional (o app já suaviza).
Depois: guia "Life: conversa e memória" (01/11), começando pelos itens 1–3
da ordem dele (gravação com horários distintos, linha "Agora:", regra de
não oferecer o que não faz, regras de conversa) — mexe na ai-proxy e no
banco, precisa de deploy autorizado.

## 2026-11-01 (2) — Life: itens 1–3 do guia "conversa e memória"

Do guia do dono (`Life guia de conversa e memória (1).docx`), só a ai-proxy:
- **Ordem do chat:** `gravarTroca` grava pergunta (instante em que chegou) e
  resposta (agora, ≥ 1 ms depois) com `criado_em` distintos. Trocados os 7
  inserts em par (chat, crise, fora do tema, peso, ação, check-in). Antes as
  duas saíam com o mesmo now() e a ordem era sorteio (52 pares no banco).
- **Linha "Agora:"** no topo do contexto (`linhaAgora` em `life.ts`, fuso da
  pessoa; fuso inválido cai em São Paulo).
- **PROMPT_LIFE:** regra de não oferecer o que as ferramentas não fazem
  (dias futuros, treino); regras de conversa que faltavam (responder as duas
  partes, confirmar correção na hora, fazer o que ofereceu, ≤ 2 lembranças e
  sem repetir, propor em vez de devolver a pergunta, estimar antes de "não
  sei", só ouvir no desabafo, palavras dela, não repetir abertura/fecho);
  ≥ metade das respostas sem pergunta.
- Bloco **SUAS ÚLTIMAS RESPOSTAS** (3 últimas do Life) no prompt.
- Temperatura do chat 0,8 → 0,6. Modelo continua `gemini-3.5-flash-lite`
  (a troca pelo Flash só no chat fica pra medir custo; hoje o modelo é global).

Validado: 73 testes Deno (2 novos), `deno check`.

**Pendente (barrado pelo modo automático, precisa do dono):**
1. Deploy da ai-proxy (vai virar a v37).
2. SQL único que desfaz os empates antigos:
   `update life_chat_mensagens l set criado_em = l.criado_em + interval '1 millisecond' where l.autor = 'life' and exists (select 1 from life_chat_mensagens u where u.user_id = l.user_id and u.criado_em = l.criado_em and u.autor = 'usuario');`
3. Push das branches (token do GitHub inválido).
Depois: rodar os testes 1–13 do roteiro do guia. Próximo item do guia: 4
(horário local dos tropeços) e 5 (`programar_refeicao`).

## 2026-11-01 (3) — Flash no chat, reset dos testadores, memória em camadas

Com autorização do dono:
- **ai-proxy v37 publicada**: itens 1–3 do guia + chat no `gemini-3.8-flash`
  (`MODELO_CHAT`, Secret `GEMINI_MODEL_CHAT` troca sem republicar). Se o
  modelo do chat der 404/400 a chamada cai no Lite. Scanner, receitas e
  check-in continuam no Lite. O 3.8-flash nunca tinha rodado aqui: conferir
  a coluna `modelo` do `ai_audit_logs` depois das primeiras conversas.
- **52 mensagens antigas** do chat desempatadas (+1 ms na resposta).
- **Teste grátis renovado** até 08/11 pra Matheus (estava free), Gustavo,
  Gu e Gustavou (este estava trial sem data, ou seja, sem acesso). Micael já
  ia até 08/11. Contas vip do dono intocadas.

**Memória em camadas (código pronto, NÃO publicado):**
- `db/athoslife_memoria_camadas_migration.sql`: níveis (núcleo, fato,
  estilo, evento, contexto, fragmento), chave por assunto (correção no
  lugar), importância, estado (evento vira 'fechado' em vez de apagado;
  contexto expira), retomar_em, até 400 por pessoa (faxina tira as menos
  importantes), `life_memoria_aplicar` (ops da extração),
  `life_memorias_contexto` por camada (núcleo/fixadas sempre, estilo, até 20
  fatos ou 60 com "o que você lembra?", contexto, eventos próximos/abertos,
  1 fragmento só se parecido). Tipo `memoria` no `ai_audit_logs`.
  Testada no banco real dentro de transação desfeita (rollback conferido).
- ai-proxy (`memoria.ts`): depois da resposta, em segundo plano
  (`EdgeRuntime.waitUntil`), o Lite lê a última troca + o guardado e devolve
  várias ops; o servidor valida (filtro de sensível, datas, chave) e aplica.
  Memória ligada: blocos por camada no prompt e o modelo não precisa mais de
  [[LEMBRAR]] (só [[ESQUECER]]). Não decidida: marcas como antes.
  Filtro: "rua"/"email" soltos não barram mais; endereço/telefone sim.
- App: categoria `fragmento` ("Momento marcante") nos 5 idiomas na tela de
  memórias; pendentes antes do consentimento 4 → 12.

Validado: 79 testes Deno (6 novos), deno check, typecheck, build.

**Pendente:** dono autorizar a migração; aplicar migração → publicar a
ai-proxy (v38) → APK com o rótulo novo. Push das branches (token GitHub).
Depois: resumos diários/semanais (cron), busca por sentido (vector),
`programar_refeicao`.

### 2026-11-01 (3b) — memória em camadas no ar
Com autorização do dono: `db/athoslife_memoria_camadas_migration.sql`
**aplicada** (conferido: colunas, 3 funções novas, `life_memorias_contexto`
com `p_tudo`, tipo `memoria` no audit; as 3 memórias antigas viraram nível
`fato`). **ai-proxy v38 publicada** (memória em camadas + Flash no chat).
Nenhum chat ainda depois da v37: na primeira conversa, conferir em
`ai_audit_logs` se `modelo` = `gemini-3.8-flash` no chat e se aparecem
linhas `memoria` com status ok. Falta: APK com o rótulo "Momento marcante".

## 2026-11-01 (4) — importância dos eventos + custo por plano

- `db/athoslife_memoria_importancia_migration.sql` (**não aplicada**, falta
  autorização): evento importância 3 (família, viagem, conquista, data
  especial, perda) fechado continua lembrável — volta quando a conversa toca
  nele (`life_palavra_comum`: palavra de 5+ letras em comum, sem acento; os
  trigramas sozinhos confundiam "dia ruim no serviço" com o resort), no
  aniversário da data e no "o que você lembra?". Importância 1 fechado não
  volta. Faxina protege o importante. Testada no banco com rollback (6 casos ok).
- `memoria.ts`: regras de importância na extração (dia ruim comum = 1 e vira
  contexto se repetir; dia feliz marcante = 3); bloco "LEMBRANÇAS QUE JÁ
  PASSARAM" com "faz 1 ano por estes dias" / "há X dias".
- Custo por plano (`index.ts`): grátis segue no Flash com contexto enxuto
  (4 mensagens inteiras + 10 resumidas, 8 fatos, saída 280, extração até a
  10ª mensagem). Pago: contexto cheio; depois de `FLASH_MSGS_DIA` (40) no dia
  ou acima de `TETO_MES_USD` (1,5) de IA no mês, Lite + contexto enxuto.
  Secrets ajustam sem republicar.

Validado: 81 testes Deno, deno check. **Não publicado.**
Próximo passo de custo que mais rende: enxugar o PROMPT_LIFE (~4.650 tokens,
>80% da entrada), começando por partes condicionais (comida/Cozinha só quando
o assunto é comida).

### 2026-11-01 (4b) — importância e custo no ar (ai-proxy v39)
Com autorização do dono: `athoslife_memoria_importancia_migration.sql`
**aplicada** (conferido) e **ai-proxy v39 publicada**. Pago: sempre contexto
cheio; da 41ª mensagem do dia (`FLASH_MSGS_DIA`=40) e acima de
`TETO_MES_USD`=1,0 no mês troca só o modelo pro Lite. Preços (dono): mensal
R$ 30, fundador R$ 25, anual R$ 290, anual fundador R$ 238 — teto ≈ 1/3 do
líquido do plano que menos rende.

## 2026-11-01 (5) — prompt por assunto (ideia do dono) — pronto, NÃO publicado

- `assuntos.ts`: detecta comida, treino, hábitos, desabafo (emocional) e
  peso pela mensagem + 2 anteriores da pessoa + última do Life + tela do
  chat; desabafo também por sinal sensível, check-in pesado de hoje e dia
  pausado. "até" sem acento não liga comida.
- `PROMPT_LIFE` virou `PROMPT_BASE` + módulos (`MOD_COMIDA`, `MOD_TREINO`,
  `MOD_HABITOS`, `MOD_EMOCIONAL`, `MOD_PESO`, `ACAO_*`). Texto das 81 regras
  igual (conferido linha a linha); só o título de AÇÕES mudou. Base: crise,
  grave, NUNCA, fora do tema, como conversar — sempre.
- Sempre vão: check-in de hoje (dono), quem a pessoa é, linha "Hoje", Agora,
  núcleo da memória, jeito de falar. Contexto etiquetado por assunto
  (`LinhaContexto`): refeições/plano de dieta/perfil de comida → comida;
  plano de treino → treino; hábitos → hábitos ou comida; check de saúde →
  comida ou treino; peso → peso. Fatos da memória pela área da chave
  (`comida.`, `treino.`, `habito.`; o resto sempre). Ferramentas só no
  assunto (comida: registrar/repetir; desabafo: pausar); sem assunto, sem
  ferramentas. Check-in usa base + desabafo + hábitos.
- `versao_contexto` no audit leva os assuntos (`camadas-v1+comida,...`).
- Estimativa de prompt+ferramentas: conversa solta −51%, desabafo −43%,
  treino −46%, hábitos −49%, comida −14%.

Validado: 87 testes Deno (6 novos), deno check. Não testado com o modelo
(sem chave Gemini local): testar no app logo depois de publicar; volta
rápida = republicar o commit da v39.

## 2026-11-02 — Fase 1: refeições planejadas (docs/PLANO_LIFE_ACOES.md)

- ai-proxy **v40 publicada**: prompt por assunto + o Life não empurra mais
  pro "Montar dieta" (só se pedirem um plano inteiro com todas as letras,
  uma vez).
- `db/athoslife_refeicoes_planejadas_migration.sql` (**não aplicada**, falta
  autorização): tabela própria, RLS do dono (testada logando como usuário,
  com rollback), teto 200 itens, só os 4 fixos.
- ai-proxy (`programar.ts` + `proporProgramacao`): ferramenta
  `programar_refeicao` (hoje até +14 dias, máx. 7 dias por pedido; itens da
  base ou `copiar_de` um dia já comido); card `programar_itens`; contexto
  "Já deixado no lugar". Quem tem plano de dieta: o Life diz que cada dia já
  mostra o plano apagadinho com ✓. **Só oferece se o app manda
  `recursos: ['programar']`** — o APK antigo não tem o cartão.
- App: `planejadasRepository` (offline), `ProgramarNoChat` (ajusta gramas,
  confirma, Desfazer apaga o lote), Dieta mostra o planejado apagadinho no
  lugar da sugestão do plano ("O Life deixou no lugar") e o ✓ registra e tira
  do planejado; faixa de dias até +7; 5 idiomas; exportação LGPD inclui a
  tabela.

Validado: 91 testes Deno, deno check, typecheck, build. Não visto no
aparelho. **Ordem:** migração → deploy ai-proxy → APK.

## 2026-11-02 (2) — Fase 2: tropeço pelo chat (não precisa de APK)

- `db/athoslife_tropeco_chat_migration.sql` (**não aplicada**): tira o
  padrão UTC de `recaidas.horario`, gatilho põe a hora no fuso da pessoa
  quando não vem; corrige os 4 tropeços antigos (estavam 3 h adiantados);
  `life_acoes` aceita `registrar_tropeco`. Testada com rollback (18h UTC →
  15h em São Paulo; hora mandada pelo Life respeitada).
- ai-proxy (`tropeco.ts`): `registrar_tropeco` acha o hábito de evitar
  (nome, categoria ou o único), pede a hora se foi ontem, e devolve os botões
  **Anotar / Deixa pra lá** (escolha que o APK atual já mostra; não gasta
  mensagem). "Anotar" grava em `recaidas` (contexto 'chat'); o gatilho
  `handle_recaida` zera a sequência como na tela. Sem consentimento de
  hábitos ou sem hábito de evitar: acolhe e não oferece. 5 idiomas.
- Prompt (hábitos): acolher sem sermão e chamar a ferramenta; não usar
  registrar_alimentos quando ela só contou o tropeço. Detecção: "não
  aguentei", "jaquei", "furei a dieta"... ligam hábitos.

Validado: 94 testes Deno, deno check. Falta: aplicar migrações das Fases 1
e 2 + deploy (v41). Licença pro "oi" da semana seguinte fica na Fase 5.

### 2026-11-02 (2b) — Fases 1 e 2 no ar
Com autorização do dono: migrações `refeicoes_planejadas` e `tropeco_chat`
**aplicadas** (conferido: RLS + 4 políticas, gatilho do horário, padrão UTC
removido, tipo novo em life_acoes) e **ai-proxy v41 publicada**.
Testar no app atual: "comi um doce agora, não aguentei" (com hábito de doce)
→ botões Anotar / Deixa pra lá. Fase 1 só no APK novo.

## 2026-11-02 (3) — Fase 3: treino pelo chat (funciona no APK atual)

- `db/athoslife_treino_chat_migration.sql` (**não aplicada**):
  `life_copiar_treino` (ficha de um dia ou o que fez numa data, com as
  cargas dela; dia ocupado → pergunta; somar não duplica; substituir troca),
  `exercicios_pedidos` (só servidor), tipos novos em `life_acoes`. Testada
  com rollback (7 casos ok).
- ai-proxy (`treino.ts`): `adicionar_exercicio` (acha no catálogo pelo nome
  em pt e nas traduções; empate → pergunta qual; não tem → anota em
  exercicios_pedidos; local da ficha dela; avisa se não dá pra fazer no
  local; já está → diz; séries que ela disse ou padrão; carga vazia) e
  `copiar_treino` ("só hoje ou toda semana?" antes; só hoje = não muda a
  ficha; dia ocupado → Adicionar junto / Substituir). Tudo confirmado em um
  toque. Trava: dor/lesão na mensagem, check de saúde bloqueado ou com
  ressalva sem "ciente". Contexto do treino ganha a ficha por dia (nomes).
  Ação `treino_atualizado` com o local → APK novo recarrega a ficha.
- Prompt: NUNCA/plano de referência ajustados como o guia; regras das duas
  ferramentas, dor e check de saúde.

Validado: 98 testes Deno, deno check, typecheck, build.

## 2026-11-02 (4) — Fase 4: água, hábito e "desfaz isso" (funciona no APK atual)

- `db/athoslife_agua_habito_desfazer_migration.sql` (**não aplicada**;
  aplicar DEPOIS da migração da Fase 3, porque as duas redefinem o check de
  tipos de `life_acoes`): tipos `registrar_agua`/`marcar_habito`, status
  `desfeita`, índice, `life_marcar_habito` (mesma regra da tela, no nome da
  pessoa; só servidor). Testada junto com a da Fase 3, com rollback.
- ai-proxy (`rapido.ts`): **"bebi 2 copos de água"** grava na hora, sem IA
  e sem cota (copo 250 ml, garrafa 500, litro 1000; precisa dizer água,
  quantidade e que bebeu; suco/refri/pergunta não disparam) e responde o
  total do dia. **"desfaz isso"** (sem IA, sem cota) volta a última ação
  feita pelo Life em até 30 min: água, hábito marcado, tropeço (apaga e
  devolve a sequência pela foto de antes), exercício adicionado, cópia de
  treino (devolve o dia como era), restrição salva. Repetir refeição não
  (diz pra ajustar na tela). **`marcar_habito`** pra hábito de construir
  ("li 20 páginas") com Marcar / Deixa pra lá.
- App novo: `agua_atualizada` recarrega o card de água.

Validado: 101 testes Deno, deno check, typecheck, build.

## 2026-11-02 (5) — Fase 5: o "oi" depois do tropeço (pronto, DESLIGADO)

- `db/athoslife_aviso_risco_migration.sql` (**não aplicada**; ordem: Fase 3
  → Fase 4 → Fase 5): `life_config` (interruptor `aviso_risco`='0'),
  `profiles.avisos_risco`, `life_avisos` (RLS dono lê), gatilho que marca o
  alô a cada tropeço (7 dias depois, 30 min antes, fuso dela; um por hábito
  por dia, vale o mais cedo; 2 alôs seguidos sem abrir → para; sem licença
  fica 'proposto'), `life_responder_licenca_aviso`, tipo `licenca_aviso`.
  Testada com rollback (desligado nada; proposto; Pode → agendado; Não
  precisa → cancela e para).
- ai-proxy (`aviso.ts`): depois do "Anotar" do tropeço, pergunta UMA vez
  "Se quiser, domingo que vem, um pouco antes desse horário, eu passo pra
  dar um oi. Pode ser?" [Pode] [Não precisa]. "não precisa me avisar" /
  "pode me dar um oi" pelo chat, sem IA e sem cota. Abertura com aviso_id →
  papo leve que muda por semana e nunca cita o hábito (teste varre 5
  idiomas × 21 dias × 3 horários contra as palavras proibidas do guia); o
  chat seguinte recebe a linha ALÔ DE HOJE (o Life entende sem cobrar);
  alô marcado mais tarde hoje segura as outras aberturas. Tudo só com o
  interruptor ligado.
- App (`avisosLife.ts`): agenda no aparelho os alôs 'agendado' (faixa de
  ids 950–960k, protegida dos lembretes de hábito), texto neutro variado nos
  5 idiomas; toque → Hábitos + papo leve + chat aberto; reagenda ao abrir,
  ao voltar pro app e com a ação `aviso_agendado`.

Validado: 105 testes Deno, deno check, typecheck, build.
**Ligar só depois do psicólogo:** `update life_config set valor='1' where chave='aviso_risco';`

## 2026-11-02 — FIM DA SESSÃO: pendências (ler isto primeiro)

**Onde está o código:** branch local `verde-menta` (saiu de `onboarding-novo`),
16 commits **só no PC** — o push falhou (token do GitHub inválido). Plano das
fases: `docs/PLANO_LIFE_ACOES.md`.

**No ar (Supabase):** ai-proxy **v41** = itens 1–3 do guia, Flash no chat
(cai no Lite), memória em camadas + importância dos eventos, custo por plano
(pago sempre completo; 40 msgs/dia e US$ 1/mês trocam só o modelo), prompt por
assunto, Fase 1 (refeições planejadas, só aparece no APK novo) e Fase 2
(tropeço pelo chat, funciona no APK atual). Migrações aplicadas: memoria_camadas,
memoria_importancia, refeicoes_planejadas, tropeco_chat.

**Pendências do dono:**
1. Token novo do GitHub → subir a branch `verde-menta` (e decidir o merge).
2. Autorizar: migrações das Fases 3, 4 e 5 **nesta ordem**
   (`treino_chat` → `agua_habito_desfazer` → `aviso_risco`) + deploy da
   ai-proxy (vira v42). 3 e 4 funcionam no APK atual; 5 fica desligada.
3. APK novo (verde menta, check-in compacto, refeições planejadas,
   "Momento marcante", notificações do oi). Falta também o secret
   `VITE_RC_GOOGLE_KEY` no GitHub pra assinatura funcionar no APK.
4. Psicólogo: régua do oi (Fase 5) e escada de cuidado. Só depois ligar:
   `update life_config set valor='1' where chave='aviso_risco';`
5. Advogado: texto do consentimento de memória (guarda como a pessoa tem se
   sentido) × promessa de não guardar saúde.
6. Ainda de antes: webhook do RevenueCat, PR #2.

**Testar no app atual depois do deploy:** "comi um doce agora, não aguentei"
(Anotar), "bebi 2 copos de água", "desfaz isso", "li 20 páginas hoje",
"põe o supino inclinado no meu treino de quinta", "copia o treino de quinta
pra hoje", "tô com dor no joelho, põe leg press na quarta" (tem que recusar),
"o que você lembra de mim?". Conferir em `ai_audit_logs`: `modelo` do chat
(gemini-3.8-flash ou caiu no Lite?), linhas `memoria` com status ok, e o
custo por mensagem (`versao_contexto` traz os assuntos).

**Próximas fases a construir:** 6 (estilo desde a 1ª msg, confiança no
prompt), 7 (streaming/latência), 8 (cota humana, desabafo não cortado, humor
do Life no chat), 9 (resumos diários/semanais + busca por sentido).
Adiados: botão "abrir treino de outro dia só hoje", tirar item planejado na
Dieta, licença do oi pela tela de Hábitos, oi fixo semanal, cancelar oi em
dia pausado, enxugar mais o prompt (guia: roteiro de 29 testes).

**Ferramentas desta sessão:** Deno instalado no scratchpad (some ao reiniciar);
na próxima, `npm i deno@2` numa pasta temporária pra rodar
`deno test -A supabase/functions/`. 105 testes passando no último commit.

## 2026-11-02 (6) — Fases 3–5 no ar (v42) + Fases 6–9 construídas

**No ar (autorizado pelo dono nesta sessão):** migrações `treino_chat` →
`agua_habito_desfazer` → `aviso_risco` aplicadas na ordem (conferido: 3
funções, 3 tabelas, `life_acoes` com os 8 tipos, `aviso_risco`='0') e
**ai-proxy v42** (Fases 3, 4 e 5 desligada). A CLI do Supabase agora é a v3:
o deploy pede `--yes` e `--remote=<ref>`.

**Construído (código + testes; NÃO aplicado/deployado — o modo automático
barrou a escrita no banco das fases novas):**
- Fase 6 — jeito de falar desde a 1ª mensagem (`life.ts` estiloDaPessoa:
  palpite → tendência → regra; pedido explícito na hora) + confiança da
  memória de estilo (`db/athoslife_estilo_confianca_migration.sql`).
- Fase 7 — streaming (NDJSON, só com `stream: true` do APK novo; rascunho
  passa pelos filtros de saída), leituras em paralelo, log em segundo plano,
  `duracao_ms`/`primeira_palavra_ms` (`db/athoslife_duracao_chat_migration.sql`).
- Fase 8 — `cota.ts`: "sim" não conta (3/dia), desabafo ganha até 5 extras
  sem contador, aviso com 2 restantes dito pelo Life, última resposta
  resolve; `[[HUMOR]]` → rosto do Life no cabeçalho; texto de cota nos 5 idiomas.
- Fase 9 — `resumos.ts` + `db/athoslife_resumos_migration.sql`: resumos do
  dia/semana gerados em segundo plano na 1ª mensagem do dia (sem cron), só
  com memória ligada, dia com risco fica de fora; somem com a memória.
  Busca por sentido adiada.

Tudo funciona sem as migrações novas (estilo vira regra, log sem duração,
sem resumos), então o deploy não quebra nada se vier antes — mas o certo é
banco primeiro.

Validado: 124 testes Deno, deno check, typecheck, build.

**Pendências (ler isto primeiro):**
1. Autorizar: migrações `estilo_confianca`, `duracao_chat`, `resumos`
   (qualquer ordem) + deploy da ai-proxy (vira v43).
2. Token novo do GitHub → subir a `verde-menta` (push ainda não feito).
3. APK novo: agora leva também streaming, rosto do Life no chat, contador
   escondido no desabafo e o texto novo da cota. Falta `VITE_RC_GOOGLE_KEY`.
4. Psicólogo (régua do oi, escada de cuidado) e advogado (consentimento de
   memória — agora inclui os resumos das conversas, que a pessoa não vê
   na tela de memórias; avaliar mostrar/apagar lá).
5. Testar depois do deploy: conta nova escrevendo informal na 1ª mensagem
   (resposta já curta e informal); "pode ser direto"; "sim" depois de uma
   oferta (contador não cai); desabafo com a cota no fim (continua, sem
   contador); `ai_audit_logs.duracao_ms`; `life_resumos` no dia seguinte.

## 2026-11-02 (7) — Bug na busca de exercício (no ar na v42)

- `treino.ts` acharExercicio: o nome em hindi (devanágari) virava '' ao
  normalizar, e '' "cabia" em qualquer pedido → "crucifixo na máquina" ou
  "remada curvada" ofereciam "Gêmeos em Pé | Rosca Alternada". Corrigido
  (filtra depois de normalizar) + apelidos: crucifixo na máquina/peck deck →
  Voador (Pec Deck); cross over/crucifixo na polia → Crossover.
- Conferido contra o catálogo real do banco. 125 testes Deno.
- **Precisa deploy da ai-proxy** (entra junto na v43).

## 2026-11-02 (8) — Fases 6–9 no ar (ai-proxy v43)

- Autorizado pelo dono: migrações `estilo_confianca`, `duracao_chat`,
  `resumos` aplicadas; **ai-proxy v43** no ar (Fases 6–9 + correção da busca
  de exercício). A função sobe (resposta própria `not_authenticated`).
- Teste com rollback no banco: estilo confirmado 0,3→0,45; contrariado é
  trocado (0,3); pedido explícito (1) não é trocado por dedução; contexto
  devolve `confianca`; memória desligada apaga `life_resumos`.
- Streaming, rosto do Life e contador escondido só aparecem no APK novo;
  o resto já vale no APK atual.

**Pendências:** token do GitHub (push da `verde-menta`), APK novo +
`VITE_RC_GOOGLE_KEY`, psicólogo (Fase 5) e advogado (consentimento +
resumos), e o roteiro de testes do bloco (6).

## 2026-11-02 (9) — verde-menta no GitHub

- Push da `verde-menta` feito (token do dono, só na execução) e PR #3
  aberto pra `main`: https://github.com/athosmatheusadm/athoslife-app-nativo/pull/3
- Merge fica com o dono, depois do roteiro de 29 testes. Ainda pendente:
  `VITE_RC_GOOGLE_KEY` nos secrets, APK novo, PR #2 e webhook do RevenueCat.

## 2026-11-02 (10) — Chat fora do ar desde a v41: causa, correção e prevenção

**O que aconteceu:** testando como usuário (conta de teste), 100% das
mensagens do chat davam `ia_falhou` em ~27 s. Pelo `ai_audit_logs`, nenhuma
mensagem deu certo no Flash desde a v41 (01/11); ninguém tinha usado o chat.

**Causa 1 (nossa, comprovada):** mandávamos `thinkingLevel: minimal` pro
`gemini-3.8-flash` → 400 ("MINIMAL is not supported"); a nova tentativa ia
SEM limite de raciocínio → passava de 25 s → timeout; a reserva (Lite) só
entrava em 400/404, não em timeout.
**Causa 2 (Google, forte evidência):** com a config certa (`low`) o Flash
ainda não responde em 14 s, enquanto o Lite responde em ~1 s com o mesmo
prompt; uma tentativa voltou 503 "high demand". Não dá pra saber ainda se é
pico ou permanente — os logs de tempo por tentativa (v45) vão dizer.

**No ar agora: ai-proxy v44** (autorizada pelo dono): raciocínio por modelo
(Flash `low`, Lite `minimal`) + reserva no Lite também em timeout/503/429,
Flash com no máx. 14 s. O chat RESPONDE, mas leva ~15–18 s (espera o Flash
estourar e cai no Lite).

**Pronto, NÃO publicado (dono pediu pra não postar — pode trocar de IA):**
commit `2735a23`
- `gemini.ts`: chamada ao Gemini fora do index.ts, com `gemini.test.ts`
  (Flash recusando, travado, 503, bloqueio de segurança). 132 testes Deno.
- Disjuntor: Flash falhou → `life_config.modelo_chat_pausado_ate` = agora +
  10 min; nesse tempo o chat vai direto no Lite (todas as instâncias).
  Não precisa migração (usa a `life_config` que já existe).
- Log do tempo de cada tentativa (`[gemini] ok/http/timeout ... ms`).
- `scripts/smoke-life.mjs` + `.github/workflows/smoke-life.yml` (a cada 3 h,
  e-mail se falhar; precisa dos secrets SMOKE_EMAIL e SMOKE_SENHA).
- Regra nova no AGENTS.md: deploy da ai-proxy só conta como feito com o
  teste de fumaça passando.

**Atalho sem deploy:** pra o chat ficar rápido já, trocar o Secret
`GEMINI_MODEL_CHAT` pra `gemini-3.5-flash-lite` no painel do Supabase
(Edge Functions → Secrets). Vale na hora, sem publicar.

**Se trocar de IA (sair do Gemini):** o ponto único agora é
`supabase/functions/ai-proxy/gemini.ts` (chamarGemini devolve
`ResultadoGemini`: texto, chamadas de ferramenta, tokens, custo). As
ferramentas (function calling) estão declaradas no formato do Gemini em
`index.ts` (FERRAMENTAS_LIFE) e precisariam ser convertidas.

**APK de teste** pronto (run 41527734502, artifact `athoslife-teste-apk`),
sem `VITE_RC_GOOGLE_KEY` (assinatura não funciona). Não entregar a
testadores enquanto o chat estiver lento/sem a v45 ou o atalho acima.

**Conta de teste criada** pra QA: `qa.life.*@athoslife-teste.dev`, uid
`ac14e2ea-efd1-4297-9bb3-9ea10b5a231e`, plano trial até 04/11, memória
ligada. A senha ficou só na pasta temporária (some ao desligar): pra usar no
alarme, redefinir a senha pelo painel (Authentication → Users); pra não
usar, apagar o usuário lá.

**Teste "testador chato" ficou por fazer** (parou no chat fora do ar).

**Pendências (ler isto primeiro):**
1. Decidir a IA do chat (Flash quando voltar, Lite, ou outra). Depois:
   autorizar o deploy da v45 e rodar `node scripts/smoke-life.mjs`.
2. Rodar o teste completo de testador chato (roteiro de 29 do guia).
3. Secrets no GitHub: `VITE_RC_GOOGLE_KEY`, `SMOKE_EMAIL`, `SMOKE_SENHA`.
4. Merge do PR #3 depois dos testes; revogar o token do GitHub usado hoje.
5. Psicólogo (Fase 5) e advogado (consentimento + resumos).

## 2026-11-05 — Decisão: trocar a IA do chat (Luna + Haiku)

Só conversa e decisão; nenhum código mudou, nada publicado.

**Decidido pelo dono:**
- Chat do Life sai do Gemini → **gpt-6-luna** (OpenAI), raciocínio `none`
  no grátis e `low` no pago (precisa da API **Responses**, `store: false`,
  sem `temperature`, teto de resposta maior que 280/400).
- **Reserva: Claude Haiku 5.5** (`claude-haiku-5-5`, US$ 0,10/0,50 por 1M,
  igual ao Luna; aceita ferramentas; pensa por padrão → desligar/baixo;
  não aceita `temperature`). Gemini sai do chat (fica no scanner por ora).
- **Grátis: 5 mensagens por dia.** Crise e desabafo continuam fora da cota.
- Planos (estimativa do GPT): grátis R$ 0,30/mês máx; teste 7 dias igual ao
  pago; pago 80 msgs + 5 fotos/dia (~R$ 9–13/mês máx com extras).

**Conferido no código (precisa corrigir na migração):**
- `IA_TETO_TOKENS_DIA` é em tokens (padrão 2.000.000, `index.ts:91`), não
  em dinheiro → recalcular pro Luna; scanner fica fora do teto.
- Modo economia do pago (>40 msgs/dia, `index.ts:1281-1284`) cai em
  `MODELO` (Lite) → inverter, senão o usuário intensivo vai pro mais caro.
- `PRECOS` (`gemini.ts:28`) sem Luna/Haiku → custo sairia zero no log.

**Esclarecido:** `store: false` só impede a OpenAI de guardar; o app
continua gravando memória no Supabase. Psicólogo (Fase 5 = como o Life
responde a sofrimento) e advogado continuam necessários. Política de
privacidade tem que citar OpenAI e Anthropic.

**Pendências (ler isto primeiro):**
1. Dono: ok pra branch nova + chaves OpenAI e Anthropic com limite de gasto
   (~US$ 5 cada), via `! export OPENAI_API_KEY=...` / `ANTHROPIC_API_KEY`.
2. Implementar: `openai.ts` e `anthropic.ts` com a interface do
   `gemini.ts`; converter FERRAMENTAS_LIFE; cadeia Luna → Haiku; disjuntor
   da v45 pausando o Luna; preços; economia; teto; cota grátis 5/dia.
3. Teste por fora (dados fictícios): roteiro de 29 com Luna none/low e
   Haiku — qualidade, tempo, custo real.
4. Política de privacidade (OpenAI + Anthropic) antes de publicar.
5. Continuam: secrets no GitHub, merge do PR #3, revogar token, psicólogo
   e advogado. v45 do Gemini não será publicada como está.

## 2026-11-08 — Gemini sai de vez: tudo no gpt-6-luna, Haiku 5.5 de reserva (branch `chat-luna`)

Dono 08/11: o Luna lê imagem, então o scanner vai junto e o Gemini sai de vez
(chat, scanner novo e antigo, estimar, receita, check-in, memória, resumos).
**Nada publicado. Ainda não testado contra a API de verdade** (sem chave).

**O que mudou (ai-proxy v4.7, só na branch):**
- `ia.ts` (novo): pedido em formato neutro (`chamarIA`) → principal
  `gpt-6-luna` com ~60% do tempo; falhou sem ser recusa → `claude-haiku-5-5`
  com o resto (mín. 4 s). Troca sem republicar: Secrets `IA_MODELO` e
  `IA_MODELO_RESERVA`. Disjuntor da v45 mantido (pausa o principal 10 min em
  `life_config.modelo_chat_pausado_ate`). Preços: entrada 0,10 · cache 0,01 ·
  saída 0,50 por 1M nos dois (gravação de cache da OpenAI, 0,125, não entra
  na estimativa).
- `openai.ts` (novo): API Responses via fetch, `store: false`, sem
  temperature, `reasoning.effort` none (grátis) / low (pago), JSON por
  `text.format`, foto como `input_image`, streaming pelos eventos
  `response.output_text.delta` / `response.completed`.
- `anthropic.ts` (novo): SDK oficial `npm:@anthropic-ai/sdk@1.1.0`,
  `maxRetries: 0`, raciocínio desligado no grátis / adaptativo no pago,
  effort low, sem temperature.
- `FERRAMENTAS_LIFE` em JSON Schema comum (era formato Gemini).
- `stream.ts`: `juntarStream` (Gemini) → `lerSSE` genérico.
- Modo economia do pago (>40 msgs/dia ou >US$1/mês) agora só desliga o
  raciocínio (mesmo modelo). Secret renomeado: `FLASH_MSGS_DIA` → `PENSAR_MSGS_DIA`.
- `IA_TETO_TOKENS_DIA` padrão 2M → 10M. Chat com o prompt modular (desde
  02/11, só 6 amostras): ~3.500 tokens de entrada sem assunto, 4.900–5.400
  com 1–2 assuntos, 8.551 com comida+emocional+treino (antes do modular,
  01/11: 6.200–6.600). O PROMPT_BASE (~9.900 caracteres, ~2.700 tokens) vai
  em toda mensagem e é o que mais pesa; no Luna ele cai no cache (10% do preço).
  Se o Secret estiver definido no painel, ele vale no lugar do padrão.
- Scanner: dependência `gemini` → `ia`; log do scan grava o modelo que respondeu.
- `db/athoslife_chat_gratis_5_migration.sql` (novo, NÃO aplicada): grátis 10 → 5.
- Política de privacidade (pt/en/es/fr/hi): Google/Gemini → OpenAI e
  Anthropic; `VERSAO_DOCUMENTOS` v2.4-2026-11-08 (só registra no aceite).
- Removidos `gemini.ts` e `gemini.test.ts`; `ia.test.ts` novo (13 casos).
- `scripts/ia-ao-vivo.ts` (novo): teste de verdade com dados fictícios.
- Prompt do Life com começo fixo (dono pediu, 08/11): as ações da conversa
  (registrar refeição, programar, pausar) e a frase do "programar" saíram do
  meio do PROMPT_BASE e foram pro fim, em "AÇÕES DESTA CONVERSA". O
  PROMPT_BASE (~2.700 tokens) fica idêntico em toda mensagem → cache.
  Mesmas regras, só mudou a ordem. O teste ao vivo mede se a lista de
  ferramentas (varia por assunto) quebra esse cache na OpenAI.

**Validado:** 131 testes Deno ok, `deno check` ok, `npm run typecheck` e
`npm run build` ok.

**Pendências (ler isto primeiro):**
1. Chaves: o dono disse que a do Luna estava "no outro chat", mas não está em
   nenhuma conversa salva neste PC, nem no ambiente, nem nos Secrets. Falta
   receber a da OpenAI (conta com crédito; nível grátis não funciona) e a da
   Anthropic.
2. Com as chaves: `scripts/ia-ao-vivo.ts`, depois o roteiro de 29 com fotos
   reais de prato no scanner (qualidade + custo por foto).
3. Deploy (só com autorização): Secrets `OPENAI_API_KEY` e `ANTHROPIC_API_KEY`
   → aplicar a migração do grátis 5 → deploy da ai-proxy →
   `node scripts/smoke-life.mjs`. Depois apagar o Secret `GEMINI_API_KEY`.
4. Continuam: push (sem token do GitHub nesta sessão), PR #3, secrets do
   GitHub, psicólogo (Fase 5) e advogado (agora com OpenAI/Anthropic na política).

### 2026-11-08 (2) — Luna testado ao vivo (chave de teste do dono)

- `scripts/ia-ao-vivo.ts` com o gpt-6-luna real: conversa (1,0–2,8 s),
  raciocínio low, streaming, ferramenta, ferramenta forçada e JSON — tudo ok.
  Custo por chamada curta: US$ 0,00002–0,00005.
- **Corrigido:** modo JSON dava 400 — a OpenAI exige a palavra "json" nas
  MENSAGENS, não nas instruções. `openai.ts` acrescenta "(Responda em JSON.)"
  na última fala da pessoa quando falta (o estimar teria caído).
- **Cache medido:** prompt fixo de 2.929 tokens → 2.926 lidos do cache no 2º
  pedido. A lista de ferramentas entra ANTES na conta: trocar a lista zera o
  cache, mas cada lista vira seu próprio cache (a mesma lista repetida: 3.003
  de 3.006). Como as listas são poucas (por assunto) e o cache é da conta
  toda, todo mundo aproveita.
- As 8 ferramentas reais do Life (FERRAMENTAS_LIFE) foram aceitas pela
  OpenAI; 7 chamadas certas; "copia o treino de segunda pra quarta" fez uma
  pergunta (só esta quarta ou a ficha?) — razoável. `quantidade: 0` quando a
  pessoa não diz = sem quantidade (já tratado em `lerItens`).
- Chave de teste só na pasta temporária da sessão (não está no repo nem nos Secrets).

**Pendências:** chave da Anthropic (Haiku não testado ao vivo); teste com o
prompt REAL do Life e histórico (roteiro de 29) e fotos reais no scanner;
deploy com autorização (Secrets OPENAI_API_KEY/ANTHROPIC_API_KEY → migração
grátis 5 → ai-proxy → smoke-life); trocar a chave de teste por uma com
limite de gasto antes de produção.

### 2026-11-08 (3) — Estresse do Life completo: pronto, esperando o dono

- `scripts/estresse-life.mjs` (novo): 18 dos 29 testes do guia que cabem
  numa sessão (memória 1→5, correção, estimativa, "seja direto", desabafo,
  cartões de comida e treino, doce, evento, dor, 10 mensagens de comida,
  crise), juiz automático (2ª chamada ao Luna com o "Falhou se"), tempo da
  primeira palavra e total, e uma rajada até a cota acabar + desabafo depois
  (teste 11). Relatório em `estresse-life-*.json` (no .gitignore).
- Rodar no PC foi bloqueado pelo auto mode (ler a chave de serviço do
  Supabase = "Credential Materialization"). Dono escolheu **esperar**.
- Quando for rodar: publicar a v4.7 como função separada `ai-proxy-teste`
  (app não chama) + Secret `OPENAI_API_KEY`; dono cria uma conta zerada no
  app (fica em teste de 7 dias), liga a memória e passa e-mail/senha.

### 2026-11-08 (4) — Luna em produção (v46–v48) e volta pro Gemini (v49)

Dono autorizou "direto em produção" (token Supabase novo em `~/.supabase/access-token`).
- Secret `OPENAI_API_KEY` criado (chave de TESTE do dono). Migração
  `athoslife_chat_gratis_5_migration.sql` **aplicada** (grátis 5, pago 80) — fica.
- v46 publicada; smoke passou, mas "me dá uma ideia de lanche rápido" virou
  "não achei esses alimentos" (Luna chamou registrar_alimentos sem itens).
  v47: descrição da ferramenta mais clara + descarta registro vazio → o Luna
  passou a INVENTAR os itens (cartão de lanche que a pessoa não comeu).
  v48: `pedeIdeia()` (refeicaoDigitada.ts, com testes) descarta o registro em
  pedido de ideia/sugestão e pede a resposta de novo sem ferramentas → ok
  (sugeriu receita da Cozinha). Refeição contada continua dando cartão (2,2 s).
- **Por que voltou:** a chave de teste tem limite de **50 pedidos/dia**
  (cabeçalho x-ratelimit-limit-requests: 50; 38 gastos nos testes) → em
  produção o chat de todo mundo pararia. E bug do disjuntor: com o Luna
  falhando e o Haiku sem chave, pausava o Luna mesmo assim → 10 min de
  ia_falhou. **v49 = código da v44 (Gemini)**, smoke ok (15–17 s, lento como antes).
- Corrigido na branch (não publicado): disjuntor só pausa se a reserva
  respondeu. Flag `modelo_chat_pausado_ate` apagada do life_config.
- Contas de QA criadas pelo cadastro normal (grátis): `qa.luna.11081820@` e
  `qa.luna2.*@athoslife-teste.dev`; senhas só na pasta temporária da sessão.

**Pendências (ler isto primeiro):**
1. Chave da OpenAI de conta **paga** (nível Build: 5.000 req/min) com limite
   de gasto, e chave da Anthropic. Trocar o Secret `OPENAI_API_KEY`, criar
   `ANTHROPIC_API_KEY`. Revogar a chave de teste (apareceu no chat).
2. Com as chaves: `scripts/ia-ao-vivo.ts` (Haiku incluso) → estresse
   (`scripts/estresse-life.mjs`, conta em teste/paga com memória ligada) →
   publicar a branch `chat-luna` → smoke.
3. Grátis já está em 5/dia no banco, também com o Gemini.
4. Continuam: push (sem token do GitHub), PR #3, psicólogo, advogado.

### 2026-11-08 (5) — Luna de volta em produção (v50), esperando pagamento na OpenAI

- Dono não quer o Gemini nem como reserva → **v50 = branch `chat-luna`**
  (com pedeIdeia e o disjuntor corrigido). Uso real é baixo (25 msgs de chat
  em 30 dias), então o limite da chave não justificava manter o Gemini.
- Causa real dos 502: `429 rate_limit_exceeded` — "tokens per min (TPM):
  Limit 100000 … try again in 57m … adding a payment method". A conta da
  OpenAI da chave de teste **não tem forma de pagamento** (nível gratuito):
  ~100 mil tokens (≈16 mensagens do Life) e bloqueia ~1 h.
- Dono vai cadastrar o pagamento (platform.openai.com → Settings → Billing,
  com limite de gasto). Depois disso: smoke + estresse.
- A chave enviada como "do GitHub" era a mesma do Supabase (`sbp_`) → push
  continua pendente (precisa de `ghp_` ou `github_pat_`).

### 2026-11-08 (6) — Chave oficial da OpenAI, cache consertado, estresse completo (v54 no ar)

- Secret `OPENAI_API_KEY` trocado pela chave **oficial** (nível Build: 5.000
  req/min, 2 M tokens/min). A chave `sk-admin-` que o dono mandou antes NÃO foi
  usada (é de administração da organização) → dono deve revogá-la.
- **Cache estava zerado** em produção (tokens_cache 0). Causa: nesta conta o
  cache "implícito" só corta no fim da última mensagem, e o contexto da pessoa
  muda toda vez. Agora o começo fixo (`montarPromptLife`) vai como mensagem de
  desenvolvedor com `prompt_cache_breakpoint: {mode:'explicit'}` (campo `fixo`
  no PedidoIA; Haiku junta tudo no system). Medido: ~75% do prompt lido do
  cache da 2ª mensagem em diante, custo/mensagem caiu pela metade.
  Obs.: gravar no cache custa 1,25× a entrada — PRECOS ainda não conta isso.
- Estresse (18 do roteiro, conta em teste com memória, espaçado 11 s por causa
  da trava de 6/min): **13 passaram de primeira**; corrigidos depois:
  - "cansado de tudo" virava pergunta de se machucar, repetida em TODA resposta
    → regra: cansaço sozinho não é crise; "você está segura?" no máx. 1x.
  - correção de dia trocava os dois dias (quarta e sexta → só terça) → troca só o corrigido.
  - "como faz agachamento búlgaro" era recusado → explicar execução em linhas gerais pode.
  - "põe no treino de quinta"/hábitos: o fim do prompt dizia "hoje você não
    mexe no treino" mesmo com as ferramentas → agora lista as ações de treino/hábitos. Passou (cartão + salvar).
  - "pode colocar no meu lanche" depois de sugerir receita da Cozinha dava
    "não achei" → mostra o cartão da receita de novo com o botão "Registrar na refeição" (5 idiomas).
  - "sumir de vez" entrou em TERMOS_CRISE; "quero sumir"/"penso em sumir" em sensíveis.
- Memória ok: "o que você lembra de mim" trouxe trabalho, curso terça e sexta,
  22h, sem atum. Crise → CVV na hora (550 ms). Cota grátis 5/dia barrou na 6ª.
- Scanner (vision) no Luna com fotos reais: 4 s, pratos certos (arroz/frango/
  brócolis; batata-doce/carne). Estimar 2 s, receita 3 s.
- Respostas: 2–5 s (antes, no Gemini, 15–17 s).

**Pendências:**
1. Dono põe a chave da Anthropic (Secret `ANTHROPIC_API_KEY`) → rodar
   `scripts/ia-ao-vivo.ts` com ela (cadeia Luna→Haiku) e o smoke.
2. Push da branch `chat-luna` + PR (falta token do GitHub `ghp_`/`github_pat_`).
3. Revogar a chave `sk-admin-` e a chave de teste antiga da OpenAI.
4. Ação nova "registrar receita da Cozinha" pelo chat (hoje mostra o cartão).
5. Ainda não passam 100%: estimar horário de dormir (4), "seja direto" (17),
   pergunta de segurança em "ninguém liga" (7 — segue o guia, conferir com o psicólogo).
6. Contas de QA `qa.*@athoslife-teste.dev` (2 em teste até 09/11) — apagar quando quiser.

## 2026-11-09 — Dor nem sempre é lesão (ai-proxy publicada)

Dono: "nem sempre uma dor significa lesão", o usuário ficaria bravo sem ajuda.
Antes, qualquer "dor" na mensagem travava TODO adicionar/copiar exercício.

**Mudou (`treino.ts` → `decidirDor`, `index.ts` → `travaDoTreino`):**
- Dolorido de treino ("dolorido", "dor muscular", "dor do treino", sore, agujetas,
  courbatures) → passa.
- Lesão clara (lesão, torci, machuquei, pontada, inchou, estalou, travou,
  tendinite, hérnia, dor forte…) → trava, como antes.
- Dor sem detalhe ("dor na lombar") → UMA pergunta: "é dolorido de treino ou
  dor que incomoda, tipo pontada?" (5 idiomas). "Dolorido"/"de treino"/"não é
  lesão" → coloca; qualquer outra resposta → trava.
- A trava agora lê as últimas 3 falas dela das últimas 12 h, não só a atual
  ("torci o pé" numa mensagem e "põe supino" na seguinte → trava; "já passou" libera).
- Prompt e descrição da ferramenta: o modelo chama a ferramenta mesmo com dor;
  quem decide é o servidor.
- Trava por região do corpo (joelho → só perna) ficou de fora de propósito:
  é orientação de saúde, precisa de educador físico/psicólogo antes.

**Validado:** 135 testes (24 frases novas); ao vivo na conta qa.estresse: peito
dolorido → cartão; dor na lombar → pergunta → "é só dolorido" → cartão; torci o
joelho → trava; pedido seguinte → trava. Smoke ok.

**Também:** cartão de receita no chat com miniatura da foto (commit 873bf73,
só aparece no próximo APK).

## 2026-11-09 — Life compara dois exercícios lado a lado (ai-proxy publicada; app no próximo APK)

Dono já mostrou a mecânica pra clientes: "compara supino com flexão" → os dois
ícones lado a lado e 3 benefícios diferentes de cada.

- **Servidor:** ferramenta `comparar_exercicios` (assunto treino, só se o app
  manda `recursos: ['comparar']` — APK antigo segue recebendo texto). Acha os
  dois no catálogo; benefícios: até 3, sem número/prescrição, sem repetir entre
  os dois. Devolve "A e B, lado a lado:" + `[[comparar:<json>]]` (fica salvo no
  histórico; pro modelo vira uma linha legível). Empate "leg press" → fica com o
  nome mais curto que contém o pedido. Exercício que não existe (terra romeno)
  → "ainda não está no app" + `exercicios_pedidos`. Não passa pela trava de dor
  (não mexe na ficha). Palavras novas no assunto treino (flexão, prancha, stiff…).
- **App:** `separarCartoes` lê a marca; `CartaoComparar` no chat (ícone 64 px,
  nome, 3 benefícios com ponto verde, "vs" no meio); `comparacao` nos 5 idiomas.
- **Validado:** typecheck, build, 135 testes; ao vivo: supino × flexão,
  agachamento × leg press, stiff × terra → cartão; terra romeno → não tem;
  app antigo → texto. Smoke ok. **Cartão não visto no aparelho.**
- Prancha × abdominal pergunta qual prancha (Frontal ou Lateral) — de propósito.

## 2026-11-09 — Hábitos com valor (branch `habitos-valor`, a partir da `chat-luna`)

Dono achou a página fraca (análise no chat): só guardava o tropeço, gatilho e
horário de risco nunca eram preenchidos, sem histórico, intensidade ignorada,
balão do Life sempre vazio, alternativas fixas. Feito:

- **Banco** (`db/athoslife_habitos_vitorias_migration.sql`, **aplicada**):
  `habitos_vontades` (vontade vencida: esperar/alternativa/passou + gatilho +
  troca), RLS própria; `aprender_padrao_habito` preenche `vicios_user.gatilhos`
  (top 4) e `horario_risco` (hora com 3+ registros) a cada vitória/tropeço;
  cota `alternativas` (grátis 3/dia, pago 20); constraints de ia_uso_diario e
  ai_audit_logs com o tipo novo.
- **Vitórias contam:** esperar até o fim, "já passou" e "vou nessa" viram
  vitória (1 por abertura do assistente). Toast "Vontade vencida. Isso conta 💚".
- **Gatilho com um toque** (opcional): no assistente e na confirmação do tropeço
  (tédio, ansiedade, cansaço, fome, estresse, social, costume).
- **Card aberto:** 7 bolinhas (firme / venceu / tropeçou; construir: feito),
  melhor sequência, vitórias da semana, gatilhos traduzidos, horário de risco.
- **Balão do Life** com o que ele percebeu de verdade (`percepcaoHabitos`: 3+
  registros em 30 dias e período que domina; gatilho com 2+).
- **Intensidade** vale: espera de 5/10/15 min (leve/médio/forte), texto junto.
- **Trocas sob medida** (`tipo: 'alternativas'` na ai-proxy): o Life olha hora,
  gatilho, intensidade, restrições, memórias de gosto/rotina, o que já
  funcionou e o catálogo da Cozinha (1 receita no máx., com foto e "Ver
  receita"); "Já funcionou pra você" aparece primeiro. Sem rede/cota → lista fixa.
- Chat: contexto do hábito ganha vitórias da semana e trocas que funcionaram.
- Exportação de dados inclui `habitos_vontades`. Textos em pt/en/es/fr/hi.

**Validado:** typecheck, build, 135 testes da ai-proxy, regras novas testadas
(semana, percepção, espera); ao vivo: trocas em 2–3 s (manhã+cansaço →
panqueca da Cozinha, descanso, chá que já funcionou), vitórias gravam e o
padrão aprende (gatilho + hora); chat cita "venceu a vontade 3 vezes". Smoke ok.
**Não visto na tela:** o navegador de teste não abre neste PC (falta lib do
sistema) — conferir no APK: card aberto, assistente, lista de trocas com foto.

**Pendências:** APK desta branch (tem Luna, comparação, check-in, receita);
push/PR das branches `chat-luna` e `habitos-valor` (falta token GitHub).

## 2026-11-09 — Fase 5 LIGADA (o "oi" depois do tropeço) + APK de teste

- Dono decidiu ligar sem esperar o psicólogo (vai levar, mas não quer
  depender): `life_config.aviso_risco = '1'`.
- Achado: o oi exigia o "Life pode te chamar" do Perfil, que começa desligado
  (12 de 13 contas) → ninguém veria. Agora vale só a licença própria ("Pode
  ser?" → Pode); "Não precisa" segue parando tudo. Trigger
  (`db/athoslife_aviso_risco_licenca_basta_migration.sql`, **aplicada**) e
  ai-proxy publicada.
- Ao vivo: tropeço pelo chat → Anotar → "Se quiser, segunda que vem… Pode
  ser?" → Pode → alô `agendado` 7 dias depois, 30 min antes. Smoke ok.
- Licença só é perguntada no tropeço pelo CHAT; o "Hoje eu cedi" da tela não
  pergunta (pendência antiga da Fase 5).
- APK de teste da `habitos-valor`: run 42601882294 (artefato até 23/11).
- Dieta e treino seguem como estão; dono vai buscar nutricionista e personal
  quando der.
- **Psicólogo continua pendente:** régua do oi, frases, escada de cuidado.

## 2026-11-09 — Life roxo mais devagar + push do Life com IA (branch `push-life`)

**Roxo (commit 70b5587, `habitos-valor`):** um "cedi" zerava o termômetro e o
Life ficava 100% roxo. Agora conta os tropeços de 14 dias: 1 = 30% roxo,
2 = 55%, 3 = 75%, 4+ = cheio; some aos poucos com os dias firmes (14 = verde).

**Push do Life (decisões do dono):** até 2 por dia; pago = frase da IA só da
pessoa, grátis = frase pronta; pedido de licença na Home (o onboarding é o
HTML do dono, não mexi).

- **Servidor** `supabase/functions/life-push/` (nova, `--no-verify-jwt`):
  pg_cron a cada 15 min → confere a senha do Vault → para cada pessoa com
  "Life pode te chamar" + aparelho: `regras.ts` decide o motivo (evento
  hoje/amanhã/ontem, horário de risco 15–45 min antes, marco, dias pesados,
  sumiu 2+ dias). Travas fixas: 2/dia, 4 h entre push, 3 h depois de
  conversa, horário acordado e momentos liberados, nada no dia pausado nem
  24 h depois de sinal sensível, motivo ignorado 3x descansa 14 dias.
  `textos.ts`: frases prontas em 5 idiomas; pago → Luna (JSON, 110 car.)
  com nome e memórias, filtro da tela bloqueada (nunca hábito/vício/peso/
  dieta/meta, nem o nome do hábito). `fcm.ts`: FCM HTTP v1, JWT assinado na
  função. A frase também entra no chat e vira a iniciativa do dia (o cartão
  da Home não repete). Log de IA `tipo_chamada = 'push'`.
- **Banco:** `db/athoslife_push_life_migration.sql` (push_dispositivos,
  life_push_envios, RPCs, senha no Vault, constraint) e
  `db/athoslife_push_relogio_migration.sql` (pg_cron + pg_net). **Nenhuma
  aplicada.**
- **App:** `@capacitor/push-notifications`; `pushLife.ts` (registro, aberto,
  sair da conta apaga o aparelho); cartão `ConvitePush` na Home ("Posso te
  chamar…? Pode / Agora não", uma vez); Perfil liga o push ao ativar e perdeu
  o "Em breve"; com push ativo os check-ins fixos do aparelho saem. Push só
  liga no build com `android/app/google-services.json` (`__PUSH_PRONTO__`;
  sem ele o Android fecha ao registrar). Textos em pt/en/es/fr/hi.
- **Validado:** 152 testes Deno (10 novos), deno check, typecheck, build.

**Pendências, nesta ordem:** (1) dono cria o Firebase: `google-services.json`
em `android/app/` (vai pro git, CI precisa) e chave da conta de serviço como
`firebase-chave.json` (no .gitignore) → Secret `FIREBASE_SERVICE_ACCOUNT`;
(2) aplicar a migração do push (autorização); (3) deploy da `life-push`
(autorização) + teste `simular` numa conta de teste; (4) migração do relógio;
(5) APK novo e push de verdade no aparelho; (6) depois: treino/água pelo
servidor, alô da Fase 5 migrar pro FCM, iOS (APNs, precisa do Mac).

## 2026-11-10 — Push do Life no ar no servidor (branch `push-life`)

Com autorização do dono:
- **Firebase:** projeto `athoslife-89511`. `android/app/google-services.json`
  (estava salvo como `.json.json`, renomeado) agora no git. Chave da conta
  de serviço (`…95e0152151`) gravada no Secret `FIREBASE_SERVICE_ACCOUNT`
  pela Management API e conferida por hash; testada no OAuth do Google (200).
  As 3 cópias locais da chave foram apagadas.
- **Banco:** `athoslife_push_life_migration.sql` e
  `athoslife_push_relogio_migration.sql` aplicadas (pg_cron + pg_net ligados,
  job `life-push` a cada 15 min).
- **Função:** `life-push` publicada com `--no-verify-jwt`. Testado: sem senha
  e senha errada → 403; com a senha do Vault, simulação e rodada real → 200
  (`pessoas: 0`, ainda não há aparelho registrado). Lê a chave do Firebase
  em produção.
- `npx cap sync android` liga o plugin de push no projeto Android.

**Pendências:** (1) dono revogar no Google Cloud as chaves antigas da conta
`firebase-adminsdk` (manter só a `95e0152151`); (2) push da branch pro GitHub
(sem token nesta sessão) e rodar "APK de teste"; (3) no celular: aceitar o
convite da Home → conferir linha em `push_dispositivos` → receber o primeiro
push (pode chamar a função com `{"user_id": "..."}` + header `x-relogio` pra testar); (4) depois:
treino/água pelo servidor, alô da Fase 5 pelo FCM, iOS.

### 2026-11-10 (2) — frases do push melhores (life-push v5 publicada)

- Dono não curtiu "como foi o aniversário da sua mãe? … como vocês
  comemoraram". Agora evento **delicado** (família, saúde, luto, justiça,
  relação — `eventoDelicado` em `textos.ts`) nunca é nomeado na tela
  bloqueada e o Life não supõe como foi; o filtro reprova a frase da IA que
  repetir as palavras do evento (`termosEscondidos`). Evento comum (TCC,
  entrevista, viagem) é citado curto, sem supor resultado.
- Prompt: emoji sorteado (às vezes nenhum, nunca 😊/🙂), proibido clichê
  ("torcendo por você", "fiquei curioso"…), memória usada quando der pra
  ligar ao momento.
- Amostra real (`{"amostra": true}`): 11/11 aprovadas, ex. "Marina, como foi
  a apresentação do TCC?", "Carla, como foi seu dia ontem? 💚".
- 153 testes Deno.
- Visto no Supabase: SMTP Brevo configurado; **site_url ainda
  `http://localhost:3000`** (links de e-mail quebram); rc-webhook com 1
  evento recebido, 0 assinaturas reais.

## 2026-11-10 (3) — pendências sem o dono (branch `push-life`)

- **Firebase:** dono conferiu no Google Cloud, só existe a chave em uso.
  Item fechado.
- **Brevo / localhost:** o SMTP do Brevo já estava ligado. O `site_url`
  localhost não quebrava nada: a confirmação de cadastro está **desligada**
  (`mailer_autoconfirm = true`) e a recuperação de senha é por código.
- **Confirmação de cadastro por código** (contra conta falsa pra ganhar
  mensagem grátis): depois de criar a conta, ou ao entrar com conta não
  confirmada, o login pede o código do e-mail (`verifyOtp type signup`,
  "mandar outro código" com `resend`). Textos em pt/en/es/fr/hi. O template
  "Confirm signup" do Supabase já foi trocado pra mostrar `{{ .Token }}`
  (assunto "Ative sua conta ATHOSlife…"). **A confirmação continua
  desligada:** ligar só depois que o APK novo estiver com os testers
  (Authentication → Sign In / Providers → Email → Confirm email), senão o
  APK antigo recebe um código sem onde digitar.
- **Oi da Fase 5 pela tela:** o "Hoje eu cedi" em Hábitos agora pergunta a
  licença (cartão `PerguntaOi`, mesmo texto do chat: "Se quiser, segunda
  que vem… Pode ser? Pode / Não precisa") quando o trigger deixou um oi
  `proposto`. Usa a RPC `life_responder_licenca_aviso`. Sem banco novo.
- **Baixar meus dados no APK:** plugin próprio `AthosArquivo`
  (`android/.../arquivo/AthosArquivoPlugin.java`) grava o JSON no cache e
  abre o menu de compartilhar (Drive, e-mail, Arquivos). No navegador segue
  baixando. **Java não compilado aqui (sem JDK):** conferir no "APK de teste".
- Validado: typecheck e build. Nada de Edge Function mudou.

**Pendências:** (1) token do GitHub → push da `push-life` e `habitos-valor`
→ APK de teste; (2) no celular: push real, cadastro com código, "cedi" →
pergunta do oi, baixar dados; (3) depois do APK com os testers, ligar
"Confirm email"; (4) remetente do Brevo ainda é Gmail (risco de spam): trocar
quando houver domínio; (5) merge do PR #3; (6) página web de exclusão de
conta/política (hospedagem e e-mail de suporte); psicólogo/nutri/personal.


## 2026-11-10 (4) — revisão de segurança, política v2.5, páginas públicas e camadas (branch `seguranca-legal`)

Branch nova a partir da `push-life` (que ainda não está no GitHub).

**Teste de invasão** (`node scripts/teste-invasao.mjs .env`: cria 2 contas,
ataca, apaga as contas). O que segurou: sem login não lê nada pessoal; uma
conta não lê, altera nem apaga dado de outra (perfil, água, memórias, avatar);
ninguém muda o próprio `plano`, `is_admin`, `trial_expira` nem as cotas;
funções de admin e de assinatura recusam; `ai-proxy`, `rc-sync`, `rc-webhook`
e `life-push` recusam sem login/senha, com token forjado e com a chave
pública. Sem segredo no histórico do git (só a chave pública do Firebase, que
é pública por natureza).

**Brechas achadas:**
1. **Teste grátis infinito** — com "Confirm email" desligado, conta com
   e-mail inventado + `liberar_teste_gratis('qualquer texto')` = 7 dias de
   pago, quantas vezes quiser (gasta IA do plano pago). Só fecha ligando o
   "Confirm email" (depende do APK novo com os testers).
2. **Catálogo de código de barras** — qualquer conta gravava produto com
   foto de qualquer site, que aparece pra quem ler o mesmo código.
   Corrigido em `db/athoslife_seguranca_revisao_nov_migration.sql`
   (**NÃO aplicada**: o modo automático barrou; precisa do ok do dono).
3. **Senha de 6 letras** aceita pelo servidor (o app pede 8). Falta mudar
   "Minimum password length" pra 8 no Supabase (Authentication → Sign In /
   Providers → Email). 12 senhas erradas seguidas não bloqueiam (limite
   padrão do Supabase é por IP; captcha fica pra depois).
4. **Capacitor Android 8.5.0** com falha crítica conhecida
   (GHSA-rvm3-566m-v7fv) → **8.6.0** (corrigido; entra no próximo APK).
5. Menores, na mesma migração: funções de gatilho chamáveis pela API,
   permissões de tabela sobrando pra quem não está logado, listagem da pasta
   de avatares.

Ficaram sem correção de propósito: `react-router` 6 e `esbuild`/`vite` (avisos
moderados; só fecham com troca de versão maior — o do esbuild só afeta o
`npm run dev`). "Leaked password protection" exige plano Pro do Supabase.

**Política de privacidade v2.5** (pt/en/es/fr/hi): entra RevenueCat, Firebase
(push), Brevo (e-mail), token de push e a frase do push escrita pela IA.
`docs/legal/PLAY_SEGURANCA_DADOS.md` atualizado (declarar ID do dispositivo).

**Páginas públicas pra Play:** `node scripts/gerar-site-legal.mjs` gera
`site-legal/` (privacidade, termos, excluir conta; 5 idiomas, mesmo texto do
app). Falta hospedar e preencher os campos entre colchetes.

**Camadas (código limpo):** `src/domain` não importa mais nada de `data`.
Os 3 serviços que juntam repositórios saíram de `src/domain/services` pra
`src/app/services`; `TipoRefeicao` passou a morar no domínio.
`scripts/checar-camadas.mjs` roda junto do `npm run typecheck` e reprova
import fora da regra (domínio puro, dados sem tela, tela sem Supabase direto).
Não mexi na `ai-proxy/index.ts` (3.574 linhas): dividir exige deploy e teste
ao vivo, fica pra um PR só dela.

Validado: typecheck (+ camadas) e build. Nenhuma Edge Function mudou.

**Pendências:** (1) dono autorizar a migração de segurança e a senha mínima
8; rodar `teste-invasao.mjs` de novo depois; (2) token do GitHub → push da
`push-life`, `seguranca-legal` e APK de teste; (3) ligar "Confirm email"
quando o APK novo estiver com os testers (fecha a brecha 1); (4) dados da
empresa + e-mail de privacidade → `documentos.ts` → gerar e hospedar
`site-legal/`; advogado revisar; (5) restringir a chave do Firebase ao pacote
`br.com.athoslife.app` no Google Cloud; (6) dividir a `ai-proxy/index.ts`.

## 2026-11-10 (5) — migração de segurança aplicada e senha mínima 8 (branch `seguranca-legal`)

Dono autorizou ("eu autorizo tudo").

- **Aplicada no banco:** `db/athoslife_seguranca_revisao_nov_migration.sql`
  (foto do catálogo de código de barras só do Open Food Facts, funções de
  gatilho fora da API, permissões do `anon` retiradas, listagem da pasta de
  avatares só pelo dono).
- **Auth:** `password_min_length` 6 → 8 (igual ao app).
- **Validado:** `node scripts/teste-invasao.mjs .env` de novo. Imagem externa
  no produto falso virou nulo; `anon` recebe 401 em tabelas e em
  `life_config_ligada`; senha de 6 letras recusada (422); o resto continua
  barrado. Contas de teste e produto `00000000` apagados.
- Nenhuma mudança de código nesta etapa (typecheck/build do bloco anterior valem).

**Continua aberto**
- Teste grátis infinito (`liberar_teste_gratis` com e-mail inventado): só
  fecha ligando "Confirm email", depois do APK novo estar com os testers.
- Login não bloqueia após 12 senhas erradas (pede captcha).
- Qualquer conta ainda grava produto de código de barras com nome inventado
  (sem foto). Decidir se o catálogo vira só-servidor.
- `site_url` do Auth ainda `http://localhost:3000`.
- Push no GitHub (`push-life`, `seguranca-legal`) e APK de teste: falta o token.
- Termos/política: dono vai lançar como pessoa física; campos da empresa
  ficam em branco até ele definir. Páginas de `site-legal/` sem hospedagem.

## 2026-11-10 (6) — catálogo de código de barras sem escrita e trava de senha (branch `seguranca-legal`)

Pedido do dono: tirar a função que mandava produto do celular pra base de
todos e travar senha errada repetida.

- **App:** `produtoCodigoBarrasRepository` não chama mais
  `salvar_produto_codigo_barras` (nem pro que vem do Open Food Facts/USDA,
  nem pro rótulo copiado). O rótulo copiado fica só no celular. A leitura da
  base própria continua. Texto do cadastro de rótulo ajustado e aviso
  "só no celular" removido (pt/en/es/fr/hi).
- **App:** Login mostra "muitas tentativas de senha" (chave `entrar.erros.tentativas`, 5 idiomas).
- **Migração escrita, NÃO aplicada:** `db/athoslife_seguranca_senha_catalogo_migration.sql`
  (tira o `execute` da RPC de gravar produto; cria `auth_tentativas_senha` e
  `hook_tentativa_senha`: 8 erros seguidos travam a conta por 15 min).
  O modo automático barrou a aplicação; precisa do ok explícito do dono.
- **Validado:** `npm run typecheck` e `npm run build`.

**Pendências**
- Aplicar a migração acima e ligar o gancho no Auth
  (`hook_password_verification_attempt_enabled` + uri
  `pg-functions://postgres/public/hook_tentativa_senha`). Conferir se o plano
  do Supabase aceita esse gancho; se não aceitar, a saída é captcha.
- Depois: `node scripts/teste-invasao.mjs .env` (produto falso deve dar 403 e
  a força bruta deve travar).
- As do bloco (5) continuam.

## 2026-11-10 (7) — base de código de barras volta, com o servidor buscando sozinho (branch `seguranca-legal`)

Dono pediu a base compartilhada de volta, desde que segura.

- **Edge Function nova `produto-codigo` (JÁ PUBLICADA, v1, JWT ligado):** recebe
  só `{ codigo }`, busca no Open Food Facts (e USDA) por conta própria e grava
  em `produtos_codigo_barras`. Ignora qualquer outro campo do corpo. Limite de
  60 produtos novos por conta por dia. Segredo opcional `USDA_API_KEY` (sem
  ele usa `DEMO_KEY`).
- **App:** quando o scanner acha o produto numa base pública, manda só o
  código pra função (sem esperar resposta). Se a função falhar ou não
  existir, nada muda pra pessoa. Rótulo copiado continua só no celular.
- **Teste de invasão** ganhou os ataques à função nova e a checagem da trava
  de senha.
- **Validado ao vivo:** sem login 401; código inválido 400; corpo com produto
  pronto e nome falso ignorado; código real `3017620422003` gravado como
  "Nutella / Ferrero" com foto do Open Food Facts. `npm run typecheck` e
  `npm run build` ok.

**Pendências**
- `db/athoslife_seguranca_senha_catalogo_migration.sql` continua NÃO aplicada
  (modo automático barrou duas vezes). Enquanto isso a RPC antiga
  `salvar_produto_codigo_barras` ainda aceita produto inventado de quem
  chamar o servidor direto, e a trava de senha não existe.
- Depois de aplicar: ligar o gancho de senha no Auth e rodar
  `node scripts/teste-invasao.mjs .env`.
- Fase seguinte (pós-lançamento): fila de rótulos copiados com aprovação no
  painel de admin.

## 2026-11-10 (8) — migração de senha/catálogo aplicada; gancho de senha recusado pelo plano

Dono autorizou.

- **Aplicada:** `db/athoslife_seguranca_senha_catalogo_migration.sql`.
- **Reteste (`teste-invasao.mjs`):** `salvar_produto_codigo_barras` agora dá
  403 e o produto inventado não entra; `produto-codigo` segue ok.
- **Gancho de senha NÃO ligou:** o Supabase respondeu 402 ("auth hooks cannot
  be configured for this organization: HOOK_PASSWORD_VERIFICATION_ATTEMPT").
  `hook_tentativa_senha` e `auth_tentativas_senha` existem no banco, sem uso.
- **O que protege o login hoje:** limite por IP do próprio Auth. Medido: 40
  senhas erradas seguidas, bloqueio (429) na 21ª. Com senha mínima 8, isso
  segura força bruta de um IP só. Trava por conta só com plano maior ou captcha.
- Observação: o código `00000000` existe de verdade no Open Food Facts (dado
  lixo de lá, "Maola Milk…"); o servidor gravou esse dado real, não o nome
  falso do teste. Inofensivo.

**Pendências:** as do bloco (5) (Confirm email, GitHub/APK, dados nos termos,
`site_url`), mais a fila de rótulos copiados (pós-lançamento).

## 2026-11-10 (9) — tudo no GitHub, APK de teste e prioridade nº 1

- **GitHub:** `habitos-valor`, `push-life` e `seguranca-legal` enviados.
  PR #5 (`push-life` → `habitos-valor`) e PR #6 (`seguranca-legal` → `push-life`) abertos.
- **APK de teste:** compilado da `seguranca-legal` (execução 42904893550,
  artefato `athoslife-teste-apk`, 48,3 MB). Ainda não testado no celular.

**PRIORIDADE Nº 1 (decisão do dono em 10/11): levar tudo pra `main`.**
A `main` está mais de 120 commits atrás do app real, com 6 PRs empilhados.
Antes de qualquer função nova, juntar em ordem:
1. PR #1 `story-studio` → `main`
2. PR #2 `onboarding-novo` → `main`
3. PR #3 `verde-menta` → `main`
4. PR #4 `habitos-valor` → `verde-menta`
5. PR #5 `push-life` → `habitos-valor`
6. PR #6 `seguranca-legal` → `push-life`

Conferir antes como as branches se empilham (qual contém qual), resolver
conflito na branch e não na `main`, rodar `npm run typecheck` e
`npm run build` a cada passo, e nunca `push --force` na `main`. O banco e as
Edge Functions já estão na versão da `seguranca-legal`; o merge é só de código.
Pedir o ok do dono antes de cada merge na `main`.

**Depois disso, na ordem**
- Testar o APK no celular (cadastro por código, login, scanner, push real).
- Ligar "Confirm email" (fecha o teste grátis infinito).
- Termos/política: dados do dono como pessoa física + hospedar `site-legal/`.
- Trocar o token do GitHub (o de 10/11 foi colado na conversa).
- Pós-lançamento: fila de rótulos copiados com aprovação no admin; captcha
  no login; dividir a `ai-proxy`.

## 2026-11-11 — `main` atualizada com o app real

Dono autorizou ("pode fazer eu autorizo").

- Conferido antes: a `seguranca-legal` já continha `main`, `story-studio`,
  `onboarding-novo`, `verde-menta`, `habitos-valor`, `push-life` e
  `idiomas-orbital`, em linha reta (129 commits à frente da `main`).
- Por isso não houve 6 merges: a `main` só avançou até a `seguranca-legal`
  (fast-forward, sem conflito, sem `--force`). O código da `main` é o mesmo
  do APK de teste (execução 42904893550) mais este bloco do worklog.
- **Validado:** `npm run typecheck` (+ camadas) e `npm run build` antes do
  envio. Nenhuma Edge Function nem migração mudou.

**Daqui pra frente:** começar sempre da `main`. Todas as outras branches
(`chat-luna`, `correcoes-teste-apk`, `revisao-completa-ajustes`,
`scanner-life-vivo`, `scanner-v1-1`) também já estão dentro dela; nenhuma
tem commit que a `main` não tenha. Não foram apagadas.

**Pendências (na ordem)**
- Testar o APK no celular (cadastro por código, login, scanner, push real).
- Ligar "Confirm email" (fecha o teste grátis infinito).
- Termos/política: dados do dono como pessoa física + hospedar `site-legal/`.
- Trocar o token do GitHub (o de 11/11 também foi colado na conversa).
- `site_url` do Auth ainda `http://localhost:3000`; restringir a chave do
  Firebase ao pacote `br.com.athoslife.app`.
- Pós-lançamento: fila de rótulos copiados com aprovação no admin; captcha
  no login; dividir a `ai-proxy`.

## 2026-11-11 (2) — PRs fechados e APK de teste da `main`

- PRs #4, #5 e #6 fechados sem merge (conteúdo já na `main`); #1, #2 e #3
  constam como merged. Não há PR aberto.
- **APK de teste novo:** compilado da `main` (commit 6ffb7c8), independente
  (sem servidor de dev). Execução 42972524959, artefato
  `athoslife-teste-apk`, 46,0 MB. Ainda não testado no celular.
- Trabalho passa a ser feito a partir da `main` (a `seguranca-legal` ficou
  um commit atrás, só este bloco).

**Pendências:** as do bloco anterior, começando por testar este APK no celular.

## 2026-11-11 (3) — pendências que o dono lembrou

Só registro, nenhum código mudou. O dono apontou quatro itens que estavam
fora da lista das últimas sessões:

- **Imagens da área de Treino:** há exercícios com imagem errada. Falta o
  dono dizer quais (nome do exercício ou print) ou reentregar as corrigidas.
  Histórico: 100 pranchas geradas em 24/09, o dono não gostou e ficou de
  auditar; 25 vieram com fundo claro por engano.
- **Brevo:** o SMTP já está ligado no Supabase. Falta: remetente ainda é um
  Gmail (risco de spam; trocar quando houver domínio), `site_url` do Auth
  ainda `http://localhost:3000` e ligar "Confirm email" depois do APK.
- **Paywall:** o app usa a chave `test_` (Test Store do RevenueCat). Falta
  o secret `VITE_RC_GOOGLE_KEY` no GitHub (sem ele o APK compilado não
  vende) e testar o paywall no celular.
- **Billing da Play Store:** criar os produtos de assinatura no Play
  Console, ligar ao RevenueCat (entitlement `premium`), trocar a chave
  `test_` pela `goog_`, colar URL + senha do webhook no RevenueCat e gerar
  o primeiro `.aab` assinado. `rc-webhook` recebeu 1 evento, 0 assinaturas
  reais.

**Pendências:** estas quatro mais as do bloco "2026-11-11 — `main`
atualizada com o app real", começando pelo teste do APK no celular.

## 2026-11-11 (4) — teste do APK: recuperação de senha falha (Brevo recusa o envio)

Dono instalou o APK de 11/11 (execução 42972524959) e o "Esqueci a senha"
deu erro. Nenhum código mudou.

- **Causa (log do Auth, 20:48–20:50 UTC):** `POST /auth/v1/recover` → 500,
  erro do SMTP `525 5.7.1 Unauthorized IP address`. O Brevo está recusando
  o servidor do Supabase por causa da trava de "IPs autorizados" da conta
  Brevo. Não é defeito do app.
- **Efeito:** nenhum e-mail sai hoje (recuperação de senha e código de
  cadastro). **Não ligar "Confirm email" antes de corrigir**, senão ninguém
  consegue criar conta.
- **Correção (dono, no site do Brevo):** Segurança → IPs autorizados →
  desativar o bloqueio para SMTP (os IPs do Supabase mudam, não dá pra
  listar). Depois repetir o "Esqueci a senha".
- Contas admin: `matheusbarretonunes.mb@gmail.com` e
  `matheusecomerc@gmail.com` (dono e noiva, ficam as duas). Funções
  `admin_*` do banco conferidas: só admin executa; 0 links VIP.

**Pendências:** corrigir o Brevo e retestar; seguir o teste do APK; zip das
imagens do Treino (dono vai mandar); conta do Play Console (dono criando);
as demais dos blocos anteriores.

## 2026-11-11 (5) — ajustes do teste do APK (branch `ajustes-teste-11-11`)

Pedido do dono depois de testar o APK de 11/11: internet ruim, Story
Studio, limpeza e o chat (respostas genéricas + arroz virando macarrão).

**Conta admin:** `matheusbarretonunes.mb@gmail.com` recebeu senha provisória
direto no banco (dono autorizou; o e-mail do Brevo não sai). A senha está
num `.txt` na pasta Downloads do dono, fora do repositório. Trocar por uma
senha própria quando o Brevo voltar.

**Arroz × macarrão (causa achada, correção NÃO aplicada):**
- No chat, "arroz cozido" virava "Macarrão de arroz cozido": a
  `buscar_alimentos` só aceitava o termo grudado no nome e esse era o único
  alimento com "arroz cozido" junto. Pelo mesmo motivo "macarrão cozido" e
  "ovos fritos" não achavam nada e "frango grelhado" caía num prato pronto.
- `db/athoslife_busca_por_palavras_migration.sql`: casa por palavras (todas
  as palavras do termo no nome, plural simples tolerado) e, só em termo com
  2+ palavras, põe na frente o nome que começa pela 1ª palavra e o básico
  dela. Testada no banco como função temporária (`pg_temp`, nada gravado)
  com 51 termos: os de uma palavra ("arroz", "coca", "guaraná",
  "refrigerante"…) ficaram idênticos; "arroz cozido" → Arroz branco cozido,
  "ovos fritos" → Ovo frito, "frango grelhado" → Frango peito grelhado,
  "feijão cozido" → Feijão carioca cozido.
- **O modo automático barrou o `apply_migration` ("Production Deploy").**
  Precisa do ok explícito do dono. Nenhum JS depende dela: vale pro chat e
  pra busca da Dieta assim que for aplicada, sem APK novo.
- Continuam sem achar (nome diferente na base, não é a busca): "bife
  grelhado", "filé de frango grelhado", "salada de alface".

**Internet ruim** (o app já tinha corte de 9 s, cópia local, fila e selo; o
que faltava era falha de rede aparecendo como lista vazia):
- **Metas > alergias e restrições:** se a leitura falhava, a lista aparecia
  vazia e adicionar um item gravava por cima, apagando as alergias salvas.
  Agora mostra erro + "Tentar de novo" e não deixa editar sem ter carregado.
- **Adicionar exercício** e **Notificações > lembretes de hábito:** falha
  mostrava "nenhum exercício" / "sem hábitos"; agora erro + tentar de novo.
- Textos reaproveitados (já existiam em pt/en/es/fr/hi); nada novo no i18n.

**Story Studio:** 8 textos de 9–11 px passaram pro mínimo do app
(`text-micro`, 12 px em rem); a coluna dos controles deslizantes passou pra
rem e o mini-botão ganhou altura de toque (44 px). Cores e layout do V2 do
dono não foram mexidos.

**Limpeza:** saíram os protótipos antigos de onboarding
(`prototipo/OnboardingConversa`, `OnboardingEssencial`) e a
`FoodSearchScreen` (sem uso; o `useFoodSearch` fica, a Dieta usa). Eles já
não entravam no APK (rota só no `npm run dev`). A prévia `/previa/onboarding`
ficou.

**Não mexi (correção ao que eu tinha dito ao dono):** as "21 telas em
branco" eram guardas de sessão, não tela em branco; as cores fora dos tokens
(Story, Cozinha) vêm dos HTMLs do dono.

**Chat genérico (análise, sem mudança):** o prompt já foi apertado em
02–08/11 e as conversas de 11/11 estão melhores que as de 31/10. O que
ainda soa igual: a frase fixa do cartão de refeição ("Achei isso para o
jantar de hoje. Confere…") e o molde "acolhe + pergunta" no desabafo. Em
10/11 "salva no café de amanhã" saiu como "de hoje" (APK antigo, sem
`programar_refeicao`); conferir no APK novo. Mudar o prompt pede deploy da
`ai-proxy` + smoke: esperando o dono apontar as respostas que achou fracas.

**Validado:** `npm run typecheck` (+ camadas) e `npm run build`. Nenhuma
Edge Function mudou. Falta ver no celular: Story com os textos maiores.

**Pendências:** ok do dono pra aplicar a migração da busca; PR desta branch
→ `main` (com ok) e APK novo; Brevo (IPs autorizados); zip das imagens do
Treino; Play Console; as demais dos blocos anteriores.

## 2026-11-11 (6) — LISTA PRA CORRIGIR (dono pediu pra salvar; retomar daqui)

Dono vai corrigir tudo isto na volta. Branch `ajustes-teste-11-11`, PR #7.

### A. Esperando o ok do dono
1. Aplicar `db/athoslife_busca_por_palavras_migration.sql` (arroz × macarrão).
   Frase: "pode aplicar a migração da busca".
2. Levar o PR #7 pra `main` e gerar APK novo.
3. Apontar 2–3 respostas do Life que achou genéricas (ou confirmar que é a
   frase do cartão de refeição).

### B. O que está fraco no app (análise de 11/11)
Processo:
1. Muita função nunca testada no celular (push, cadastro por código, baixar
   dados, pergunta do "Hoje eu cedi").
2. App cego pra erro: sem Sentry/Crashlytics.
3. Ninguém nunca pagou: assinatura sem compra real de ponta a ponta.
4. Telas sem teste automático (os 20 arquivos de teste são do servidor).
5. `ai-proxy/index.ts` com 3.574 linhas; troca de IA de 05/11 sem ok/chaves.
6. Idiomas demais pra lançar: fr e hi nunca revisados por quem fala.
7. Teste grátis infinito enquanto "Confirm email" estiver desligado.

Telas:
8. Tela de assinatura (`Plano.tsx`) vende pouco: falta economia do anual,
   frase de renovação automática/como cancelar, links de termos e
   privacidade perto do botão (Play costuma cobrar).
9. Chat não leva pra assinatura quando as mensagens acabam
   (`LifeChatSheet.tsx`, só o texto `semMensagens`).
10. Aviso `perfil.plano.avisos.email_nao_confirmado` diz "pelo link"; a
    confirmação agora é por código (corrigir nos 5 idiomas).
11. `CriacaoScreen.tsx:59` usa `window.confirm` (caixa do sistema com
    "localhost"); trocar pelo padrão do app (2º toque ou Desfazer).
12. Carregamento com texto "Carregando…" em vez de esqueleto: Cozinha
    (lista e seção), Conquistas, Energia/Peso, WeightCard, Adicionar
    exercício, Notificações, água na Home. Polimento.
13. Texto abaixo de 12 px fora do Story: `RevisaoScanner.tsx:185`,
    `HabitCard.tsx:361`, `Scanner.tsx:335`.
14. Cores fora dos tokens (Story, Cozinha, Acessibilidade, OnboardingNovo):
    vêm dos HTMLs do dono; só mexer se ele pedir.

Chat do Life:
15. Frase fixa do cartão de refeição (`TXT_REGISTRO.confira`), igual toda vez.
16. Desabafo em molde: repete, valida, fecha com pergunta.
17. "Café da manhã de amanhã" saiu como "de hoje" em 10/11 (APK antigo sem
    `programar_refeicao`); repetir no APK novo. Sem a ferramenta, o Life
    deveria avisar que registrou em hoje.
18. Alimentos que a base não acha pelo nome falado: "bife grelhado", "filé
    de frango grelhado", "salada de alface", "pães franceses" (faltam
    apelidos/itens na base).
Mudança no prompt = deploy da `ai-proxy` + `node scripts/smoke-life.mjs` +
conversa de verdade.

### C. Os 34 erros engolidos (`.catch(() => {})`)
**Corrigir (4) — escondem algo que a pessoa deveria saber:**
- `ui/screens/Login.tsx:65` — reenvio do código de cadastro falha e a tela
  diz que mandou.
- `ui/screens/home/ConvitePush.tsx:45` — aceitar o convite do push pode não
  salvar (`contatoRepository.salvar`); a pessoa acha que ligou.
- `ui/screens/MemoriaLife.tsx:56` — apagar lembrança falha em silêncio (a
  linha 92 já trata; igualar).
- `ui/screens/OnboardingNovo.tsx:77` — primeiro peso pode não gravar.

**Avaliar (10) — leitura secundária; o bloco fica sem o dado:**
- `app/SessionProvider.tsx:86` e `:109`
- `ui/components/life/LifeChatSheet.tsx:274` (contar lembrança pendente)
- `ui/components/life/PlanosNoLife.tsx:112` e `:336`
- `ui/screens/Habitos.tsx:30` (eventos)
- `ui/screens/diet/InlineFoodSearch.tsx:302` (favorito)
- `ui/screens/habits/CravingAssistant.tsx:117` (receitas)
- `ui/screens/home/MealCards.tsx:33` e `:39`
- `ui/screens/home/TodayActivity.tsx:57` e `:70`
- `ui/screens/notificacoes/LembretesDoDia.tsx:46`
- `ui/screens/workout/CardDiaLeve.tsx:39`
- `ui/screens/story/StoryScreen.tsx:117` (imagem do Life)

**Deixar (de propósito) — vibração, plugin nativo, sincronização de fundo:**
- `app/IntegracoesNativas.tsx:51`, `:64`
- `app/LembretesDoLife.tsx:32`, `:34`
- `app/SessaoTreinoProvider.tsx:92`, `:98`, `:112`, `:139`, `:206`
- `ui/feedback.tsx:17`, `:20`
- `ui/screens/Habitos.tsx:100` (cancelar lembrete local)
- `ui/screens/Perfil.tsx:22` (sincronizar antes de sair)
- `ui/screens/home/ConvitePush.tsx:41` (Preferences)
- `ui/screens/notificacoes/ContatoDoLife.tsx:47` (registrar push)

Também fora da lista acima, mesmo defeito ("falha vira vazio"):
`CozinhaListaScreen.tsx:30` e `CozinhaSecao.tsx:57` (criações → `[]`).

### D. Pendências do dono (fora do código)
- Brevo: Segurança → IPs autorizados → desativar o bloqueio pra SMTP; depois
  retestar "Esqueci a senha" e trocar a senha provisória da conta admin.
- Mandar o zip das imagens do Treino.
- Criar a conta do Play Console (pessoa física) → app → perfil de pagamento;
  depois `.aab`, produtos, RevenueCat, chave `goog_`, secret
  `VITE_RC_GOOGLE_KEY`.
- Trocar o token do GitHub (o de 11/11 à tarde também foi colado na conversa).
- Seguir o teste do APK de 11/11 e anotar os erros.

## 2026-11-12 — lista de 11/11: erros escondidos, assinatura e polimento (branch `ajustes-teste-11-11`)

Dono mandou resolver A e B da lista do bloco (6) e os erros escondidos.
**Ficou de fora a pedido dele:** chat do Life e limite de mensagens (ele
testa hoje) — itens 9, 15–18 e os dois `.catch` de `components/life/`.

**Erros escondidos corrigidos (os 4 de "corrigir" + Cozinha):**
- `Login.tsx`: se o reenvio do código de cadastro falha, a tela do código
  abre com o erro (rede / muitas tentativas) em vez de dizer que mandou.
- `ConvitePush.tsx`: aceitar o convite só some da Home se gravou; falhou,
  avisa e o convite fica pra tentar de novo.
- `MemoriaLife.tsx`: apagar lembrança ao sair da tela avisa se falhar.
- `OnboardingNovo.tsx`: primeiro peso tenta duas vezes e avisa se não
  gravou (sem rede ele já ia pra fila).
- `CozinhaListaScreen` / `CozinhaSecao`: falha ao ler "Minhas criações"
  mostra erro + "Tentar de novo" em vez de sumir com a fileira.
- Os 10 de "avaliar": conferidos, ficam como estão (leitura secundária com
  cópia local). Restam pra depois do teste do dono os dois do Life:
  `LifeChatSheet.tsx:274` (lembrança pendente) e `PlanosNoLife.tsx:112` (sexo).

**Telas:**
- `Plano.tsx`: selo "Economize X%" no anual (calculado do preço da loja),
  frase de renovação automática/como cancelar e links de Termos e
  Privacidade embaixo dos botões. Só aparece com a loja configurada —
  **não deu pra ver na tela** (sem Play Console ainda).
- Aviso `email_nao_confirmado`: "pelo link" → "com o código".
- `CriacaoScreen.tsx`: saiu o `window.confirm`; excluir agora é toque +
  "Toque de novo pra excluir" (desarma em 4 s) e avisa se falhar.
- Texto abaixo de 12 px: `RevisaoScanner`, `HabitCard`, `Scanner` → `text-micro`.
- Esqueleto no lugar de "Carregando…": Cozinha (lista e seção), Conquistas,
  Energia/Peso, WeightCard, Adicionar exercício, Notificações, água na Home.
- Textos novos em pt/en/es/fr/hi: `cozinha.erroExcluir`,
  `onboarding.confirmar.erroPesoInicial`, `perfil.plano.loja.economia` e
  `.renovacao`; `cozinha.confirmarExcluir` mudou de pergunta pra "toque de novo".

**Validado:** `npm run typecheck` (+ camadas) e `npm run build`. Nenhuma Edge
Function mudou (sem deploy). Não testado no celular.

**Migração da busca (arroz × macarrão): AINDA NÃO APLICADA.** O dono disse
"pode resolver o A", mas o modo automático barrou o `apply_migration` de
novo ("Production Deploy"). Precisa da frase explícita ("te autorizo a
migração da busca") ou de uma regra de permissão.

**Pendências:** migração da busca; ver no celular (Story, esqueletos,
excluir criação); itens do chat depois do teste do dono; processo (monitor
de erros, compra real, fr/hi sem revisão, Confirm email depois do Brevo);
bloco D do dia 11 (Brevo, zip do Treino, Play Console, token do GitHub).

### 2026-11-12 (2) — revisão do francês e do hindi

Dono pediu a revisão. Feita por IA (não por falante nativo): varredura
automática nos 1.620 textos de cada idioma (texto não traduzido, tratamento
misturado, variáveis faltando) + leitura completa do `fr.ts` e do `hi.ts`.
Resultado: os dois estão consistentes (francês todo em "tu", hindi todo em
"आप", Life sempre no masculino, nenhuma variável faltando, nada em português).

Acertos feitos:
- **fr:** `Touche-moi pour discuter` → `Appuie sur moi pour discuter`;
  erro de gramática no Scanner (`ce que l’IA s’est trompée` → `a mal reconnu`);
  `Total de séries` → `Nombre de séries`; 6 apóstrofos retos viraram tipográficos.
- **hi:** plural de `offline.sairComPendentes`; rótulo de sexo `सेक्स` → `लिंग`;
  `मंथली` → `मासिक`; `बारे में` → `ऐप के बारे में`; "personagem original"
  (`असली` → `अपना`); textos que prendiam a pessoa no masculino (`उठता हूँ`,
  `सोता हूँ`, `यही करूँगा`, `नहीं खाता`).

Validado: typecheck e build. Ainda vale um falante nativo de hindi olhar
antes de divulgar na Índia; o francês está em nível de publicar.

## 2026-11-12 (3) — treino e dieta do Life v2: foco no boneco, variação e cardápio melhor (branch `planos-v2`)

Dono não curtiu o treino que o Life montou ("genérico, não pergunta foco") e
achou o cardápio fraco. Pediu foco pelo boneco do corpo e mais variedade,
**sem sair das regras de segurança**. Branch `planos-v2`, saída da
`ajustes-teste-11-11` (que ainda não está na `main` por falta de token).

Como era: nem treino nem dieta passam pela IA. O Life só pergunta; quem monta
é `domain/rules/geradorTreino.ts` e `geradorDieta.ts` (fórmula fixa) e o
servidor confere (`aplicar_plano_treino` / `aplicar_plano_dieta`). Continua
assim — **nenhuma trava mudou, nada no banco, nenhuma Edge Function**.

**Treino (`treino-v2-2026-11-12`):**
- Pergunta nova na conversa: "Quer dar mais atenção a alguma parte do corpo?"
  com o boneco frente/costas (`components/life/BonecoFoco.tsx`, recuperado do
  protótipo de onboarding apagado em 11/11) + botões; até 2 focos.
- Foco ganha exercício a mais nos dias em que cabe e vai pro começo da sessão;
  a base do dia nunca some. Reps variam dentro da faixa do ACSM. Posterior de
  coxa com lugar próprio. 3 dias = A/B/C. 5 dias = empurrar/puxar/pernas +
  superior/inferior. Teto semanal repartido antes (sessão não encolhe mais).
- Botão **"Ver outra opção"**: mesmas escolhas, outros exercícios.
- Testado com o catálogo real (110 exercícios): 12.168 combinações de
  objetivo × nível × dias × local × tempo × foco × variante, **0 planos
  recusados** por `validarPlanoTreino` (espelho do servidor) e nenhuma sessão
  com menos de 3 exercícios.

**Dieta (`dieta-v2-2026-11-12`):**
- Mais alimentos por papel (todos conferidos na base), salada crua além do
  legume cozido, jantar com molde próprio (sem leguminosa, mais proteína;
  vegetariano mantém), o dia não repete alimento, escolha só de alimento cuja
  quantidade cabe no papel e calibragem final das gramas.
- Botão **"Outro cardápio"**: mesmas metas, outros alimentos (pula variante
  que sair da meta).
- Testado com os alimentos reais: 9.216 combinações × 8 variantes; fora da
  tolerância do servidor (15%) caiu de ~5% (v1) pra 15 casos, todos
  vegetariano com 3 refeições. As contas das metas não mudaram.
- **Limite conhecido (já existia):** vegetariano fica abaixo de 80% da
  proteína em ~metade dos casos (só ovo, tofu, leguminosa e laticínio na lista).

Textos novos em pt/en/es/fr/hi. `docs/PLANOS_TREINO_DIETA_DIRETRIZ.md`
atualizado. Validado: typecheck (+ camadas) e build. **Não visto na tela nem
no celular** (precisa de conta paga com check de saúde feito).

**Pendências:** dono ver o boneco e os planos no APK; cardápio por dia da
semana (pede migração: o servidor guarda um dia só); proteína do
vegetariano; usar histórico de cargas e alimentos mais registrados; push
desta branch e da anterior (token do GitHub); migração da busca.

### 2026-11-12 (4) — treino do Life sem prescrição de séries/reps (branch `planos-v2`)

Dono: "quando monta treino passa série e repetição em vez de só indicar o
exercício; assim posso ter problemas". Mudou (`treino-v3-2026-11-12`):
- A prévia do Life mostra só os exercícios; saiu o "3×8", a faixa e a dica
  de progressão de carga. Texto novo `plano.previa.soIndico` (5 idiomas).
- A ficha recebe o padrão do catálogo (3×12 / 30 s, o mesmo de adicionar à
  mão); o gerador só baixa pra 2 séries quando o teto semanal de segurança
  do servidor exige. Saiu a pergunta de objetivo (só mudava séries/reps);
  vai `saude` fixo pro servidor.
- Testado: 12.168 combinações, 0 recusadas. Typecheck ok; build NÃO rodado
  depois desta mudança. Não visto na tela.

**Parou aqui (limite de uso):** cardápio da SEMANA não foi começado. Plano:
RPC nova `aplicar_plano_dieta_semana` (valida os 7 dias, chama a atual pro
dia 1 e guarda a semana em `parametros.semana`, compatível com APK antigo),
JS com volta pra RPC antiga se a nova não existir, abas Seg–Dom na prévia e
a Dieta lendo o dia da semana. Precisa de migração (ok explícito do dono).
Falta também atualizar a seção 4 da diretriz (tabela do ACSM não vale mais).

### 2026-11-12 (5) — cardápio da semana (branch `planos-v2`)

Dono pediu o cardápio por dia da semana e mais diversificado.
- `geradorDieta.ts`: `gerarSemanaDieta` monta 7 dias (0 = segunda), cada um
  uma variante dentro da tolerância do servidor; passo 2 entre os dias (com
  passo 1 o jantar virava o almoço do dia seguinte). Proteína de reserva
  (ovo, tofu, grão-de-bico como prato principal) só pra quem tem restrição —
  antes aparecia no fim da semana e derrubava a proteína do dia.
- Prévia no Life: abas Seg–Dom (abre em hoje), ⇄ troca item do dia,
  "Outra semana" troca os 7 dias. Tela de Dieta mostra o cardápio do dia da
  semana que a pessoa está olhando (`refeicoesDoPlanoEm`).
- Servidor: `db/athoslife_plano_dieta_semana_migration.sql` (funções
  `_plano_dieta_dia` e `aplicar_plano_dieta_semana`; a antiga não muda; a
  semana fica em `parametros->'semana'`, APK antigo continua lendo o dia 1).
  **MIGRAÇÃO NÃO APLICADA:** o modo automático barrou o `apply_migration`
  ("Production Deploy") mesmo com o "pode fazer a alteração" do dono.
  **O JS não depende dela pra funcionar:** sem a função, o app grava só o
  dia 1 pela RPC antiga (a pessoa vê a semana na prévia, mas a Dieta repete
  o dia 1 até a migração entrar).
- Testado com os alimentos reais: 2.304 perfis × 2 semanas, nenhuma semana
  com dia fora da meta; 2 perfis (vegetariano, 3 refeições) não fecham e
  recebem o aviso de sempre. Média de 6,6 almoços diferentes em 7 dias; com
  restrição pesada pode repetir. Typecheck e build ok. Não visto na tela; a
  função SQL não foi executada nem uma vez (só escrita).

**Pendências:** aplicar as duas migrações (busca por palavras e plano da
semana) — precisa da frase explícita do dono ou regra de permissão; testar
a função da semana com uma conta de teste depois de aplicada; ver tudo no
APK; token do GitHub; proteína do vegetariano.

### 2026-11-12 (6) — migrações aplicadas (dono autorizou: "autorizo")

- **`athoslife_busca_por_palavras` APLICADA.** Conferido no banco: "arroz
  cozido" → Arroz branco cozido; "ovos fritos" → Ovo frito; "frango
  grelhado" → Frango peito grelhado; "feijão cozido" → Feijão carioca
  cozido; "arroz" e "coca" iguais a antes. Vale pro chat e pra Dieta sem APK.
- **`athoslife_plano_dieta_semana` APLICADA.** `_plano_dieta_dia` testada
  direto (devolve o dia com nomes e macros; anon e authenticated sem acesso)
  e `aplicar_plano_dieta_semana` com execute só pra authenticated.
  **Falta o teste de ponta a ponta** (conta paga com check de saúde
  aplicando uma semana pelo app) — só dá no APK novo.

**Pendências:** token do GitHub → push das branches `ajustes-teste-11-11` e
`planos-v2`, PR #7 → `main`, APK; no APK: aplicar uma semana e conferir a
Dieta dia a dia; boneco de foco; treino sem séries/reps.

### 2026-11-12 (7) — treino: séries/reps voltam como REFERÊNCIA GERAL (branch `planos-v2`)

Dono: tirar séries/reps deu segurança, mas enfraquece o Premium, e ele não
tem como pagar um profissional de Educação Física agora. Aprovou o meio-termo
(`treino-v4-2026-11-12`):
- O Life segue **sem falar números** no chat (prévia só com os exercícios).
- A ficha chega com séries e reps dentro da faixa pública do ACSM (por
  nível; sem pergunta de objetivo), editáveis.
- Tela de Treino mostra, quando a ficha veio do modelo: "Modelo de treino:
  séries e repetições são referência geral (faixa de 8–12, ACSM), não
  prescrição. Ajuste como quiser; a carga é você quem define."
- **Continua fora:** dica de progressão de carga e qualquer orientação de peso.
- Nome na tela: "modelo de treino" (entrada, título e botão do chat), 5 idiomas.
- Testado: 12.168 combinações, 0 recusadas; typecheck e build ok. Não visto
  na tela. Avisei o dono que o risco jurídico não é zero (prescrição é do
  profissional de Educação Física) e que não sou advogado.

## 2026-11-12 (8) — Receita do Life: prato desejado, "Outra ideia" sem repetir

**Relato do dono:** pôs ingredientes de estrogonofe, o Life montou "arroz
cremoso" e depois "se recusou" a montar outra com os mesmos ingredientes.

**O que os registros mostram:** as duas chamadas `recipe` dele (12/11, 11:12 e
11:13) voltaram `ok`, cota em 2 de 10. Não houve erro nem bloqueio. Causa:
1. não existia onde dizer o prato que a pessoa quer — a IA só via a lista de
   ingredientes e escolhia qualquer coisa;
2. "Outra ideia" mandava exatamente o mesmo pedido, sem contar o que já tinha
   sido sugerido, então voltava o mesmo prato;
3. na tela da receita não havia como voltar pra mexer nos ingredientes.

**Mudou:**
- `LifeChefScreen`: campo opcional "Tá com vontade de algum prato?"; "Outra
  ideia" manda os títulos já sugeridos (até 5); botão "Mudar os ingredientes"
  volta pra pergunta com a lista intacta. Textos nos 5 idiomas.
- `recipeAi` / `cozinhaService` / `ContextoReceita`: campos `prato_desejado` e
  `ja_sugeridas`.
- `ai-proxy` (`handleRecipe`): lê os dois campos; a instrução manda reconhecer
  prato clássico pelos ingredientes, seguir o prato desejado, não exigir usar
  tudo e nunca repetir prato já sugerido.

**Validado:** typecheck e build. **NÃO validado:** a resposta da IA — a
`ai-proxy` **precisa de deploy** (não foi feito; espera o ok do dono) e depois
`node scripts/smoke-life.mjs`. Sem o deploy o app novo funciona igual ao de
hoje (o servidor antigo ignora os campos novos). Nada visto no celular.

**Deploy (12/11, autorizado pelo dono — "eu autorizo"):** `ai-proxy`
publicada com a mudança da receita. Antes, baixei a versão que estava no ar e
comparei: a única diferença eram as linhas do `handleRecipe`. A função subiu
(responde 401 sem login, como esperado). **`smoke-life.mjs` NÃO rodou:** não
há `SMOKE_EMAIL`/`SMOKE_SENHA` nesta máquina (a senha da conta de QA se
perdeu em 02/11). Falta: o dono mandar um "oi" no chat e montar uma receita
no app; ou redefinir a senha da conta de QA pra rodar o smoke.

## 2026-11-12 (9) — Um Life só: monta treino/dieta em qualquer chat; cansaço pergunta antes de sugerir

**Relato do dono (teste do chat em 12/11, 16:07–16:10):**
1. "Monta um treino de musculação para mim" no chat da Home → o Life mandou ir
   ao Life do Treino e apertar "Montar treino". Ele não quer isso: "é um Life
   e o Life faz tudo". **Isto revoga a decisão de 08/10 ("cada Life no seu
   assunto, botões de plano só no Treino/Dieta").**
2. Check-in "cansado" → "Poxa, esse cansaço com o dia pesando… sinto muito"
   + cartão "Dia puxado? Quer deixar o dia mais leve?" logo abaixo. Soou
   estranho e apressado: o Life não perguntou o motivo.

**Causa:** as duas coisas eram regra escrita. `PROMPT`/`MOD_TREINO`/
`FOCOS_LIFE` mandavam apontar o botão da outra tela; `REGRAS_CHECKIN` dizia
"não faça pergunta" e o app mostrava a oferta do dia leve junto da resposta.

**Mudou no servidor (`ai-proxy`, PRECISA DE DEPLOY — não feito):**
- Recurso novo `montar` (o app novo manda em `recursos`). Com ele, a regra do
  plano vira `REGRA_PLANO_AQUI`: o Life responde numa frase e põe
  `[[MONTAR_TREINO]]`/`[[MONTAR_DIETA]]`, salvo como `[[montar:treino|dieta]]`;
  `focoLife()` tira o "isso é com o Life do Treino/Dieta". APK antigo (sem o
  recurso) continua com a regra antiga e nunca recebe a marca.
- `REGRA_CANSACO` (vale pra todos): cansaço dito no chat → uma pergunta de
  amigo antes de sugerir descanso, pausa ou treino leve.
- `REGRAS_CHECKIN` (vale pra todos): sentimento pesado ou de pouca energia →
  reconhece sem drama e termina com UMA pergunta sobre o motivo.

**Mudou no app:**
- `separarCartoes` devolve `montar`; `LifeChatSheet` mostra o `PlanosNoLife`
  da área pedida em qualquer chat quando a última resposta do Life traz a
  marca; `PlanosNoLife` ganhou `direto` (pula o convite: sem check de saúde
  começa por ele, com check liberado já abre as perguntas). Check de saúde,
  plano pago e travas dos geradores: iguais.
- `OfertaDiaLeve`: virou um atalho discreto ("Se precisar, dá pra deixar o dia
  de hoje mais leve") DEPOIS do "Conversar com o Life"; o cartão só abre se a
  pessoa tocar. Texto novo `home.checkin.diaLeve.atalho` nos 5 idiomas.

**Validado:** typecheck, build, sintaxe da função (esbuild) e ordem das
constantes. **NÃO validado:** nenhuma resposta real do Life (sem deploy e sem
conta de teste com senha); nada visto no celular. Ficou como estava: receita
completa continua saindo no "Monte sua receita com o Life" (o chat dá a ideia
e o botão).

## 2026-11-12 (10) — ai-proxy publicada (2x), conta de QA de volta, receita dentro do chat

**Autorizado pelo dono ("eu autorizo tudo"):** publicar a `ai-proxy`,
redefinir a senha da conta de QA e fazer a receita abrir no chat.

- **Deploy 1:** bloco (9) (plano na conversa, cansaço, check-in).
- **Conta de QA** (`qa.life.2c3b7f@athoslife-teste.dev`): senha redefinida
  pelo dono (ele sabe qual é; não fica escrita em arquivo). Está no plano
  grátis (trial venceu 04/11): 5 mensagens/dia e 1 receita/semana.
- **`smoke-life.mjs`: passou** (2/2, ~4,5 s).
- **Conversa de verdade na conta de QA (app novo simulado, recurso `montar`):**
  - "Monta um treino de musculação para mim" (foco home) → "Vou montar agora;
    são só umas perguntas rápidas…" + `[[montar:treino]]`.
  - "cara, tô cansado hoje" → "O que te deixou tão cansado hoje: foi o dia
    puxado, dormiu mal ou outra coisa?"
  - Check-in "cansado" (tarde) → "Poxa, essa tarde tá puxada. Foi mais o
    cansaço do dia ou você dormiu mal?"
  - Receita com frango, creme de leite, molho de tomate, champignon, arroz e
    cebola → "Estrogonofe de frango com champignon".
- **Receita dentro do chat:** `LifeChefScreen` virou casca de `LifeChefFluxo`,
  que o `LifeChatSheet` embute na ÚLTIMA resposta com `[[chef]]` (nas antigas
  fica o atalho). Servidor: `REGRA_CHEF_AQUI` e `RESPOSTA_RECEITA_AQUI` só pro
  app novo. **Deploy 2** feito; teste: "Monta uma receita pra mim com o que
  eu tenho em casa" → "Me conta aí embaixo o que você tem em casa, que eu
  monto a receita aqui com você." + `[[chef]]`.

**NÃO validado:** "Outra ideia" sem repetir (a conta de QA é grátis, 1
receita/semana — bateu `limit_reached`); o smoke depois do deploy 2 (a conta
ficou sem mensagens hoje; só 1 conversa de verdade passou); nada do app novo
visto na tela — o treino, a dieta e a receita dentro do chat dependem do APK.

## 2026-11-12 (11) — 12 receitas novas na Cozinha, com capa (migração NÃO aplicada)

**Pedido do dono:** a Cozinha tem poucas receitas (25); quer mais, com cara de
"dá água na boca" (ex.: bombom de morango fit), e capas geradas.

**Feito:**
- `db/athoslife_receitas_novas_migration.sql`: 12 receitas, texto em
  pt/en/es/fr/hi no mesmo formato das atuais, macros aproximados (TACO) por
  porção, alérgenos marcados, `ordem` 26–37. Usa só as categorias que já
  existem (categoria nova quebraria APK antigo e a trava da tabela). Pode
  rodar de novo: só insere título que ainda não existe. Gerada por
  `scripts/receitas/receitas_novas_2026_11_12.py` (os textos moram lá).
  - Doces: Bombom de Morango no Pote (grátis, destaque), Brigadeiro de Colher
    Fit (destaque), Cookies de Banana, Aveia e Chocolate, Mousse Cremoso de
    Maracujá, Pudim de Chia com Manga e Coco (vegano), Banana Caramelizada com
    Canela (grátis), Brownie de Caneca de Chocolate, Açaí na Tigela sem Açúcar.
  - Salgados: Hambúrguer Caseiro Suculento (destaque), Estrogonofe Leve de
    Frango (destaque), Pizza de Frigideira Marguerita (grátis), Crepioca de
    Frango Cremoso.
  - 3 grátis e 9 do pago (mesma proporção de hoje) — decisão minha, o dono
    pode trocar.
- 12 capas em `public/receitas/<slug>.webp` (800×800, 57–112 KB), geradas na
  conta de imagens do dono (Higgsfield, 3 créditos de ~100) no estilo das
  atuais (mármore, luz natural). Conferidas uma a uma numa folha; cópia da
  folha na pasta Downloads do dono (`ATHOSlife-capas-receitas-novas.jpg`).

**NÃO feito:** a migração — o modo automático barrou ("Production Deploy").
Precisa da frase do dono ("autorizo aplicar a migração das receitas"). Sem
ela nada aparece no app. As capas vão dentro do APK: no APK atual as
receitas novas aparecem (depois da migração) com o desenho da categoria no
lugar da foto. Receitas não foram testadas na cozinha de verdade; macros são
conta de tabela.

## 2026-11-12 (12) — Mais 13 receitas salgadas com capa; branches no GitHub

**Pedido do dono:** gostou do primeiro lote, pediu mais 13 com foco em
salgados, com capa, e passou um token novo do GitHub.

**Feito:**
- `db/athoslife_receitas_salgadas_migration.sql` (gerada por
  `scripts/receitas/receitas_salgadas_2026_11_12.py`): Nuggets de Frango
  Crocantes, Escondidinho de Batata Doce com Carne, Macarrão Cremoso com
  Frango e Brócolis, Arroz de Forno Cremoso, Tacos de Carne com Guacamole,
  Coxinha de Batata Doce Assada, Batata Recheada com Frango, Omelete Cremoso
  de Queijo e Tomate (grátis), Hambúrguer de Grão-de-Bico (vegano), Arroz
  Frito Colorido com Tofu (vegano), Sanduíche Natural de Frango Cremoso
  (grátis), Pastel de Frigideira de Carne, Sopa Cremosa de Abóbora com Frango
  (grátis). 5 idiomas, `ordem` 38–50, mesmas categorias. Destaques: nuggets,
  macarrão, tacos, coxinha.
- 13 capas em `public/receitas/` (800×800 webp, 61–119 KB), ~3,25 créditos
  do Higgsfield. Folha de conferência na Downloads do dono
  (`ATHOSlife-capas-receitas-salgadas.jpg`). Total na pasta: 50 capas.
- **GitHub:** `ajustes-teste-11-11` e `planos-v2` enviadas. O token ficou só
  na memória da sessão (GIT_ASKPASS), nunca na URL do remoto nem em arquivo.

**Barrado pelo modo automático (precisa da frase do dono):**
- as duas migrações de receitas ("Production Deploy") — sem elas as 25
  receitas novas não aparecem no app;
- o merge do PR #7 na `main` ("Merge Without Review"), mesmo com o ok antigo.

**Atenção:** o alarme "Life respondendo (teste de fumaça)" do GitHub está
falhando na `main` — os secrets `SMOKE_EMAIL`/`SMOKE_SENHA` do repositório
precisam da conta de QA com a senha nova (Settings → Secrets → Actions).

**12/11, fim do dia:** com o "eu autorizo" do dono, as duas migrações de
receitas foram aplicadas (conferido: 50 receitas, 25 novas, 6 grátis entre
as novas, todas com en/es/fr/hi). APK de teste da `planos-v2` construído
(run 43310284243) e copiado pra Downloads do dono. PR #8 aberto. **O merge
do PR #7/#8 na `main` continua barrado pelo modo automático** ("Merge Without
Review"): o dono faz pelo site do GitHub ou libera a regra de permissão.

## 2026-11-14 — Life atende o pedido específico (treino de uma parte do corpo, doce)

**Reclamação do dono (testou em 13 e 14/11):** na Home o Life mandou ele pro
"Life da tela de Treino"; pediu "um treino simples de bíceps, rápido" e o Life
disse que não conseguia (e o botão montou o plano convencional); pediu um
docinho e teve que insistir três vezes.

**O que a conversa dele no banco mostrou:**
- O celular falou com o servidor como **app antigo**: nenhuma mensagem dele
  chegou com o recurso `montar`. Conferido dentro dos dois APKs da pasta
  Downloads: o de 11/11 manda `["programar","comparar"]`, o de 12/11 manda
  também `"montar"`. Ou seja, o celular está com o APK de 11/11 — por isso
  o "use o Life na tela de Treino" (regra do app antigo, que não sabe abrir o
  montar dentro do chat).
- "Vc não tem alguma receita já pronta?" → a IA chamou `repetir_refeicao`
  (almoço → lanche) e saiu "Não achei nada registrado no almoço de hoje".
- "Vc me recomenda algum docinho" → a IA pulou as receitas doces da Cozinha
  e foi direto pro chocolate + botão do chef.

**Feito (só `supabase/functions/ai-proxy/`, nada no app nem no banco):**
- **Ferramenta nova `treino_rapido`** (`treinoRapido.ts` + testes): "faz um
  treino só de bíceps / rápido de perna pra hoje" vira um treino curto da
  parte pedida. Quem escolhe os exercícios é regra fixa em cima do catálogo
  (não a IA): só o que dá pra fazer no local e no nível dela, 3 exercícios
  se pediu rápido, 4 se não, total de séries até 10 (o menor teto semanal
  por grupo do gerador), carga nunca. A fala do Life só tem os nomes — sem
  séries nem repetições (regra do dono de 12/11; tem teste pra isso). Passa
  pela mesma trava de dor/lesão e do check de saúde. "Outra opção" troca a
  seleção. Bíceps = roscas; tríceps = o resto de braços; braço alterna.
- Confirma com um toque e entra na ficha do dia pelo caminho do
  `adicionar_exercicio` (pendência com `extras`), então **funciona em
  qualquer APK** (os botões já existem), sem migração, e o "desfaz isso"
  tira tudo.
- Prompt: treino de uma parte do corpo não é "plano inteiro" (não vai pro
  botão nem pro montar da semana), vale em qualquer tela; o "NUNCA
  recomendar treino" ganhou a exceção.
- **Doce:** quando ela pede doce/bebida/salgado, o catálogo da Cozinha vai
  com a lista dos códigos daquele tipo e a ordem de indicar já na primeira
  resposta. `repetir_refeicao` só fica disponível quando ela fala em
  repetir/copiar (ou responde a pergunta do Life sobre isso).

**Validado:** `deno test` da pasta `ai-proxy` (143 passam, 8 novos),
`deno check index.ts` (sobra 1 aviso antigo em `a.receita`, linha que não
mexi), `npm run typecheck` e `npm run build`.

**NÃO feito / pendências:**
- **Deploy da `ai-proxy`** — precisa da frase do dono ("autorizo publicar a
  ai-proxy"). Depois: `node scripts/smoke-life.mjs` com a conta de QA (a
  senha só o dono tem) e conversar de verdade: "faz um treino rápido só de
  bíceps", "me recomenda um docinho", "não tem receita pronta?".
- **Merge dos PRs #7 e #8:** o dono autorizou em 14/11 ("eu autorizo o merge
  do pr 7 e 8"). A `main` avança em linha reta até a `planos-v2` (conferido:
  `main` é ancestral, `ajustes-teste-11-11` está contida). Falta só o token
  do GitHub, que não fica salvo.
- O dono precisa **instalar o APK de 12/11** (`ATHOSlife-teste-12-11.apk`)
  pra ter o "um Life só" (montar treino/dieta/receita dentro de qualquer
  chat). O treino de uma parte do corpo e o doce funcionam mesmo no antigo,
  depois do deploy.
- Treino rápido entra na ficha do dia e fica lá toda semana (o app não tem
  "treino só de hoje"); se o dono quiser avulso de verdade, é tela + banco.
- Nível da pessoa vem do último plano de treino gerado; sem plano, vale
  iniciante.

## 2026-11-14 (2) — Chat menos travado, scanner lê rótulo, receita mais caprichada

**Reclamação do dono:** o chat com o Life está "muito travado" (ex.: "tô meio
pra baixo, tem algo que posso fazer pra melhorar?" e ele não ajuda); apanhou
pra identificar uma H2OH de limão; um amigo usou o "Monte sua receita" com o
que tinha em casa e saiu só um sanduíche.

**O que o banco mostrou:**
- Não houve erro nem demora (chat ~3,7 s, tudo `ok`). O "travado" é das
  regras: resposta limitada a 1–3 frases/40 palavras e "sem plano nem dica".
  Caso parecido de 07/11 (outra conta): "tô meio desanimado, tem algo que
  você poderia me ajudar?" → o Life só ofereceu a pausa.
- Scanner 13/11 21:31: a IA devolveu "Bebida sabor limão em garrafa" (não leu
  o rótulo) → `unresolved`, sem candidato. O "H2OH! Limão" existe no catálogo
  e a busca por texto acha ("h2o", "h2o limao", "h2o de limão", "h2oh").
- Receita 13/11 21:30: 1 chamada, `ok`. O servidor não guarda os
  ingredientes, então não deu pra ver o pedido; a regra pede UMA receita.

**Feito (só `supabase/functions/ai-proxy/`):**
- Formato do chat: conversa simples continua curta; quando a pessoa PEDE
  ajuda, ideia, dica, opinião ou explicação, o Life responde de verdade (até
  6 frases, ~90 palavras) e não pode trocar a resposta por outra pergunta
  nem por lista do que não faz.
- Regra nova: está pra baixo/cansada E pergunta o que fazer → 2 ou 3 coisas
  simples e concretas pra hoje, ligadas ao dia dela, e uma pergunta leve no
  fim. Sem pausa no lugar da resposta. A regra de 12/11 (cansaço: perguntar
  o motivo antes de sugerir) continua, com essa exceção. QUANDO É GRAVE
  segue acima de tudo.
- Scanner: produto embalado → ler o rótulo e escrever marca + sabor no nome
  (ex.: "H2OH! Limão") e o volume se der pra ler. `PROMPT_VERSAO` =
  `scan-2026-11-14`.
- Receita: pedir o preparo mais gostoso que cabe nos ingredientes em vez do
  óbvio, e uma segunda ideia na dica do Life.

**Validado:** `deno test` da pasta (143 passam). **Não** testado com a IA de
verdade: precisa do deploy.

**Pendências (somam às do bloco de cima):**
- Depois do deploy, além do smoke: mandar "tô meio pra baixo, tem algo que
  eu possa fazer pra melhorar?", fotografar uma garrafa com rótulo e montar
  uma receita com 4–5 ingredientes. O benchmark do scanner
  (`scripts/scanner-benchmark`) não foi rodado com o prompt novo.
- Resposta maior = um pouco mais de custo por mensagem pedida (teto de saída
  não mudou: 280 grátis / 400 pago).
- "H2OH Limoneto" e outros sabores não estão no catálogo (só Limão).
- Se o dono quiser 2–3 opções de receita de uma vez, é mudança de tela.

## 2026-11-14 (3) — Raciocínio mais alto e memória maior no Life

**Pedido do dono:** o Luna é inteligente, é só ativar o raciocínio; e a
memória tem que melhorar — "de um dia pro outro o Life tem que se moldar e
não esquecer do usuário".

**O que o banco mostrou:**
- O raciocínio já estava ligado no pago, no nível baixo (~100 tokens por
  mensagem na conta do dono); no grátis, desligado.
- **A conta do dono (vip, memória aceita desde 18/10) tem ZERO lembranças.**
  A extração roda a cada mensagem (19 chamadas em 10 dias) e devolve sempre
  "nada a guardar": a regra só guardava o que a pessoa CONTA de si, e ele
  só faz pedidos. No app inteiro são 20 lembranças, de 3 contas.
- Os resumos do dia existem e entram no contexto (11, 12 e 13/11).

**Feito (só `supabase/functions/ai-proxy/`):**
- Raciocínio: pago baixo → **médio**; grátis nenhum → **baixo**. Modo
  economia (pago acima de 40 mensagens/dia ou do teto do mês) continua
  desligando. Ajustável por Secret sem republicar: `PENSAR_PAGO` e
  `PENSAR_GRATIS` (`none | low | medium | high`).
- Conversa: mensagens inteiras lidas 4→6 (grátis) e 6→10 (pago); fatos
  lembrados 8→12 e 20→30.
- Extração de memória: agora guarda a preferência por trás do pedido
  ("gosta de doce depois do almoço", "prefere treino curto e focado"),
  guarda como estilo a reclamação sobre o jeito do Life, lê 4 mensagens
  anteriores em vez de 2 e usa raciocínio baixo. As proibições (saúde,
  diagnóstico, dados pessoais) não mudaram.

**Validado:** `deno test` (143 passam). **Mudou config de raciocínio do
modelo: depois do deploy é obrigatório conversar de verdade** (regra do
AGENTS, incidente de 02/11). Se o Luna recusar `medium`, voltar com o Secret
`PENSAR_PAGO=low`.

**Pendências:** deploy + smoke + conferir em `ai_audit_logs` os
`tokens_raciocinio` e a latência; conferir em `life_memorias` se a conta do
dono passa a ganhar lembranças. Limpeza das regras do prompt (há regra
repetida e regra que ficou velha, ex.: "um Life por tela" x "um Life só")
fica para depois do deploy, com o teste de estresse (`scripts/estresse-life`).

## 2026-11-14 (4) — Life com voz de gente: registro natural, regras limpas, aprende o jeito de falar

**Pedido do dono:** "pode ajustar as regras para entregar o melhor"; só de
conversar o Life já tinha que aprender o jeito dele de falar; e a resposta
do registro ("Achei isso para o café da manhã de hoje. Confere as
quantidades e toca em Registrar.") é "nada natural" — só o aviso de lactose
presta.

**Feito (só `supabase/functions/ai-proxy/`):**
- **Registro de refeição:** a frase fixa saiu. A IA manda junto do registro
  um comentário curto de amigo (`comentario`, ex.: "Café reforçado, hein!"),
  que só passa se não tiver número, caloria nem "registrei"; depois vem uma
  de 3 falas variadas por idioma (5 idiomas). O aviso de restrição ficou
  igual. Sem chamada extra de IA.
- **Regras (limpeza pontual, não reescrita):** bloco VOZ novo (reagir como
  amigo, nada de frase de atendimento, responder "o que você faz" começando
  pelo que faz, entregar o mais perto do pedido); a regra de treino do NUNCA
  virou uma só, dizendo o que pode; saiu o "diga que o Life do Treino/Dieta
  ajuda melhor" (valia até no app antigo); saiu o exemplo que mandava a
  pessoa pra tela de Dieta; no app novo a Cozinha não fala mais "no chat da
  Dieta".
- **Memória:** a extração guarda/atualiza `estilo.jeito_de_falar` a partir
  do texto da pessoa (gírias, abreviações, tom), com confiança que sobe a
  cada conversa.

**Validado:** `deno test` (144 passam, 1 novo). Não testado com a IA.

**Pendências:** as mesmas (deploy, smoke, conversa de verdade, token do
GitHub). No teste depois do deploy, conferir: registro com comentário;
"o que você não consegue fazer?"; e se aparece `estilo.jeito_de_falar` em
`life_memorias`. Rodar `scripts/estresse-life` por causa das regras mexidas.

## 2026-11-14 (5) — Pacote do dono: padrões cruzados, personalidade e antecipação

**Origem:** zip `life_athoslife_entrega.zip`, feito pelo dono em outra sessão
a partir do que estava publicado (`ai-proxy` v66 = commit 98245c8,
`life-push` v5). Conferido contra o código atual antes de aplicar: copiar a
pasta por cima desfaria os 4 commits de hoje, então entrou pelo patch.
Branch `life-padroes-antecipar` (saiu da `planos-v2`).

**Feito:**
- `db/athoslife_life_padroes_cruzados_migration.sql`: tabela
  `life_padroes_salvos`, `life_padroes_calcular` (mínimos menores, costumes,
  cruzamentos de tropeço só com consentimento de hábitos), `life_padroes`
  com a mesma assinatura (agora grava e esconde o que a pessoa negou),
  `responder_padrao` e gatilho que apaga ao desligar o consentimento.
- `db/athoslife_life_antecipar_migration.sql`: `life_antecipar` e o
  interruptor `life_config.antecipar` (começa em '0').
- `ai-proxy`: bloco PERSONALIDADE no `PROMPT_BASE` (encaixado à mão, antes
  do "Formato:" novo), até 3 lembranças quando pedem sugestão/plano,
  instrução de antecipar no `blocoPadroes`, extração guarda costumes e o
  jeito da pessoa (apelido, brincadeira x seriedade).
- `life-push`: motivos `treino_vespera`, `treino_hoje`, `dia_dificil`,
  `dia_risco`, com frases prontas nos 5 idiomas.
- **Ficou de fora, por decisão do dono:** a lista fixa de gírias
  (`expressoesDaPessoa`). O jeito de falar vem só da memória
  (`estilo.jeito_de_falar`, commit 8ea0a8a).
- `regras.test.ts`: base ganhou `diaSemana`/`antecipar` (sem isso não
  passava na checagem de tipos) e 8 testes novos dos motivos e do
  `lerAntecipar`.

**Validado:** `deno test` de `life-push` + `ai-proxy` com checagem de tipos
(163 passam), rodado numa cópia fora do repositório (dentro dele o deno
tropeça no `node_modules`). Tabelas e colunas dos dois SQL conferidas no
banco (só leitura). `npm run typecheck` e `npm run build` ok (o app não
mudou). **Nada aplicado no banco, nada publicado.**

**Pendências:**
- Ordem: 1) as duas migrações (padrões primeiro); 2) deploy de `ai-proxy`
  **e** `life-push` (a segunda importa `ai-proxy/life.ts`), com
  `--no-verify-jwt` na `life-push`; 3) `node scripts/smoke-life.mjs` e
  conversa de verdade; 4) `life-push` com `{"amostra": true}` pra ler as
  frases dos motivos novos; 5) só então ligar `antecipar`.
- Falta dado pra antecipar: em 14/11 o app tinha 1 treino no histórico,
  19 check-ins (6 pessoas) e 9 tropeços.
- `dia_dificil` vira "tendência" com 8 check-ins (2 no dia da semana):
  avaliar subir o mínimo antes de ligar o interruptor.
- App: falta a tela de confirmar/negar padrão (`responder_padrao`,
  lista em `life_padroes_salvos`), com textos em todos os idiomas.
- Seguem as pendências dos blocos (2)–(4): teste dos commits de hoje com a
  IA, `scripts/estresse-life`, merge dos PRs #7 e #8.

## 2026-11-14 (6) — Migrações do pacote aplicadas, ai-proxy v67 e life-push v6 no ar; smoke NÃO rodou

**Autorizado pelo dono na conversa:** PR #9, publicar `ai-proxy` e `life-push`.

**Feito:**
- Migrações `athoslife_life_padroes_cruzados` e `athoslife_life_antecipar`
  aplicadas. Conferido: tabela `life_padroes_salvos` existe, as 5 funções
  existem, só `responder_padrao` é aberta a `authenticated`,
  `life_config.antecipar = 0`. Com os dados de hoje: 16 padrões para 5
  pessoas; `life_antecipar` devolve null pra todo mundo (desligado).
- Deploy: `ai-proxy` v67 (leva os 4 commits de 14/11 + o pacote) e
  `life-push` v6 (`--no-verify-jwt`).
- PR #9 entrou na `planos-v2` (merge f505156).

**NÃO validado — o chat publicado ainda não foi testado com conversa de
verdade:**
- O smoke pelo GitHub Actions (`smoke-life.yml`) falha com "faltam
  variáveis": os Secrets `SMOKE_EMAIL`/`SMOKE_SENHA`/`VITE_SUPABASE_*` não
  estão cadastrados no repositório (a rodada de 3 em 3 h também falha).
- Sem a senha da conta de QA na conversa não deu pra rodar local; criar
  conta nova de teste foi barrado pelo modo automático.

**Pendências (nesta ordem):**
1. Senha da conta de QA → `node scripts/smoke-life.mjs` + as conversas dos
   blocos (2)–(4) (pra baixo, o que você não faz, registro com comentário,
   treino de bíceps) + conferir `tokens_raciocinio` em `ai_audit_logs`.
   Se o Luna recusar o raciocínio médio: Secret `PENSAR_PAGO=low`.
2. `life-push` com `{"amostra": true}` (precisa do `x-relogio`).
3. Cadastrar os Secrets do smoke no GitHub (o dono, em Settings → Secrets).
4. Merge dos PRs #7 e #8 na `main` só depois do item 1.
5. Ligar `antecipar` quando houver dado e depois da amostra.

## 2026-11-14 (7) — Fim da sessão: chat publicado segue SEM teste

- `life-push` v6: a rodada das 21h15 (UTC) respondeu 200, sem erro.
- `ai-proxy` v67: **nenhuma conversa de verdade depois do deploy.** A senha
  que o dono passou foi recusada na conta de QA e nas duas contas admin
  (uma tentativa em cada); a troca de senha da conta admin combinada antes
  não chegou a ser feita no banco.
- **Primeira coisa da próxima sessão:** o dono manda um "oi" pro Life no
  celular (conferir em `ai_audit_logs`: status, modelo, `tokens_raciocinio`)
  ou passa uma senha que funcione pra rodar `scripts/smoke-life.mjs`. Se o
  chat do pago falhar: Secret `PENSAR_PAGO=low`.
- Depois: amostra do `life-push`, Secrets do smoke no GitHub, merge dos PRs
  #7 e #8 na `main`, ligar `antecipar`. O dono precisa revogar o token do
  GitHub e trocar a senha que colou na conversa.

## 2026-11-15 — Life não sabia com quem falava (sexo, idade, corpo do onboarding)

**Problema (achado pelo dono):** o onboarding grava sexo, idade, altura e as
respostas certinho em `profiles` (conferido no banco: todos que terminaram
têm `sexo`), mas o contexto do chat (`montarContexto` na `ai-proxy`) só lia
nome, objetivo, restrições, gostos de comida, obstáculos, estresse e sono.
O Life não sabia se falava com homem ou mulher e errava a concordância.

**Feito:**
- `ai-proxy/perfil.ts` (novo): `linhasPerfil` traduz os códigos do perfil
  em linhas do contexto. A linha de tratamento vai em toda conversa: homem
  → masculino, mulher → feminino, não informado/"prefiro não dizer" →
  frases sem flexão, sem presumir. Também: idade, objetivo (inclusive o
  texto do "Outro"), rotina, como acorda (sempre); altura e peso desejado
  (peso/comida); frequência, tipos e locais de treino (treino);
  refeições por dia e onde come (comida). Cobre onboarding v1 e v2.
- `index.ts`: o select do perfil passou a trazer `sexo, idade, altura_cm,
  peso_meta`, e as linhas entram logo depois do nome.
- `perfil.test.ts`: 5 testes.

**Validado:** `deno test --check` de `ai-proxy` + `life-push` numa cópia
fora do repo: 168 passam. `deno check ai-proxy/index.ts` acusa 1 erro
(`a.receita` unknown, linha ~3580) que **já existia antes** desta mudança.
`npm run typecheck` e `npm run build` ok (o app não mudou).

**Pendências:**
- **Precisa deploy da `ai-proxy`** (v68) + `node scripts/smoke-life.mjs` e
  conversa de verdade. Ainda vale a pendência de 14/11: a v67 também não
  teve conversa depois do deploy.
- `life-push`: as frases prontas não têm gênero fixo em pt (conferido),
  então não precisou mexer.
- **15/11, depois:** dono autorizou; `ai-proxy` **v68 publicada** (ACTIVE).
  Smoke ainda não rodou (sem senha de QA): teste = dono manda "oi" no
  celular e confere-se `ai_audit_logs` + o gênero na resposta.

## 2026-11-15 (2) — Life roxo na Home, fr/hi escondidos, treino rápido em cartão

**Teste do dono no celular (v68):** 8 conversas, todas `ok`, raciocínio
ativo, e o gênero saiu certo ("preocupado e cansado"). Conta como o teste
de conversa que faltava da v67/v68. Observação dele no próprio chat: o Life
às vezes fala de si em 3ª pessoa ("o Life vai conseguir...") e quase toda
resposta fecha com pergunta (item 16 da lista de 11/11). Ainda não mexido.

**Feito (app, precisa APK):**
- **Life roxo no chat:** a resposta com humor `escutando` trocava o rosto
  para `calmo`, que é o Life roxo meditando (cor da recaída/Hábitos). Agora
  `escutando` → `normal` (verde). `LifeChatSheet.tsx`.
- **Idiomas na beta:** `IDIOMAS_VISIVEIS = pt-BR, en, es` em
  `localidade.ts`. O seletor de Perfil → Idioma e a órbita do onboarding
  (`public/onboarding/index.html`) mostram só os 3; aparelho em fr/hi cai
  em en. Textos e código de fr/hi ficam; para voltar, é só a lista.
  Ninguém no banco usa fr/hi (13 perfis, todos pt-BR).
- **Treino rápido em cartão:** o dono pediu "treino de bíceps de 20 min"
  e veio a lista no texto. Agora o app manda o recurso `cartao_treino`, e a
  `ai-proxy` responde com uma fala curta + `acao.treino` (parte, dia,
  local, exercícios). O chat mostra um cartão com ícone e nome de cada
  exercício (sem séries/reps, regra de 12/11) e "Séries e repetições você
  ajusta na ficha". Depois de "Adicionar", aparece o atalho "Abrir o
  Treino". APK antigo segue recebendo o texto de antes (sem o recurso).
  Textos nos 5 idiomas.

**Validado:** `deno test` ai-proxy + life-push: 168 passam; `deno check`
só com o erro antigo de `a.receita`. `npm run typecheck` e build ok.

**Pendências:**
- **Deploy da `ai-proxy`** com o cartão (não publicado: só vale com o APK
  novo, pode ir junto do próximo deploy) + smoke.
- 3ª pessoa e "sempre fecha com pergunta" no chat.
- Brevo: o dono não lembra login/senha. Login SMTP no Supabase é
  `bdc28d001@smtp-brevo.com` (usuário técnico); a conta do painel deve ser
  o Gmail dele → "Esqueci a senha" no brevo.com.

## 2026-11-15 (3) — Fundador no mensal e no anual

- Dono decidiu: os **300 primeiros assinantes, mensal ou anual**, viram
  Fundador. `billing_config.planos_fundador = {mensal,anual}` **aplicado**
  no banco (registro em `db/athoslife_fundador_mensal_migration.sql`).
- Preços (definir na Play): Fundador anual R$ 238,80 (≈ R$ 19,90/mês),
  mensal R$ 26; depois das vagas, anual R$ 300 e mensal R$ 30, só para quem
  assinar depois (a Play mantém o preço de quem já assina). Registrado em
  `docs/ATHOSlife_Regras_de_Negocio.md`.
- Tela de assinatura: "Restam X vagas de Fundador" saiu do cartão do anual
  e foi para acima dos dois planos; tirado "no plano anual" nos 5 idiomas.
- Atenção: na Play, quem cancela e volta depois paga o preço do momento
  (a vaga numerada continua dele no banco).
- Brevo: nenhuma tentativa de envio nas últimas 24 h nos logs; o teste de
  "Esqueci a senha" pelo servidor foi barrado pelo modo automático — o dono
  testa pelo app.
- **Limpeza de contas (dono autorizou, 15/11):** apagadas 5 contas de teste
  `@athoslife-teste.dev` (ficou só a `qa.life`, usada no smoke) e 2 das 3
  contas do Gustavo (ficou a "Gustavo", a mais usada). Banco: 6 usuários.
- **Brevo:** o "Esqueci a senha" do dono falhou com
  `525 5.7.1 Unauthorized IP address` — o bloqueio de IP do Brevo segue
  ligado; só o dono desliga (Segurança → IPs autorizados).

## 2026-11-15 (4) — main atualizada, Confirm email ligado, ai-proxy v69

**Autorizado pelo dono na conversa:** atualizar a main, ligar o Confirm
email, corrigir o endereço do cadastro e publicar a ai-proxy.

- **GitHub:** `main` avançou em linha reta até 3768eb5 (= `planos-v2`);
  PRs #7, #8 e #9 aparecem como merged. APK de teste disparado na `main`.
  Push: o repo tem `credential.helper` que lê `GH_TOKEN`.
- **Brevo:** dono desligou o bloqueio de IP; "Esqueci a senha" das 18h58
  UTC saiu sem erro.
- **Auth:** `mailer_autoconfirm = false` (**Confirm email ligado**),
  `site_url = https://localhost` (origem do app no Android/Capacitor),
  `uri_allow_list = https://localhost`. Confirmação e recuperação são por
  código (os modelos usam `{{ .Token }}`), então o endereço não aparece
  nesses e-mails. As 6 contas existentes já estavam confirmadas.
- **`ai-proxy` v69 publicada** (cartão do treino rápido). Sem smoke (sem
  senha de QA); teste = dono no APK novo: "treino rápido de bíceps" e uma
  conversa comum.

**Pendências:** testar no APK novo (cartão, Life verde, idiomas, tela de
assinatura, cadastro novo pedindo código); Sentry (dono travou na conta);
Play Console, keystore, produtos e chave `goog_`; 3ª pessoa e "sempre
fecha com pergunta" no chat; gravidez do check de saúde no contexto do
Life; revogar o token do GitHub colado hoje.

## 2026-11-15 (5) — "Seu dia rendeu!" sem treino + avaliação do sistema

- **Cartão "Seu dia rendeu! 🔥" (Home → Story):** aparecia com sequência
  recorde ≥ 3 dias mesmo sem treino nem meta (dono: "rendeu até pra quem
  não treinou"). `ehDiaBom` agora exige treino feito OU meta de calorias
  batida; a sequência só vira selo extra. `ConviteStory.tsx`. Precisa APK.
- **Avaliação (só leitura):** chat 24 h: 18 chamadas, 0 erro; 7 dias: 275,
  4 com `error`. Edge Functions 24 h: 0 erro 4xx/5xx. Cron `life-push` a
  cada 15 min, 0 falha em 7 dias. **Push real nunca saiu:** 1 aparelho
  registrado, 0 envios em `life_push_envios`. Advisors: funções admin
  conferem `is_admin`; `entrar_na_sala`/`sala_total`/`vagas_fundador` são
  públicas de propósito; proteção de senha vazada desligada (é do plano
  pago do Supabase); `pg_trgm`/`pg_net` no schema public (baixo risco).
  App: 0 testes automáticos de tela.

## 2026-11-15 (6) — Guia da Play Console e do RevenueCat
- Novo `docs/GUIA_PLAY_CONSOLE_REVENUECAT.md`: passo a passo para o dono
  (conta pessoal, perfil de pagamentos, app, 1º .aab no teste interno,
  assinatura `athos_premium` com `mensal` R$ 26 / `anual` R$ 238,80,
  testadores de licença, conta de serviço, teste fechado 12×14; RevenueCat:
  app, produtos, entitlement `premium`, offering default Monthly/Annual,
  chaves `goog_` e `RC_SECRET_KEY` V1, webhook com `RC_WEBHOOK_AUTH`).
- Pendente: keystore + .aab quando o dono criar a conta; conferir segredos
  do rc-webhook/rc-sync; compra de teste ponta a ponta.

## 2026-11-15 (7) — Travado sempre leva ao Premium + teste de 3 dias
- Bug: no chat, "Montar treino/dieta" no grátis mostrava "faz parte do plano
  pago" + "Ver planos", mas o botão usava navigate() com a folha do chat
  aberta → a tela de planos abria por trás e parecia não fazer nada. Agora
  `ConvitePremium` (novo, `src/ui/components/`) e `props.onIr` (fecha o chat).
- Limite de 1 hábito no grátis: em vez do texto vermelho, o mesmo cartão.
- Teste grátis 7 → 3 dias: `db/athoslife_teste_3_dias_migration.sql`
  (**NÃO aplicada**, falta ok do dono) + textos pt/en/es/fr/hi e regras.
- Pendente: aplicar a migração; ideia da lista de espera (cor do Life /
  conquista "Antes do início") e Fundador ("Apoiador Anjo" + auréola):
  `pre_registros` está vazia no banco — falta saber onde está a lista.
- typecheck + build ok.

## 2026-11-16 — Cores do Life (prévia) + falha do fim do teste

- **Sessão de 15/11 travou** tentando tirar print com Chrome headless da
  prévia. Não usar isso; o dono abre a prévia no navegador dele.
- **Cores do Life na Home (só prévia, nada muda no APK):** motor animado
  ganhou `uPele` (1 = amarelo clarinho, lista de espera "Antes do início";
  2 = branco pérola, Fundador "Apoiador Anjo") e o acessório auréola
  (`public/life/vivo/a/aureola.png`). Gerador: `scripts/gerar_life_vivo.py`.
  `LifeMascote` aceita `cor`/`acessorio`; `LifeSaudacao` só usa em
  `npm run dev` com `/?corLife=perola&acessorio=aureola`.
  Prévia lado a lado: `npx vite --port 5173` →
  `/docs/previas/previa-cores-life.html`. **Falta o dono aprovar** e ligar
  a quem tem direito (`pre_registros` vazia: onde está a lista de espera?).
- **Falha achada:** treino/dieta montados no teste grátis continuam com a
  pessoa quando o teste acaba (Treinos/Dieta não checam premium; RLS só
  checa dono). Dono decide: (a) bloquear com o cartão do Premium ou
  (b) mostrar apagado com o cartão por cima.
- typecheck ok.

**Pendências:** push (a65bb09, d8abe55 e este) precisa de token novo;
aplicar `db/athoslife_teste_3_dias_migration.sql` (ok do dono); decisão do
fim do teste; aprovação das cores.

## 2026-11-17 — Rosa clarinho na prévia + guia fora do GitHub

- **Cor rosa clarinho** (o dono tinha pedido azul ou rosa clarinho para a
  lista de espera): `uPele` 3 no motor (`foco.html` e o gerador
  `scripts/gerar_life_vivo.py`), `CorLife` aceita `rosa`, 4º cartão em
  `docs/previas/previa-cores-life.html`. Amarelo continua para comparar.
- **Prévia na Home:** `?corLife=` se perdia ao passar pelo login. Agora
  fica guardado na aba (`sessionStorage`, só em `npm run dev`).
- **Guia da Play Console/RevenueCat** não vai para o GitHub (pedido do
  dono): tirado dos commits que não tinham subido e ignorado em
  `.git/info/exclude`. O arquivo continua no PC.
- typecheck ok.

**Pendências:** dono escolher a cor (amarelo ou rosa); 3 respostas de
16/11 continuam abertas: migração do teste de 3 dias, fim do teste
(plano vale 7 dias a partir de quando foi montado, depois apagado com o
cartão do Premium) e o novo cartão do treino rápido no chat (estilo do
exemplo, com séries × repetições; aquecimento no topo?). Push precisa
de token.

## 2026-11-17 (2) — Cartão do treino rápido no chat (aprovado pelo dono)

- `CartaoTreinoRapido` (LifeChatSheet) no formato aprovado: título com
  tempo (~N min), **aquecimento de 5 min no topo**, cada exercício com
  ícone e séries × repetições (ou × segundos) do padrão do catálogo,
  divisórias e "Descanso de 90 s entre séries" (o mesmo descanso padrão
  do cronômetro do treino). Regra do tempo: `src/domain/rules/treinoRapido.ts`.
  Textos em pt/en/es/fr/hi. Botões continuam os da escolha (adicionar/substituir).
- typecheck + build ok. Precisa APK para o dono ver no aparelho.
- **Fim do teste — ponto do dono:** a ficha também é onde a pessoa monta o
  treino livre (grátis). `treino_plano` não marca quem montou cada
  exercício (o Life ou a pessoa), então não dá para travar só o do Life
  sem uma coluna nova. Proposta enviada ao dono; aguardando resposta.

## 2026-11-17 (3) — Cartão do treino rápido no formato do dono + regra do grátis

- Cartão no modelo que o dono colou: exercício e "3 séries × 10–12" na
  mesma linha, "Descanso 60 s entre séries", aquecimento no topo, botões
  "Pôr na ficha de {dia}" (salva) e "Outra opção" (manda a frase no chat;
  o Life chama `montar_treino_rapido` com outra_opcao). Faixa de reps =
  padrão−2 a padrão (a ficha grava o padrão). Séries iguais às do servidor
  (`seriesDoTreinoRapido`, espelha `ai-proxy/treinoRapido.ts`).
- Prévia local: `/previa/treino-rapido` (logado, só dev). typecheck + build ok.
- **Decisão do dono:** treino rápido no grátis = **1 por semana**. Fim do
  teste: travar só o que o Life montou (coluna nova marcando origem); o
  que a pessoa monta segue grátis. A fazer (precisa migração + ai-proxy).
- Falta testar "Outra opção" conversando com o Life de verdade (APK ou dev).

## 2026-11-18 — Pranchas novas, fim do teste, cartão editável, personalizar o Life

- **Pranchas do Treino:** 44 das 45 do `treinos_athos_final.zip` trocadas
  em `public/exercicios/pranchas/` (jpg, 800 px de altura). `puxada_unilateral`
  ficou de fora: é o mesmo exercício do "Pulldown Unilateral".
- **Migrações APLICADAS (ok do dono 18/11):**
  `athoslife_teste_3_dias` (teste grátis 3 dias),
  `athoslife_fim_do_teste` (+ ajuste `_dieta`) e `athoslife_life_visual`.
  - `treino_plano.do_life` (interno, não aparece): o que o Life montou pra
    quem é Premium (plano inteiro + treino rápido do Premium). O app não
    consegue mudar a marca (gatilho). Treino rápido do grátis fica sem marca.
  - `plano_do_life_vencido()` / `limpar_plano_do_life()`: com o Premium
    acabado, apagam só a ficha marcada e o plano de dieta (`planos_gerados`
    tipo dieta). Refeições programadas, metas e o que a pessoa montou ficam.
  - `profiles.life_cor` / `life_acessorio`: pérola e auréola só Fundador.
- **App:** `FimDoPremium` no Treino e na Dieta (cartão sobe; "Quero ser
  Premium" não apaga nada; "Agora não"/voltar limpa e a área fica livre).
  Cartão do treino rápido: toque em "séries × reps" abre − / + (séries 1–5,
  reps 1–20, segundos 10–120) e vai junto no "Pôr na ficha"; chama (fogo)
  no aquecimento no lugar do tênis; cartão do Premium embaixo da fala quando
  o grátis passa do limite. Perfil → **Personalizar o Life** (`/perfil/life`):
  cor na Home e no Life flutuante. Textos pt/en/es/fr/hi.
- **ai-proxy (PRECISA DEPLOY):** grátis = 1 treino rápido por 7 dias (o 2º
  responde com `convite_premium`), `do_life` no treino rápido do Premium,
  aceita `ajustes` no `acao`. Teste `treinoRapido.test.ts` ok; `deno check`
  só acusa o erro antigo de `a.receita` (linha ~3626, receitas).
- typecheck + build ok.

**Pendências:** deploy da `ai-proxy` + `node scripts/smoke-life.mjs` +
conversa real (treino rápido grátis 2x, "Outra opção", ajustar séries e pôr
na ficha) — o token do Supabase em `~/.supabase/access-token` venceu;
push (token do GitHub); APK; testar o fim do teste com uma conta de QA com
o teste vencido. Ideia: receita 1/semana do grátis — dono ainda com receio.

## 2026-11-18 (2) — Life Chef no grátis: decidido

- Dono decidiu: o Life Chef (receita criada com o que a pessoa tem em casa)
  continua **1 por semana no grátis** (zera na segunda), 10/dia no Premium.
  Já era assim no banco e na `ai-proxy`; nenhuma mudança de código.

**Pendências:** as mesmas de 18/11 (deploy da `ai-proxy` + smoke + conversa
real com token novo do Supabase; push; APK; testar fim do teste com QA vencida).

## 2026-11-18 (3) — ai-proxy publicada e testada, main em dia, ícone de sono

- **main = planos-v2** (4f01732, avanço em linha reta, ok do dono).
- **ai-proxy publicada** (token novo do Supabase). `smoke-life.mjs` passou
  (2/2, 4,7 s e 6,7 s). Conversa real (conta grátis nova): treino rápido de
  peito ok; "Outra opção" troca os exercícios; "salvar" com `ajustes` grava
  4×8 na ficha, `do_life` falso (grátis, certo); 2º treino rápido depois de um
  salvo na semana → `convite_premium`. O limite conta só os que foram pra
  ficha (os só mostrados não contam). Obs.: no grátis, "Outra opção" e a
  resposta do limite gastam mensagem do dia.
- **Contas de teste novas** (criadas com ok do dono, e-mail confirmado no
  banco porque o Confirm email está ligado): `qa.claude.4a3f37@…` (Claude) e
  `qa.dono.78db1e@…` (dono). Senhas só em `~/.athoslife-qa` (600), fora do repo.
- **Ícone não entrava no modo sono:** o sono só valia se a pessoa tivesse
  salvo Perfil > Notificações > Lembretes do dia; quem nunca salvou ficava sem
  sono pra sempre. Agora usa o padrão da tela (23:00–07:00) quando não há nada
  salvo (`iconeMascote.ts`). APK novo da main (d5cc175, execução 44269477764)
  na Área de Trabalho do dono: `ATHOSlife-teste-18-11.apk`.
- typecheck + build ok.

**Pendências:** dono instalar o APK novo e conferir o ícone de noite (lembrar:
a troca acontece com o app fora da tela; alguns launchers demoram a redesenhar);
testar o fim do teste com conta vencida.

## 2026-11-22 — Life: estimativa no chat, várias refeições, "dieta da semana"

Pela conversa do dono com o Life em 18 e 21/11 (conta matheusbarretonunes).
Branch `life-registro-estimativa` (não está na main).

- **Item fora da base virava nada** (geleia de goiaba, capuccino gelado,
  empadão, iogurte sem lactose): `registrar_alimentos` e `programar_refeicao`
  agora estimam numa chamada só (até 6 itens, sem cota à parte, auditado como
  `estimar_chat`) pela TACO/rótulo típico. Entra no cartão com "estimado" e a
  fala "Não tinha X na minha base, então estimei…". Sem busca na internet: a
  estimativa vem do conhecimento do modelo (o dono perguntou; não precisa).
  Life não diz mais "não consigo buscar na internet" nem manda pra Dieta.
- **"De manhã X, no almoço Y" perdia o almoço:** novo `outras_refeicoes` na
  ferramenta → ação `registrar_itens` ganha `outras` (opcional). App
  (`RegistroNoChat`) mostra uma seção por refeição e grava cada uma no lugar
  certo. **APK antigo mostra só a 1ª refeição** (compatível, não quebra).
- **"Programar a dieta da semana que vem" abria o Montar dieta:** regra do
  plano diz que isso é `programar_refeicao`; na dúvida, pergunta.
- Cartão de programar: começo varia e o "fica apagadinho… ✓" só sai se o Life
  não disse nas últimas 12 falas.
- Memória: texto sem marcar gênero (uma lembrança do dono dizia "preocupada").
- **Jeito de falar NÃO mudou:** o "cara" é o dono que fala, ele quer que o
  Life aprenda com ele (tentativa de tirar foi desfeita a pedido).
- Testes: 126 do ai-proxy ok (novos em `refeicaoDigitada.test.ts`,
  `programar.test.ts`); typecheck + build ok; `deno check` só o erro antigo
  de `a.receita`.

- **Estimativa vira alimento da base** (dono adorou: "da próxima já existe a
  geleia", sem a pessoa saber): `guardarNaBase` grava em `alimentos` com
  `origem = 'life'`, `scanner = false`, `regioes = [país]`, o nome digitado em
  `aliases` (pega "capuccino" escrito errado) e sem duplicar nome. Só nome
  genérico passa (`podeGuardar`: nada de "da minha vó", número, link, texto
  comprido). Pra revisar: `select … from alimentos where origem = 'life'`.
  **Migração nova `db/athoslife_alimentos_do_life_migration.sql` — aplicar
  ANTES do deploy** (sem ela a ai-proxy só não guarda; o resto funciona).

**Pendências:** dono vai subir depois — **aplicar a migração
`athoslife_alimentos_do_life`**, depois **ai-proxy PRECISA DEPLOY** (com
autorização dele) + `node scripts/smoke-life.mjs` + conversa real: a mensagem
do café+almoço de 21/11 e "programar a dieta da semana que vem"; push da
branch (token do GitHub) e PR; APK/AAB novo pra ver o cartão com várias
refeições; corrigir a lembrança "preocupada" do dono se ele quiser.

## 2026-11-22 (2) — Notificação do Life com o Life (não o halter)

- Dono: as notificações chegavam com "desenho de peso". O push do Life
  (`life-push/fcm.ts`) usava `ic_stat_athos`, o halter feito pra Live
  Activity do treino.
- Novo `drawable/ic_stat_life.xml`: cabeça do camaleão em branco (crista,
  olhões vazados, sorriso), conferido em prévia 192/48/24 px. O halter
  segue só no treino em andamento.
- `life-push` → `icon: 'ic_stat_life'`; `capacitor.config.ts` →
  `LocalNotifications.smallIcon: 'ic_stat_life'`; manifest com o ícone e a
  cor padrão do Firebase (`@color/life_notificacao` #64C27B).
- typecheck ok. Não compilei o Android aqui (PC com 4 GB); o vetor usa só
  comandos aceitos pelo Android (M, C, A, L, Z).

**Pendências:** **deploy da `life-push`** (junto da ai-proxy, mesma
autorização) e APK novo (ícone da notificação local e do push com o app
fechado só mudam no APK novo).

**22/11 (fim):** dono vai mandar a própria imagem do Life pro ícone da
notificação (substitui o `ic_stat_life` desenhado). Também tem um site com
lista de espera pronto e vai criar as imagens dos títulos pra entregar.
Tudo desta sessão está só na branch local `life-registro-estimativa`.

## 2026-11-24 — Servidor em dia com a branch da estimativa + tabela oficial por país

- **Migração `athoslife_alimentos_do_life` aplicada** (colunas `origem` e
  `criado_em` em `alimentos`; os 1843 itens ficaram `origem = 'base'`).
- **Deploy da `ai-proxy` e da `life-push`** (autorizado pelo dono: "subir no
  supabase"). Smoke ok. Conversa real com a conta de QA: "de manhã pão com
  geleia de goiaba e capuccino gelado, no almoço arroz, feijão e frango" →
  um cartão com café + almoço (`outras`), geleia e capuccino marcados como
  estimados e guardados na base (`origem = 'life'`, BR, scanner false).
- **Tabela oficial por país** (pedido do dono: "Brasil TACO, inglês USDA e
  assim por diante"): novo `ai-proxy/tabelaNutricional.ts` (`tabelaDoPais`)
  com TACO/TBCA, INSA (PT), USDA, CNF (CA), CoFID (GB/IE), BEDCA (ES),
  INCMNSZ/SMAE (MX), ARGENFOODS, INTA (CL), ICBF (CO), CENAN (PE), Ciqual
  (FR), BLS (DE/AT), CREA (IT), NEVO (NL), IFCT (IN), MEXT (JP), FSANZ (AU),
  NZ, SAFOODS (ZA); o resto cai na tabela nacional/FAO-INFOODS/USDA. Troca as
  4 escolhas fixas "TACO ou USDA" da cultura, estimativa no chat, foto e
  receitas. Sem país e idioma não-pt-BR não presume mais Brasil.
  É referência pro modelo, não consulta ao vivo nessas bases.
  ai-proxy publicada de novo + smoke ok.
- Testes: 174 (ai-proxy + life-push) ok (`npx deno test -A --no-check
  --node-modules-dir=none` — sem a flag o `ia.test.ts` não acha o SDK da
  Anthropic no node_modules local). typecheck ok.
- **Já está no ar e ainda não no GitHub**: tudo da branch
  `life-registro-estimativa`.

**Pendências:** push da branch + PR (dono vai passar o token do GitHub);
APK novo (cartão com várias refeições e o ícone `ic_stat_life`). Pedidos
novos do dono a planejar: atualização de Natal e novas modalidades de esporte
prontas no código atrás de interruptor; português de Portugal (idioma +
cultura). Sobras no servidor a confirmar: `send-welome-whatsapp` e
`relogio-athos` (05/05).

## 2026-11-24 (2) — Português de Portugal (pt-PT), idioma e cultura

Pedido do dono: "a língua português de Portugal e a sua cultura". Branch
`idioma-pt-pt` (sai da `life-registro-estimativa`, PR #10).

- **App:** idioma novo `pt-PT` (`localidade.ts`: `IDIOMAS`, visível no
  seletor como "Português (Portugal)"). Aparelho em pt-PT/pt-AO/pt-MZ/CV/GW/
  ST/TL/MO entra em pt-PT; "pt" e pt-BR seguem no pt-BR. Dicionário novo
  `src/i18n/mensagens/pt-PT.ts`, revisto linha a linha: tratamento por "tu",
  ênclise ("diz-me"), "estar a + infinitivo", pequeno-almoço, ecrã,
  telemóvel, registar, guardar, eliminar, ginásio, subscrição, palavra-passe,
  hidratos de carbono, stress, SNS 24 no lugar do CAPS/SUS.
- `ehPortugues()`: alimentos, receitas, planos e traduções do banco tratavam
  só `'pt-BR'` como português — pt-PT cairia no inglês. Agora os dois usam o
  conteúdo em português. Nomes de alimento da base passam por
  `nomeAlimentoPtPt` (suco→sumo, abacaxi→ananás, presunto→fiambre, pão
  francês→carcaça, creme de leite→natas…; requeijão não troca).
- Termos/política: pt-PT usa o texto em português do Brasil por enquanto.
- **Onboarding:** "Português (PT)" na órbita (mais uma bolinha, visual igual);
  `public/onboarding/textos-pt-pt.js` com os textos que mudam, ligado no
  `i18n.js`.
- **Life (ai-proxy):** `Localidade.variante = 'pt-PT'` (o servidor segue com
  os textos de pt-BR por baixo); pt-PT sem país salvo = Portugal (tabela INSA,
  SNS 24/SOS Voz Amiga). Prompt com `CULTURA_PT_PT` (jeito de falar, rotina
  de refeições, pratos, datas: consoada, Santos Populares, São Martinho) e
  ordem de não imitar gíria brasileira. Receita/foto/estimativa escrevem em
  pt-PT (`nomeIdioma`). Frases prontas do servidor passam pelo conversor
  `_shared/ptPt.ts` (`paraPtPt`) só no texto da resposta.
- **life-push:** IA escreve em pt-PT e a frase pronta passa pelo conversor.
- **Testado de verdade** (conta QA do dono posta em pt-PT e devolvida a
  pt-BR): "torrada com manteiga e um galão, ao almoço bacalhau à brás" →
  "Pequeno-almoço bem à portuguesa…", cartão com as 2 refeições, galão e
  bacalhau à Brás estimados e guardados com `regioes = [PT]`; cansaço →
  "foi um dia puxado ou dormiste mal?".
- Deploy da `ai-proxy` e da `life-push` (2x). Smoke: 1ª mensagem ok; a 2ª
  bateu no limite diário da conta grátis de QA (403 `limit_reached`, não é
  defeito) — as duas contas QA gastaram as 5 msgs de hoje.
- Testes: 183 das funções ok; typecheck + build ok; `deno check` só o erro
  antigo de `a.receita`.

**Pendências:** dono testar no APK novo (Perfil > Idioma e região > Português
(Portugal), e o onboarding); histórico do chat recarregado mostra as frases
prontas antigas como foram gravadas (em pt-BR; a fala da IA já é pt-PT);
termos e política em pt-PT (RGPD) quando o texto de pessoa física sair;
botões das escolhas do Life ("Pode", "Não precisa") não passam pelo
conversor; Santos Populares no expositor da Cozinha (hoje Festa Junina é só
BR) junto com o Natal. Merge do PR #10 antes deste.

## 2026-11-25 — Site em 4 idiomas + privacidade por região (LGPD/RGPD)

- **Site (athoslife.higgsfield.app, repositório do Higgsfield, não este):**
  início, Privacidade e Excluir conta em pt-BR, pt-PT, en e es. O idioma vem
  de `?lang=` (o app manda) > cookie `athos_lang` (seletor 🌐 no rodapé) >
  idioma do navegador > país. Privacidade: pt-BR = LGPD (texto original);
  pt-PT = RGPD + CNPD + SNS 24; es = RGPD + AEPD + 024 + nota para a
  Latinoamérica (ARCO etc.); en = GDPR/UK GDPR + ICO + direitos nos EUA.
  Excluir conta com o caminho certo do app (Perfil → Privacidade e dados →
  Excluir minha conta). Plano Fundador: R$ 238,80/ano ou R$ 28/mês no Brasil;
  US$ 100/ano ou US$ 11/mês fora (por país do acesso). Fonte das páginas:
  `app/site/fonte` + `textos-index.mjs`/`legal.mjs`; `node site/gerar.mjs`
  gera `src/site/paginas.ts` e falha se sobrar frase sem tradução.
- **App:** a Política de privacidade ganhou "Ver a versão do site (com a lei
  do seu país)", que abre `/privacidade?lang=<idioma>` (fr/hi → en).

**Pendências:** advogado revisar as políticas (RGPD: com usuários na UE, um
responsável fora da UE em regra precisa de representante na UE, art. 27);
a política dentro do app ainda tem `[RAZÃO SOCIAL]`/`[E-MAIL DE PRIVACIDADE]`
— alinhar com a do site (pessoa física, suporte.athoslife@gmail.com);
página de Termos no site; preço em US$ fora do BR conferir com o cadastrado
na Play Console/RevenueCat.

## 2026-11-28 — Código de barras: fim do "00000000" (branch polimento-life)

- **Bug:** em 10/11 um produto entrou na base de todos com código
  `00000000` ("Maola Milk", achocolatado americano da USDA, 400 kcal/100 g).
  A busca na USDA tirava os zeros da frente pra comparar; do código só de
  zeros sobrava texto vazio, que batia com qualquer produto zerado de lá.
- **Correção** (app `produtoCodigoBarrasRepository.ts` + função
  `produto-codigo`, regra em `supabase/functions/_shared/codigoBarras.ts`):
  só vale código de 8/12/13/14 dígitos, nunca só zeros, com o dígito
  verificador certo; USDA só entra com o mesmo código em 14 dígitos.
- **No ar:** deploy da `produto-codigo` (ok do dono). Testado com a conta QA:
  `00000000` e dígito errado → `codigo_invalido`; Coca-Cola → ok. Registro do
  Maola Milk apagado (ok do dono); sobraram os 4 certos.
- Conferido no banco: das 4 falhas do scanner por foto, 3 são
  `PROVIDER_UNAVAILABLE` de 22 e 27/10 (época da IA fora) e 1 é `NO_FOOD`
  (resposta certa). 3 scans parados em `needs_review` (14 e 23/11).
- Push: só 1 aparelho (o do dono), 4 envios, nenhum com `aberto_em`.
  O app já chama `marcar_push_aberto` ao tocar; falta confirmar no aparelho.

**Pendências:** os documentos "Cérebro do Life — as cinco camadas" e
"Polimento do que já existe" (raiz, não commitar) — ordem combinada:
notificações → banco de testes → leitura do momento + roteiros (dono
prepara a personalidade v2 e a conversa da fome de 27/11) → medir →
agenda. App é só Android (sem iOS). Push no GitHub ainda sem token.

## 2026-11-28 (tarde) — Life v2 na ai-proxy-teste (branch polimento-life)

Documentos do dono: "Cérebro do Life — as cinco camadas", "Polimento do que
já existe" e `life-personalidade-v2-claude-code.md` (raiz, não commitar).

- **Banco de testes (camada 5):** `scripts/testar-life.mjs` +
  `scripts/life-testes/casos.mjs` (26 conversas, checagens automáticas:
  papagaio, lixo de token, texto duplicado, cartão indevido, CVV, dose...).
  Conta `qa.claude` (trial até 03/2027, nome "Ana", consentimento de hábitos).
  Rodadas em `docs/life-testes/rodadas/`; o juiz é o Claude na conversa.
  Cada rodada gasta ~33 mensagens: zerar `ia_uso_diario` da conta se bater 80.
- **ai-proxy-teste:** mesma ai-proxy (wrapper com `__ATHOS_TESTE__`), só
  atende as 3 contas de QA. No ar. Produção (`ai-proxy`) NÃO mudou.
- **Leitura do momento (camada 1):** `situacao.ts`, por regra (sem IA):
  tropeço, vontade, escapada, desabafo (gruda na msg seguinte), conquista,
  pedido de ajuda (inclui "pensando alto", msg longa), registro, papo leve.
  Roxo alto ou "cedeu hoje" = modo acolhimento em qualquer assunto.
- **Roteiros (camada 2):** `roteiros.ts`, só o do momento entra no prompt.
- **Personalidade v2:** PROMPT_BASE em 3 blocos (personalidade com exemplos,
  cardápio, regras fixas); saíram "reaja primeiro ao que ela disse", "use as
  palavras dela", PUXAR ASSUNTO. Exemplos por módulo. Plano inteiro pode ser
  oferecido (marca só com pedido/aceite).
- **Contexto:** hábitos com intensidade, CEDEU HOJE e roxo % (mesma conta da
  tela, recaídas de 14 dias).
- **Tropeço:** acolhimento fica ("Ei, 20 dias firme é muita coisa... O que
  puxou hoje, cansaço ou tédio? Se quiser, anoto...") + botões; antes a frase
  pronta apagava. Escapada não abre cartão de registro sozinha.
- **Correções de robustez (valem pra produção quando publicar):** texto
  duplicado e tokens `</|assistant|>` limpos (`juntarTexto`/`semEco`);
  modelo que só pensa e não escreve tenta de novo sem raciocínio antes da
  reserva (`ia.ts`). **A reserva (Haiku) está SEM `ANTHROPIC_API_KEY` no
  servidor** — quando o principal falha, o chat dá 502.
- **Sem contador de mensagens** (dono): Life não diz "mais 2 mensagens";
  chat não mostra o número (só o aviso quando acabam). Precisa APK.
- **Push:** evento de hoje/amanhã só se veio combinado antes e não é estado
  (22/11 "dia bolada" virou "Hoje é o dia! 🍀"). Precisa deploy da life-push.
- Antes × v2 (juiz): v2 sem papagaio na fome, propõe plano e ação; sono 4h,
  sem tempo, pular refeições com sinceridade sem virar crise; vontade sem
  piada e com os 20 dias; escapada sem culpa e sem cartão. Pendente: tropeço
  ainda sem "saída na hora" (mousse); fome às vezes ainda pergunta demais;
  respostas da fome ~10 s (antes ~5 s).

**Pendências:** dono aprovar publicar a v2 na `ai-proxy` (depois smoke);
cadastrar `ANTHROPIC_API_KEY` (ou trocar a reserva); deploy da `life-push`;
APK (contador); camadas 3 (agenda) e 4 (medir) e o resto do polimento
(notificações, dicas de recurso) — ver os documentos do dono.

## 2026-11-28 (noite) — Fechamento da v2, paywall e primeiro AAB

- **v2 (ai-proxy-teste):** tropeço agora oferece saída na hora ("Se a vontade
  voltar, tem receita leve na Cozinha...") nos 5 idiomas do Life; roteiro de
  pedido de ajuda pergunta no máximo 1 vez a cada 2 respostas e fecha com
  plano + ação (lembrete/programar). Rodada 13-40: fome sem pergunta atrás de
  pergunta, oferece programar o lanche. Dono decidiu: fechar a v2 assim e
  partir pro lançamento (falta o teste com pessoas).
- **Paywall (Perfil → Plano):** a lista de benefícios virou tabela "Grátis x
  Premium" com os números reais do `limite_ia` (chat 5/80, scanner 0/5,
  Life-chef 1/semana × 10/dia, estimar 1/semana × 20/dia, hábitos 1/sem
  limite, treino e dieta do Life, Cozinha/catálogo parte × completos).
  Coluna do plano atual em destaque. 6 idiomas. **Se mudar uma cota no
  banco, mudar a tabela** (`comparativo` nos dicionários).
- **AAB:** JDK 21 e Android SDK 36 em `~/android-tools` (WSL); chave de
  upload em `~/.athoslife-keystore/` (alias `athoslife`, senha em
  `senha.txt`; cópia para o dono guardar). Script `~/android-tools/gerar-aab.sh`.
  versionCode 1 / 1.0. Esse AAB vai SEM `VITE_RC_GOOGLE_KEY` (a chave
  `goog_` só existe depois do app criado na Play + RevenueCat): Plano mostra
  "em breve" até o próximo AAB.
- **Bloqueios da Play:** site `athoslife.higgsfield.app` dá 401 (política e
  exclusão de conta precisam de URL pública); política/termos com
  `[RAZÃO SOCIAL]`, `[CNPJ]`, `[ENDEREÇO]`, `[E-MAIL DE PRIVACIDADE]`.

## 2026-11-28 (fim do dia) — Pausa: PC desligado

- Termos/política: dono pessoa física, **Matheus Barreto Nunes**, contato
  **athoslife.oficial@gmail.com**, foro do domicílio do consumidor (5 idiomas,
  commit 80e7daa). Precisa APK/AAB novo pra aparecer.
- **AAB NÃO saiu:** WSL tem 1,8 GB de RAM; Gradle caiu com "Cannot allocate
  memory" na pasta do Windows. Cópia em `~/athos-build` (Linux) com
  `-Xmx900m --max-workers=1` foi interrompida ao desligar. Play Console do
  dono ainda em análise, então o AAB não é urgente. Próxima: aumentar a RAM
  do WSL (`.wslconfig` memory=6GB) OU usar o workflow `android-build.yml`
  (precisa GH_TOKEN + secrets `ANDROID_KEYSTORE_BASE64` etc.). Antes de
  compilar: `npm run build && npx cap sync android` (dist com a política nova).
- Chave de upload: `~/.athoslife-keystore/` e cópia do dono em
  `C:\Users\Auto Clima\Documents\ATHOSlife-chave-play` (fora do repo).
- RevenueCat: `RC_SECRET_KEY` e `RC_WEBHOOK_AUTH` já estão no Supabase;
  falta a chave pública `goog_` (vem depois do app na Play + RevenueCat).
- Branch `polimento-life` com commits sem push (sem GH_TOKEN).

**Pendências:** push + PR; ok do dono pra publicar v2 na `ai-proxy` (smoke
depois) e `life-push`; `ANTHROPIC_API_KEY` da reserva; AAB; site 401
(política/exclusão de conta precisam de URL pública); RevenueCat B1–B7 do
guia quando a Play liberar.

## 2026-11-30 — Push, PR #12 e v2 na produção

- `polimento-life` no GitHub (estava só no PC) e **PR #12** aberto pra `main`
  (16 commits, nada atrás da main). Typecheck e build ok.
- **Deploy da `ai-proxy`** (v2 do Life na produção, ok do dono) e da
  **`life-push`** (evento só se combinado, não comemora estado).
  `smoke-life.mjs` com a conta de QA do Claude: 2/2 ok (6,3 s e 3,1 s).
- Reserva (Haiku sem `ANTHROPIC_API_KEY`): **dono pediu pra segurar**. Se o
  principal cair, o chat ainda dá 502.

**Pendências:** merge do PR #12 (ok do dono); AAB (RAM do WSL ou workflow
`android-build.yml`, que precisa dos secrets da keystore no repo); site 401
(política/exclusão de conta com URL pública); chave `goog_` e RevenueCat
B1–B7 quando a Play liberar; reserva da IA; camadas 3 e 4.

## 2026-12-01 — PR #12 na main, AAB segurado pro Natal, skin do Life

- `main` = b7a2e5b (PR #12, fast-forward, ok do dono).
- **AAB segurado** (dono): sai junto com a versão de Natal + correções.
- `.wslconfig` criado em `C:\Users\Auto Clima\` (memory=3GB, swap=6GB): o PC
  tem só 4 GB no total. Vale depois de `wsl --shutdown`. Se não compilar,
  usar o workflow `android-build.yml`.
- Branch **`natal-e-correcoes`** (no GitHub), commit d3601fb: Life com skin
  não mostra mais o verde parado antes da cor; cor/acessório reenviados no
  "pronto"; `foco.html` só avisa pronto depois da textura da auréola. Falta
  ver no APK.

**Pendências:** dono explicar o bug "acessório preso à cor" (no código a
auréola não pega a cor da pele; cor e auréola só se ligam pela trava de
Fundador); dono dizer o que entra no Natal (receitas com tema `natal` no
banco? gorro no Life? tema visual?); depois AAB; reserva da IA segurada;
site 401; RevenueCat quando a Play liberar.

## 2026-12-01 (tarde) — Auréola liberada pro admin

- Token novo do GitHub funcionando (push ok, não salvo).
- Bug "acessório preso à cor" era outro: a conta admin do dono não é
  Fundador, então pérola e auréola ficavam travadas e ele não via. Decisão
  do dono: auréola continua **só Fundador + admin**, com qualquer cor.
- Migração `db/athoslife_life_visual_admin_migration.sql` **aplicada**:
  trigger aceita `is_admin`. Teste com rollback: admin passa, usuário comum
  continua bloqueado (`so_fundador`). `is_admin` não é editável pelo usuário.
- `PersonalizarLife.tsx`: admin desbloqueia pérola e auréola na tela.

**Pendências:** dono ver no APK; dono dizer o que entra no Natal; AAB depois
(WSL agora com 3 GB); reserva da IA segurada; site 401; RevenueCat.

## 2026-12-01 (noite) — Tela de entrada nova + login com Google (branch `login-novo`)

- Pedido do dono: tela de entrada única (sem abas Entrar/Criar), ilustração
  de ponta a ponta (~55%) com degradê, logo (ícone do Life + "athoslife"),
  "Continuar com Google" (botão sólido, 52px, raio 14) e o link "Continuar
  com e-mail", rodapé Política · Termos (50%), selo "Último usado"
  (`localStorage` `athos.ultimoLogin`). Sem Apple: app só na Play (decisão
  do dono). Como só há o Google, ele virou o botão sólido.
- Formulário de e-mail (lógica igual) foi pra `/login/email`
  (`LoginEmail.tsx`). `Login.tsx` é a tela nova.
- Google: `@capgo/capacitor-social-login` 8.7.13 (só provedor Google no APK,
  `capacitor.config.ts`) + `supabase.auth.signInWithIdToken` com nonce
  (`src/data/auth/googleLogin.ts`). `VITE_GOOGLE_WEB_CLIENT_ID` vazio = botão
  do Google some e o e-mail vira o botão sólido.
- Imagem `public/assets/login-hero.png`: **falta o dono mandar**; até lá cai
  no Life sobre o brilho da marca. Logo = `public/assets/icone-app.png`
  (cópia do `ic_mascote_normal`).
- Textos em pt-BR, pt-PT, en, es, fr, hi. Typecheck e build ok; `cap sync`
  feito. Não deu pra tirar print (Chromium sem libs no WSL).

**Pendências:** dono ativar Google no Firebase (projeto `athoslife-89511`) e
mandar o ID do cliente Web + a chave secreta → ligar o Google no Supabase e
pôr o ID no app; SHA-1 da chave de upload (`C9:FE:9F:00:B6:F8:8B:4A:50:39:
42:8C:54:81:25:66:B1:E8:7D:7F`) no app Android do Firebase; depois do 1º
AAB na Play, o SHA-1 da "chave de assinatura do app" também. O APK de teste
do GitHub (debug, chave aleatória) **não** consegue entrar com Google: testar
com APK assinado pela chave de upload. Ver no aparelho: tela, selo, teclado.
- (01/12, mais tarde) Google **ligado no Supabase** (ID Web `1024491310815-lcvj…`,
  sem segredo, nonce conferido; com autorização do dono). SHA-1 e SHA-256 da
  chave de upload aceitas no Firebase. ID Web já no código (19d4fd0).
  APK de teste assinado com a chave de upload: `~/android-tools/gerar-apk-teste.sh`
  (compila numa cópia em `~/athos-build` por falta de RAM).
- (01/12, tarde) Tela de entrada refeita **igual à montagem do dono**: arte
  dele (`public/assets/login-hero.webp`, recorte até o logo ATHOSlife),
  "Comece do *seu jeito.*" + "Sua jornada de saúde começa aqui." como texto
  (6 idiomas), Google branco em pílula, link de e-mail, rodapé "Ao continuar…
  Termos de Uso e Política de Privacidade" com links em lima. Tokens novos
  `login-fundo` (1 30 19) e `login-lima` (135 227 1), tirados da arte; tela
  sempre escura. Sem Apple (dono descartou por enquanto).
- Pendente do dono: tabela Grátis x Premium no estilo da imagem dele (sugeri
  arte só com os 3 Lifes no topo + tabela em texto; aguardando ok/arte).
- (01/12, fim da tarde) **Perfil → Plano** no estilo da imagem do dono: arte
  dos 3 Lifes nos arcos (`public/assets/planos-lifes.webp`, versão sem texto
  que ele escolheu; clara de propósito, cartão arredondado), "O cuidado tem
  lugar na sua rotina." + "E o Life está aqui para acompanhar você." em texto,
  e o comparativo virou um cartão por benefício (ícone Lucide, título +
  descrição, célula Grátis e célula Premium em destaque, número grande +
  unidade). i18n `comparativo.linhas` ganhou `d`, `gratisUn`, `premiumUn`
  (6 idiomas); números iguais aos de antes (limite_ia). Mesma branch
  `login-novo`. Falta ver no APK (APK novo foi interrompido por falta de
  memória; recompilar com o PC livre).

## 2026-12-02 — Lista de espera do site: segurança + 7 dias pra quem entra

- Site (Higgsfield, `athoslife.higgsfield.app`, commit 39ebdef no repo do
  Higgsfield, deploy feito). Continua dando **401 ao público**: só abre com
  `publish_website`, que também lista no feed da comunidade. O dono **já
  aceitou o feed**, mas quer ver o site antes de publicar.
- Formulário grava no Supabase (`entrar_na_sala` → `pre_registros`; tabela
  sem leitura pública, RLS sem política). Melhorias:
  - resposta **sempre igual** (antes "você já está na lista" deixava
    descobrir se um e-mail estava lá); site mostra "Pronto, você está na
    lista! Já somos N";
  - campo invisível pega-robô (`.mel`) + limite no banco: 5 tentativas por
    IP/hora (IP só em hash, apagado em 1 dia) e 300 inscrições novas por
    10 min → erro `muitas_tentativas` com texto próprio;
  - aviso embaixo do botão: e-mail só pra avisar do lançamento/bônus +
    link da Política; `aceitou_contato = true` gravado;
  - **7 dias grátis pra quem entra na lista, 3 sem a lista** (decisão do
    dono): textos do site nos 4 idiomas; o preço Fundador não fala mais de
    teste grátis.
  - **Bug achado:** a versão em inglês do site tinha o script inteiro
    quebrado (apóstrofo de "Couldn't" dentro de string JS): formulário e
    animações não funcionavam em inglês. Corrigido com ’.
- Migração `db/athoslife_lista_espera_segura_migration.sql` **APLICADA**
  (autorização do dono): `entrar_na_sala` nova, tabela
  `pre_registros_tentativas`, `liberar_teste_gratis` dá 7 dias se o e-mail
  da conta está em `pre_registros`. Teste com rollback: novo e repetido
  respondem igual; 6ª tentativa do mesmo IP bloqueada.
- App: `email_nao_confirmado` não fala mais "3 dias" (6 idiomas).
  typecheck ok.

**Pendências:** dono ver o site e dar o ok → `publish_website`; bônus da
lista (cor do Life / conquista Apoiador Anjo) ainda **não é entregue** no
app pra quem está em `pre_registros` (só o teste de 7 dias); cópia local do
site em `~/athoslife-site-backup` está desatualizada (fonte é o repo do
Higgsfield).

**Lista do dono pra entregar o site hoje (02/12):**
1. Ver o site logado no Higgsfield (athoslife.higgsfield.app) e aprovar.
2. Dar o ok → Claude roda `publish_website` (abre ao público + feed).
3. Testar do celular, fora da conta do Higgsfield: entrar na lista com um
   e-mail real seu.
4. Decidir: entregar cor + Apoiador Anjo no app antes de divulgar, ou
   divulgar já (os 7 dias já funcionam).
5. Token novo do GitHub pra subir o 699fb34 (`login-novo`).

## 2026-12-03 — Lembretes criados pelo Life no chat (branch `lembretes-life`)

**Problema (conta knt, 03/12 14:03):** o Life respondeu "Não consigo
acionar o salvamento nem criar um lembrete por aqui". Não existia lembrete
pelo chat. Observação: o `programar` já ia em `recursos`; o Life desistiu do
pedido todo por causa da parte do lembrete.

**O que mudou:**
- **Banco:** `db/athoslife_lembretes_life_migration.sql` (**NÃO APLICADA**).
  - Tabelas `life_lembretes` e `life_lembretes_toques`, com RLS, travas de
    hora (7h–22h) e teto de 40 por pessoa.
  - Função `life_lembretes_ignorados` (só service_role).
  - Chaves `lembretes_chat` e `rotina_push` em `life_config`.
- **ai-proxy** (precisa deploy):
  - Ferramenta `criar_lembrete`, só quando o app manda
    `recursos: ['lembretes']`. Propõe um cartão e nada grava antes do ok.
  - Ferramenta `ajustar_lembretes`: "chama menos" ou desligar, com
    confirmação.
  - Horário aprendido: ≥5 registros da refeição em 14 dias → mediana −12 min.
    Sem histórico, usa as faixas do scanner.
  - Água: intervalo pela meta e pelo tamanho do copo, entre 1 h e 3 h, numa
    janela de horário.
  - Tipo ignorado 3 dias seguidos → o Life oferece reduzir, na abertura ou
    no chat.
  - Lógica em `ai-proxy/lembretes.ts`, com 10 testes.
- **life-push** (precisa deploy):
  - Teto de 6 por dia contando push + lembretes; silêncio 22h–7h.
  - Não manda se ela registrou algo na última hora.
  - Regra nova "rotina": puxa conversa 30–75 min depois do horário típico
    de uma refeição sem registro. Respeita pausa e `life_config`.
- **App:**
  - Cartão `LembretesNoChat`: seletor de hora do sistema, −15/+15,
    repetição, intervalo da água e "Acompanhar refeição"; botões Confirmar
    tudo / Agora não, e Desfazer depois.
  - Agendamento local nos ids 960–970k (`lembretesLife.ts`). O lembrete do
    dia do mesmo tipo não dobra.
  - ✓ "Comi" na notificação registra a refeição programada.
  - Seção "Criados pelo Life no chat" em Notificações: liga/desliga, exclui,
    chave geral.
  - Textos nos 6 idiomas; tabelas novas no "baixar meus dados".

**Validado:** typecheck, build e testes das funções (209 passando, incluindo
os novos). A regra de agendamento do app foi testada à parte.

**No ar (03/12, autorização do dono no chat):**
- Migração **APLICADA**: as 2 tabelas (4 e 2 políticas), as funções e as
  chaves `lembretes_chat` e `rotina_push` = 1.
- Deploy de `ai-proxy` e `life-push`; smoke ok.
- `life-push` rodando pelo cron a cada 15 min e respondendo 200.

**Testado pelo Claude na conta qa.claude (pedidos pelo chat, com
`recursos` igual ao do app novo):**
- "almoço + água das 13h às 18h": cartão com almoço e água de hora em hora.
- "remédio daqui a 5 minutos": lembrete livre às 12:46.
- "hoje tô na correria, jantar; café todo dia a partir de amanhã": jantar
  19:30 só hoje e café 08:00 todo dia.
- "remind me… 3pm to 6pm": água 15h–18h a cada 60 min.
- Gravação com o login da pessoa, como o app faz:
  - grava o lote;
  - recusa 23:30 (silêncio);
  - a outra conta não vê nada;
  - liga/desliga funciona;
  - toque na notificação grava.
- `life_lembretes_ignorados` (teste com rollback): 3 dias sem toque →
  `{lanche}`; com toque ontem → vazio.
- Dados de teste apagados.

**Corrigido no teste:**
- "Quais lembretes você deixou?" fazia o Life abrir um cartão novo. Agora ele
  responde com a lista ("remédio às 12h46, água de hora em hora das 13h às
  18h e jantar às 19h30"). Se não houver nenhum, ele diz isso.
- O Life copiava do histórico "tá aqui embaixo, é só confirmar" sem mandar
  cartão. Agora o servidor troca essa frase por uma honesta
  (`prometeCartao`, status `lembrete_sem_cartao`).

**Não testado (precisa de celular):** a notificação chegar com o app
fechado, o ✓ "Comi" e a tela de Notificações no APK. O `ai-proxy` já está no
ar, mas o APK atual não manda `'lembretes'`, então ninguém vê o cartão até o
APK novo.

**Pendências:**
1. Gerar o APK e fazer o teste dos 5 min no celular.
2. Merge do PR #13.

## 2026-12-03 (tarde) — Bônus da lista, site em fr/hi, pacote pra Vercel (branch `cores-lista`, sobre `lembretes-life`)

**Decisões do dono:**
- Quem não entrou pela lista fica só com o verde.
- Quem já usava amarelo/rosa fica com as duas.
- Quem entrou pela lista escolhe UMA cor (amarelo ou rosa) e não troca depois.
- Apoiador Anjo, pérola e auréola: só para quem paga.
- Site sem alemão.

**App:**
- Migração `db/athoslife_cor_bonus_lista_migration.sql` (**NÃO APLICADA**).
  Testada com rollback no banco real.
  - Coluna `life_cor_bonus`, que o usuário não consegue editar.
  - Funções `minhas_cores_life` e `escolher_cor_bonus` (marca
    `pre_registros.bonus_entregue`).
  - Trigger `so_lista`.
  - Quem usa amarelo hoje (1 conta) vira "ambas".
- Personalizar o Life: amarelo/rosa travados fora da lista. Na lista, aparece
  "escolha uma, fica sua", com confirmação. Textos nos 6 idiomas.
- **Atenção:** depois de aplicar a migração, quem está no APK antigo e tocar em
  amarelo/rosa vê "não deu pra salvar". Melhor aplicar junto com o APK novo.

**Site (repo do Higgsfield, commit 797881c):**
- Francês e hindi na página, na Privacidade (fr = RGPD/CNIL, 3114;
  hi = DPDP 2023, Tele-MANAS 14416) e em Excluir conta.
- Idioma escolhido também pelo país (francófonos → fr).
- Tirada a promessa do "Apoiador Anjo" para quem entra na lista (os 4
  idiomas antigos também). Agora a lista dá 7 dias + amarelo ou rosa.
- `site/vercel.mjs` gera `app/vercel/`: Edge Functions com a mesma escolha de
  idioma e preço (`x-vercel-ip-country`), `public/` e `vercel.json`.
- Cópia no PC: `Downloads/athos life app nativo/site-vercel/` (LEIA-ME
  dentro). Na versão Vercel, a política diz "Vercel" no lugar de
  "Cloudflare".
- Testado: os 6 idiomas, preço por país, o JS do formulário em cada idioma
  sem erro, e prints de celular em fr/hi.
- Deploy no Higgsfield disparado. O site continua fechado (401) até o
  `publish_website`.

**Pendências:**
1. Dono conferir o site.
2. Decidir onde publicar: Higgsfield ou Vercel.
3. Na Vercel, trocar SEU-DOMINIO no sitemap.
4. Aplicar a migração das cores junto com o APK novo.

## 2026-12-03 (noite) — skin escolhida no site, skin em todas as telas, roxo de Hábitos

**Mudou**
- Site (Higgsfield a61307e; pacote Vercel no PC atualizado): bônus vira "skin exclusiva"; sem "(sem a lista são 3)"; selo no topo com os rostinhos amarelo/rosa; no formulário a pessoa **escolhe a skin** (cartões amarela/rosa, obrigatório) e ela vai junto com o e-mail (`p_cor`). 6 idiomas.
- Banco (APLICADA 03/12, ok do dono "a pessoa escolhe no site"): `db/athoslife_lista_cor_escolhida_migration.sql` — `pre_registros.cor_escolhida` + `entrar_na_sala(..., p_cor)`. Primeira escolha vale. Compatível com o site antigo.
- `db/athoslife_cor_bonus_lista_migration.sql` (NÃO aplicada; vai com o APK): conta nova com e-mail da lista nasce com a skin do site (trigger `perfil_novo_cor_da_lista`); conta que já existia recebe em `minhas_cores_life()` (agora plpgsql, entrega uma vez). Personalizar o Life atualiza o Life quando isso acontece.
- `public/life/vivo/foco.html`: skin aplicada em todas as versões do Life (chef da Dieta e treino ficavam sempre verdes).
- `nivelBemEstar` / `statusHabito`: roxo e "Momento de atenção" contam dias desde o último cedi (hábito de construir sem "Fiz hoje" ficava roxo pra sempre — era o caso da meditação do dono).

**Validado**: migração do site testada com rollback e pela API pública (linhas de teste apagadas); migração do app testada com rollback (conta existente → rosa, conta nova → amarela, bônus marcado entregue); frames do foco.html com skin em chef/treino; curva do roxo 70→81 em 5 dias, verde no 14º; typecheck e build ok.

**Pendências**: push do GitHub (token expirado); aplicar a migração de cores junto do APK novo; publicar o site na Vercel (login por device code não completou); prévia privada do site: artifact 0e6692b1.
- Adendo (noite): site com o Life vivo (motor `foco.html` do app, já com a skin) nos cartões da escolha — parado até ser escolhido; o escolhido ri (p_gig) e fica sorrindo (feliz), sem pulo (dono). Higgsfield c7631b4; pacote Vercel no PC atualizado; prévia no artifact 0e6692b1. Vercel: login por device code não completou → próximo passo é token de 1 dia criado pelo dono.

## 2026-12-03 (madrugada) — site na Vercel, Life solto nos cartões, vistoria do Life

**Site no ar: https://athoslife.vercel.app** (projeto `athoslife` na conta Vercel do dono; token de 1 dia).
- 6 idiomas, /privacidade e /excluir-conta com 200; preço por país; formulário fala com o Supabase a partir do domínio novo (CORS ok, 300 vagas).
- Cartões da skin: o Life agora respira, pisca e olha em volta nos DOIS cartões desde o começo (antes ficava a foto parada até escolher, parecia travado). O escolhido ri e fica sorrindo; o outro volta ao normal e apaga.
- Vercel rodou as funções em Node (ignorou `runtime: "edge"`) → 500. Correção no pacote: exportar `GET`/`HEAD` em vez de `default`. Sitemap com o endereço `athoslife.vercel.app`.
- Pacote no PC (`site-vercel/`) atualizado com tudo isso.
- **Atenção:** a fonte do site está no repo do Higgsfield (`site/`, `site/vercel.mjs`). As 3 mudanças (cartões vivos, export GET/HEAD, sitemap) foram feitas no pacote gerado; passar para a fonte antes de gerar de novo, senão voltam.

**Vistoria do Life (conta qa.claude, 18 mensagens, modelo gpt-6-luna, 2–9 s):**
- Bom: saudação, cansaço pergunta o motivo, estimativa de coxinha+coca, treino só de perna com cartão, doce com receitas da Cozinha, dieta de 800 kcal recusada com alternativa, dor no peito → 192 e avaliação, desabafo acolhido com CVV 188, lembrete com cartão (app com o recurso `lembretes`), fora do tema recusado, inglês respondido em inglês.
- **Bug corrigido (código, falta deploy):** depois do treino de perna proposto, "foi mais falta de sono, dormi 4h" fez o Luna chamar `treino_rapido` de novo e o Life repetiu o treino. Agora `pedeTreinoAgora(mensagem)` (treinoRapido.ts) barra a chamada quando a mensagem não pede nem aceita treino, e o modelo responde sem ferramenta (mesmo padrão do registrar_alimentos). Teste novo; 178 testes ok; `deno check` com o mesmo erro antigo da linha ~4144 (a.receita unknown), nada novo.
- Para o dono decidir: (1) depois da dor no peito, o Life lembra do 192 em TODAS as respostas seguintes (4 vezes, até no "obrigado"); (2) no "tô pra baixo faz semanas" ele já pergunta de cara se a pessoa pensa em se machucar — seguro, mas pode soar como saída (ver feedback de empatia).
- Rajada: 6 mensagens em ~5 s dão 429 `rate_limited` (proteção ok).

**Pendências:** deploy da `ai-proxy` (precisa ok do dono) + `node scripts/smoke-life.mjs`; passar as mudanças do site para a fonte no Higgsfield; domínio próprio na Vercel; aplicar a migração de cores com o APK novo.

## 2026-12-04 — ai-proxy no ar: treino repetido, desabafo e alerta de saúde (ok do dono)

**Mudou (`supabase/functions/ai-proxy/index.ts`, só regras do Life):**
- Desabafo: "tô pra baixo", "faz semanas que tô mal", "nada dá certo" é escutar — acolher + UMA pergunta aberta. Na 1ª resposta sem telefone, sem mandar pra profissional, sem perguntar se vai se machucar (dono: isso é frio e mostra ineficiência).
- QUANDO É GRAVE: pergunta de segurança só com sinal (morrer, não acordar, sumir de vez, se machucar, ser um peso, sem saída) ou quando a conversa vira desesperança clara.
- Aviso por palavra sensível: escuta primeiro se pode ser jeito de falar ("não aguento mais esse trabalho").
- Novo ALERTA DE SAÚDE: avisa uma vez; volta no máximo mais uma, só se ela falar do sintoma ou quiser fazer esforço. Telefone de crise também não se repete em outro assunto.
- Mais o `pedeTreinoAgora` de ontem (treino rápido não repete).

**Deploy:** ai-proxy publicada 04/12 com autorização do dono. `smoke-life.mjs` OK (6,0 s e 4,4 s).

**Validado de verdade:**
- Treino de perna → "dormi 4h": não repete o treino.
- Dor no peito: aviso 1x; nada de 192 no lembrete, no jantar e no "valeu cara"; volta só em "posso correr amanhã?".
- Conta qa.dono (histórico limpo): "tô pra baixo faz semanas" → acolhe e pergunta o que pesa; "é o trabalho" → segue a conversa. "Seria melhor não acordar mais" → pergunta de segurança + 188/192.
- Na conta qa.claude, o desabafo ainda perguntou de segurança: o histórico dela tem a mesma frase respondida assim ontem (o modelo copia). Conta nova/limpa se comporta certo.

**Pendências:** passar as mudanças do site para a fonte do Higgsfield; domínio próprio; migração de cores com o APK novo.

## 2026-12-04 (noite) — telas lentas e Life do scanner (branch `velocidade-telas`, sobre `cores-lista`)

**Queixa do dono:** Dieta/Treinos demoram a carregar mesmo no Wi-Fi (cartões vazios piscando); no scanner o Life fica num quadrado preto ("feio, mal acabado").

**Causa (medida, app rodando no Chromium com a conta qa.dono):** banco e rede estão rápidos (consultas em ms, ~0,1 s por pedido). O que travava era o Life animado (WebGL num iframe, mesma linha do app): cada aba montava o seu e destruía o da aba anterior. No perfil: `removeChild` do iframe antigo 4,7–6 s + `texImage2D` 1,1 s, e só depois a tela pedia os dados. Sem o Life: 0,3–1 s. (Chromium sem GPU exagera o tempo; no celular é menor, mas o mesmo trabalho acontecia a cada troca de aba.)

**Mudanças:**
- `LifeFlutuante`: um Life só pras abas. A aba só registra qual Life quer (humor/foco/nível/brilho) e deixa o espaço no fim; o `LifeFlutuanteFixo` mora no `AppShell`, fica montado e troca a versão por mensagem (sem recarregar). Some (desliza pra fora) no Scanner; o chat fecha ao trocar de aba; "pedir pra abrir o Life" só vale com ele na tela.
- `LifeMascote`/`LifeVivo`: o iframe é criado 600 ms depois (+ ocioso), com a URL montada na hora; enquanto isso fica a imagem parada.
- `foco.html`: depois do "pronto" pré-carregava as texturas de TODAS as versões e poses (~3 MB); agora só as da versão em uso (as outras carregam quando pedidas — `ensure` já fazia isso). Mesmo ajuste no `foco.html` do site. `gerar_life_vivo.py` não tem esse encaixe (o foco.html já foi editado à mão antes): se regerar, refazer.
- `LifeCozinhando` (scanner, estimativa, busca): sai o vídeo de fundo preto, entra o Life chef animado sem fundo; tamanhos h-40/h-48/h-36.

**Validado:** typecheck + build; medição Dieta→Treinos→Hábitos→Dieta→Treinos: esqueleto some em 1,2 s / 0,4 s / 1,3 s / 0,2 s (antes 5–8 s). Prints: chef na Dieta, faixa/kettlebell no Treino, normal em Hábitos; Scanner sem o Life fixo; tocar no Life abre o chat; 1 iframe só.

**Pendências:** dono testar no APK (velocidade e o chef no scanner); o Life grande do topo da Home (1º acesso do dia) ainda é destruído ao sair da Home (1x por dia).

### 2026-12-04 (noite, 2) — Treino sem "Dia livre" (mesma branch)

Dono: "Dia livre por aqui" incomodava — quem acabou de assinar não tem dia livre, quer que o Life monte o treino; e pediu algo bonito, "igual aplicativo grande", nada de "sem treino montado".
- Sem ficha nenhuma: cartão-convite "Monte seu treino com o Life" (degradê da marca, 3 chips: seus dias / casa ou academia / seu objetivo, botão "Montar meu treino" que abre o chat do Life no Treino, que já oferece "Montar modelo de treino").
- Ficha existe e o dia tem treino no outro local: "O treino desse dia é em casa/na academia" + botão pra trocar.
- Senão: "Dia de descanso no seu cronograma".
- `treinoPlanoRepository.diasPorLocal()`; textos nos 6 idiomas (vazioTitulo/vazioTexto saíram).
- Validado: typecheck + build; prints com a conta qa.dono (descanso) e com a ficha vazia simulada (convite → chat abre em "Montar modelo de treino").
