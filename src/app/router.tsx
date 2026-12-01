import { createBrowserRouter, Outlet } from 'react-router-dom'
import { RequireAnon, RequireAuth, RequireEtapaInicial } from './Guards'
import { useAndroidBackButton } from './useAndroidBackButton'
import { IntegracoesNativas } from './IntegracoesNativas'
import { LembretesDoLife } from './LembretesDoLife'
import { Avisos } from '@ui/feedback'
import { AppShell } from './AppShell'
import { StatusConexao } from '@ui/components/StatusConexao'
import { Login } from '@ui/screens/Login'
import { LoginEmail } from '@ui/screens/LoginEmail'
import { RecuperarSenha } from '@ui/screens/RecuperarSenha'
import { Consentimento } from '@ui/screens/Consentimento'
import { OnboardingNovo } from '@ui/screens/OnboardingNovo'
import { Home } from '@ui/screens/Home'
import { Dieta } from '@ui/screens/Dieta'
import { Treinos } from '@ui/screens/Treinos'
import { Habitos } from '@ui/screens/Habitos'
import { Scanner } from '@ui/screens/Scanner'
import { Perfil } from '@ui/screens/Perfil'
import { Conquistas } from '@ui/screens/Conquistas'
import { Conta } from '@ui/screens/Conta'
import { Metas } from '@ui/screens/Metas'
import { Plano } from '@ui/screens/Plano'
import { Privacidade } from '@ui/screens/Privacidade'
import { MemoriaLife } from '@ui/screens/MemoriaLife'
import { Notificacoes } from '@ui/screens/Notificacoes'
import { Acessibilidade } from '@ui/screens/Acessibilidade'
import { PersonalizarLife } from '@ui/screens/PersonalizarLife'
import { Sobre } from '@ui/screens/Sobre'
import { IdiomaRegiao } from '@ui/screens/IdiomaRegiao'
import { Cozinha } from '@ui/screens/Cozinha'
import { CozinhaListaScreen } from '@ui/screens/cozinha/CozinhaListaScreen'
import { LifeChefScreen } from '@ui/screens/cozinha/LifeChefScreen'
import { CriacaoScreen } from '@ui/screens/cozinha/CriacaoScreen'
import { DocumentoLegal } from '@ui/screens/legal/DocumentoLegal'
import { Licencas } from '@ui/screens/legal/Licencas'
import { StoryScreen } from '@ui/screens/story/StoryScreen'
import { PreviaTreinoRapido } from '@ui/screens/PreviaTreinoRapido'

/** Casca do app: liga o botão Voltar dentro do contexto do roteador. */
function Shell() {
  useAndroidBackButton()
  return (
    <>
      <IntegracoesNativas />
      <LembretesDoLife />
      <Outlet />
      <StatusConexao />
      <Avisos />
    </>
  )
}

export const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/login', element: <RequireAnon><Login /></RequireAnon> },
      { path: '/login/email', element: <RequireAnon><LoginEmail /></RequireAnon> },
      // Fora do RequireAnon: validar o código já abre sessão (ver RecuperarSenha).
      { path: '/recuperar-senha', element: <RecuperarSenha /> },
      { path: '/consentimento', element: <RequireEtapaInicial etapa="consentimento"><Consentimento /></RequireEtapaInicial> },
      { path: '/onboarding', element: <RequireEtapaInicial etapa="onboarding"><OnboardingNovo /></RequireEtapaInicial> },
      // Públicas: abrem do Consentimento (antes do aceite) e do Perfil > Sobre.
      { path: '/termos', element: <DocumentoLegal tipo="termos" /> },
      { path: '/politica-de-privacidade', element: <DocumentoLegal tipo="politica" /> },
      // Só no `npm run dev` — fora do APK: o onboarding de verdade, sem conta
      // e sem gravar, pra o dono avaliar (27/10). Os dois protótipos antigos
      // (conversa e "essencial") saíram em 11/11: o onboarding definitivo
      // foi aprovado em 29/10.
      ...(import.meta.env.DEV ? [{ path: '/previa/onboarding', element: <OnboardingNovo previa /> }] : []),
      {
        element: <RequireAuth><Outlet /></RequireAuth>,
        children: [
          {
            // As 5 abas raiz — com bottom nav.
            element: <AppShell />,
            children: [
              { path: '/home', element: <Home /> },
              { path: '/dieta', element: <Dieta /> },
              { path: '/treinos', element: <Treinos /> },
              { path: '/habitos', element: <Habitos /> },
              { path: '/scanner', element: <Scanner /> },
              { path: '*', element: <Home /> },
            ],
          },
          // Perfil e sub-páginas: tela cheia, sem bottom nav (slide-in).
          // Conquistas mora aqui — deixou de ser aba fixa.
          { path: '/perfil', element: <Perfil /> },
          { path: '/perfil/conquistas', element: <Conquistas /> },
          { path: '/perfil/conta', element: <Conta /> },
          { path: '/perfil/metas', element: <Metas /> },
          { path: '/perfil/plano', element: <Plano /> },
          { path: '/perfil/privacidade', element: <Privacidade /> },
          { path: '/perfil/privacidade/life', element: <MemoriaLife /> },
          { path: '/perfil/notificacoes', element: <Notificacoes /> },
          { path: '/perfil/acessibilidade', element: <Acessibilidade /> },
          { path: '/perfil/life', element: <PersonalizarLife /> },
          { path: '/perfil/sobre', element: <Sobre /> },
          { path: '/perfil/sobre/licencas', element: <Licencas /> },
          { path: '/story', element: <StoryScreen /> },
          // Só no `npm run dev`: o cartão do treino rápido do chat (17/11).
          ...(import.meta.env.DEV ? [{ path: '/previa/treino-rapido', element: <PreviaTreinoRapido /> }] : []),
          { path: '/perfil/idioma', element: <IdiomaRegiao /> },
          { path: '/dieta/cozinha', element: <CozinhaListaScreen /> },
          { path: '/dieta/cozinha/life', element: <LifeChefScreen /> },
          { path: '/dieta/cozinha/criacao/:id', element: <CriacaoScreen /> },
          { path: '/dieta/cozinha/:id', element: <Cozinha /> },
        ],
      },
    ],
  },
])
