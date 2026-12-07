# Plano de migração — NEXUS para Supabase externo

## Estado e objetivo

- Projeto Lovable: `46106557-9ef0-4de5-ad7f-fff517123692`
- Repositório sincronizado com Lovable: `klysman82/ai-agent-studio`
- Branch de trabalho: `migration/supabase-nexus-external`
- Supabase de destino (ambiente de testes): `dmgeckkhmrmcnuuovunv`
- URL pública do projeto: `https://dmgeckkhmrmcnuuovunv.supabase.co`

Objetivo: substituir o backend Lovable Cloud por Supabase externo, preservando a sincronização GitHub–Lovable e mantendo mudanças isoladas até validação.

## Regras de segurança

1. Não alterar nem excluir o projeto/repositório GitHub.
2. Não excluir o projeto Supabase NEXUS.
3. Não publicar nem apontar para produção durante a migração.
4. Não colocar `service_role`, `sb_secret_*`, senha do banco, access token ou chave Gemini em arquivos versionados, logs ou código do navegador.
5. Toda alteração de banco deve ser versionada como migração SQL, revisada e testada.
6. Não executar operações destrutivas nem remover Lovable Cloud antes de confirmar o backup/export e concluir a preparação.
7. Não mesclar esta branch em `main` sem aprovação explícita após CI e revisão.

## Auditoria do código já realizada

- `src/integrations/supabase/client.ts` usa `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`, com fallback para variáveis do servidor.
- `src/integrations/supabase/client.server.ts` usa `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`; este cliente ignora RLS e só pode ser usado no servidor.
- `src/integrations/supabase/auth-middleware.ts` valida tokens com o projeto Supabase configurado.
- `src/integrations/lovable/index.ts` e `src/routes/login.tsx` dependem de `@lovable.dev/cloud-auth-js` e do fluxo de login Google/Lovable.
- `src/routes/[.]lovable.oauth.consent.tsx` usa APIs OAuth do Supabase Auth e precisa ser revalidado no backend externo.
- `src/lib/mcp/index.ts` deriva o issuer OAuth de `VITE_SUPABASE_PROJECT_ID`; o issuer atual precisa corresponder ao projeto externo.
- `drizzle/schema.ts` está vazio; não há migrações Drizzle identificadas na auditoria.
- O workflow `.github/workflows/nexus-ci.yml` executa lint, testes e build, mas não aplica migrações nem faz deploy de funções.
- O app não deve assumir que as tabelas, usuários, buckets, triggers e políticas do Cloud foram migrados. A auditoria anterior encontrou o backend Cloud vazio em tabelas, usuários e buckets; ainda assim, a remoção exige conferência final no painel.

## Etapas propostas

### Fase 1 — Preparação no GitHub (sem tocar no backend)
- Manter esta branch isolada.
- Remover dependência funcional do Cloud Auth e implementar Supabase Auth nativo somente após definir o fluxo de login desejado.
- Atualizar configuração de ambiente e documentação para o projeto externo.
- Criar migrações SQL versionadas, políticas RLS e testes de autorização.
- Manter CI sem segredos e sem aplicar migrações automaticamente nesta fase.

### Fase 2 — Configuração manual no painel
- Confirmar no painel que `dmgeckkhmrmcnuuovunv` é o projeto de TESTE correto.
- Confirmar e exportar qualquer dado do Lovable Cloud antes de removê-lo.
- A remoção do Lovable Cloud é uma ação administrativa permanente do Lovable e não pode ser feita por um commit GitHub.
- Só depois da preparação e confirmação explícita, remover o backend Cloud e conectar o projeto Lovable ao Supabase externo, preservando a conexão GitHub.

### Fase 3 — Segredos e serviços
- Configurar variáveis públicas de build: URL externa e publishable/anon key apropriada.
- Configurar variáveis privadas apenas no ambiente de servidor/Actions: service-role/secret key somente quando estritamente necessária, além de credenciais de deploy.
- Nunca usar chave administrativa em `VITE_*` nem em código cliente.
- Configurar Google OAuth, URLs autorizadas e redirects no Supabase externo, se login Google for mantido.
- Rever OAuth 2.1/dynamic client registration do MCP; o consentimento atual depende de capacidades do Supabase Auth e do issuer configurado.

### Fase 4 — Validação
- CI: lint, testes unitários e build.
- Banco: aplicar migrações apenas no projeto de teste; validar tabelas, índices, RLS, grants, funções e triggers.
- Auth: cadastro, login, logout, refresh, recuperação de sessão e redirects.
- Segurança: chamadas sem token devem falhar; usuário A não pode ler/escrever dados do usuário B; cliente não pode acessar operações administrativas.
- Storage: bucket privado, upload/download autorizado e políticas verificadas, caso o recurso seja implementado.
- MCP/OAuth: consentimento, aprovação, rejeição, expiração e chamadas sem autorização.
- Só considerar concluído após evidências dos testes.

## Bloqueios antes de executar a migração

- O painel Lovable Cloud precisa ser removido manualmente pelo proprietário; GitHub não oferece uma API de remoção desse backend no fluxo que estamos usando.
- A integração nativa GitHub–Lovable deve ser verificada após a troca do backend.
- A configuração do Supabase externo e o conteúdo atual de seu banco ainda precisam ser conferidos diretamente no painel.
- Não há autorização para mesclar a branch ou publicar o app nesta etapa.
