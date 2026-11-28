// ATHOSlife — ai-proxy-teste: o mesmo Life da ai-proxy, publicado à parte
// pra testar mudança de prompt/roteiro ANTES da produção (dono, 28/11:
// "subir primeiro numa função de teste, nunca direto na produção").
// Só atende as contas de teste (ver CONTAS_TESTE na ai-proxy).
// Deploy: igual à ai-proxy, trocando o nome. Teste: scripts/testar-life.mjs.
;(globalThis as { __ATHOS_TESTE__?: boolean }).__ATHOS_TESTE__ = true
await import('../ai-proxy/index.ts')
