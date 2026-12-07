# Plano: conectar este projeto ao Supabase externo NEXUS (dmgeckkhmrmcnuuovunv)

Nada foi alterado nesta auditoria. Só foram feitas leituras de arquivos, uma consulta de contagem no backend atual e consultas à documentação.

## 1. O que a auditoria encontrou

Backend atual (Lovable Cloud, ref kjvungzmbosmrbcnijss, uma única instância para prévia e site publicado):

- Nenhuma tabela no esquema público, nenhum usuário cadastrado, nenhum bucket de arquivos.
- Servidor de autorização OAuth ligado, com registro dinâmico de clientes e 6 clientes registrados (resultado dos testes da integração MCP).
- Nenhuma função de banco, nenhum gatilho.
- O aplicativo ainda não foi publicado.

Uso no código:

- Auth: usado em `src/routes/login.tsx`, na tela de consentimento `src/routes/[.]lovable.oauth.consent.tsx` e na verificação de token do MCP em `src/lib/mcp/index.ts`.
- A entrada com Google e com Lovable passa por `@lovable.dev/cloud-auth-js` (`src/integrations/lovable/index.ts`), um recurso do Lovable Cloud.
- Storage: nenhum uso. Edge Functions: nenhuma (não existe `supabase/functions`). Consultas a tabelas (`.from`, `.rpc`): nenhuma.
- A lógica NEXUS (`src/lib/nexus-analysis.ts`, `nexus-risk.ts`, contratos de integração) é local e não lê nenhum banco.

Variáveis de ambiente esperadas:

- Navegador (arquivo `.env`, gerado): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`.
- Servidor: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; também existem `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `SUPABASE_SECRET_KEYS`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_ANON_KEY`, `LOVABLE_API_KEY`, `LOVABLE_CRON_SECRET`.
- Todas apontam hoje para o Lovable Cloud. A URL pública é um endereço `lovable.cloud`, não `supabase.co`.

Dependências relevantes: `@supabase/supabase-js`, `@lovable.dev/cloud-auth-js`, `@lovable.dev/mcp-js`; em desenvolvimento, `drizzle-orm`, `drizzle-kit`, `postgres`.

Migrações Drizzle:

- `drizzle/schema.ts` está em branco (gerado), `drizzle/migrations` contém apenas o índice, sem nenhum SQL.
- Não existe `drizzle.config` nem `supabase/migrations`.
- A inspeção do histórico não apontou inconsistências.
- Nenhum código do aplicativo usa Drizzle.

Outros pontos:

- O repositório tem integração contínua (`.github/workflows/nexus-ci.yml`) que só faz lint, testes e build; não toca em banco.
- `docs/NEXUS-CORE-AUDIT.md` já registra que configuração, migrações, auth e RLS do Supabase real ainda precisam ser validados.

O que não foi possível verificar: o conteúdo do projeto externo dmgeckkhmrmcnuuovunv (tabelas, usuários, RLS, se é mesmo o ambiente de testes). Não tenho acesso a ele a partir daqui.

## 2. Fluxo oficial de conexão

Segundo a documentação do Lovable:

- A conexão a um Supabase próprio pelas configurações do projeto existe para projetos sem backend. Um projeto que já usa Lovable Cloud não é trocado automaticamente.
- O caminho documentado é: exportar o banco do Cloud e os arquivos, remover o Cloud, conectar o Supabase próprio e refazer autenticação, segredos, variáveis e serviços externos.
- Remover o Cloud é permanente: apaga banco, backups, contas e arquivos. Fica em More → Database → Manage → Settings → Remove.
- A organização do Supabase precisa ser vinculada por um dono ou administrador do workspace; depois, quem tem acesso de edição conecta o projeto.

Referências: docs.lovable.dev/integrations/supabase e docs.lovable.dev/features/database-backups (seção "Move your backend to another provider").

## 3. Conflitos entre o Cloud atual e o NEXUS externo

- Dois backends não convivem na conexão nativa: os arquivos gerados (`client.ts`, `client.server.ts`, `auth-middleware.ts`, `types.ts`, `.env`, `supabase/config.toml`) apontam para um só.
- Entrada com Google e Lovable: hoje é gerenciada pelo Cloud. No Supabase externo, o Google exige credenciais próprias configuradas no painel do NEXUS; a entrada "Continuar com Lovable" precisa ser reavaliada e pode ter de sair.
- MCP: o emissor de tokens é montado a partir de `VITE_SUPABASE_PROJECT_ID`. Ao trocar, passa a ser o NEXUS, que precisa ter o servidor OAuth 2.1 e o registro dinâmico ligados no painel dele, o caminho de consentimento `/.lovable/oauth/consent` e os endereços do aplicativo na lista de redirecionamentos. Os 6 clientes registrados no Cloud deixam de valer e o manifesto precisa ser regenerado.
- Migrações: depois de conectado, toda migração aprovada no Lovable roda diretamente no banco NEXUS. Não há separação entre prévia e publicado.
- Usuários: as contas do NEXUS passam a ser as contas do aplicativo. As do Cloud (hoje zero) não são levadas.
- Segredos de servidor passam a ser os do NEXUS, inclusive a chave de serviço, que ignora RLS.

## 4. Dois caminhos possíveis

```text
A) Troca oficial                      B) NEXUS como fonte secundária
Cloud removido                        Cloud permanece
NEXUS vira o backend único            NEXUS acessado só pelo servidor,
Auth, MCP e migrações no NEXUS        com chave própria e leitura restrita
```

Caminho A (o que foi pedido): é o fluxo oficial. Exige remover o Cloud, o que é irreversível. Como o Cloud está vazio, a perda de dados é nula, mas a entrada e o MCP precisam ser refeitos no NEXUS.

Caminho B (alternativa mais conservadora): mantém tudo como está e lê o NEXUS a partir do servidor, usando segredos novos (URL e uma chave de privilégio mínimo). Não há migrações do Lovable no NEXUS, nem troca de contas. Não é a conexão nativa: tipos e esquema do NEXUS não são sincronizados automaticamente.

## 5. Passos do caminho A

1. Confirmações do usuário (seção 6) antes de qualquer ação.
2. No painel do NEXUS: fazer um backup, anotar tabelas, políticas RLS, provedores de entrada e URLs de redirecionamento existentes.
3. Exportar o banco do Cloud por garantia, mesmo vazio.
4. Usuário remove o Cloud em More → Database → Manage → Settings → Remove.
5. Usuário (dono ou admin) vincula a organização do Supabase e conecta o projeto dmgeckkhmrmcnuuovunv, conferindo o ref na tela antes de confirmar.
6. Verificar que `.env`, `supabase/config.toml` e os tipos gerados passaram a apontar para dmgeckkhmrmcnuuovunv e que `types.ts` reflete as tabelas reais do NEXUS.
7. Ajustar a entrada: trocar o fluxo de `cloud-auth-js` pelo do Supabase, mantendo `oauthReturnPath` e a página pública de login como retorno.
8. No painel do NEXUS: configurar Google, Site URL e lista de redirecionamentos; ligar OAuth 2.1 e registro dinâmico para o MCP.
9. Regenerar o manifesto do MCP e repetir os testes de rota e de retorno de login.
10. Testar entrada, consentimento (aprovar e negar) e a chamada MCP anônima sendo rejeitada.
11. Publicar somente depois de aprovação explícita.

Regra durante todo o processo: nenhuma migração, nenhum `CREATE`, `ALTER`, `DROP` ou escrita de dados no NEXUS sem aprovação individual; primeiro passo no NEXUS é sempre uma leitura do esquema existente.

## 6. O que só o usuário pode confirmar ou fazer

- Que dmgeckkhmrmcnuuovunv é de fato o ambiente de testes, e qual é o ref de produção, para ficar registrado como proibido.
- Escolha entre caminho A e B.
- Autorização para remover o Lovable Cloud (irreversível) — hoje a instrução é não desconectar.
- Vincular a organização do Supabase ao workspace e aprovar a conexão.
- Backup do NEXUS antes da conexão.
- Ajustes no painel do NEXUS: provedor Google, Site URL, redirecionamentos, OAuth 2.1 e registro dinâmico.
- Se a entrada "Continuar com Lovable" pode ser removida caso não funcione fora do Cloud.
- Se o Lovable pode criar migrações no NEXUS ou se o esquema dele será tratado como somente leitura.
- Quando publicar.

## 7. Detalhes técnicos

- Arquivos gerados que mudam sozinhos na conexão e não devem ser editados à mão: `src/integrations/supabase/*`, `.env`, `supabase/config.toml`, `drizzle/schema.ts`.
- Arquivos do aplicativo que precisariam de edição no caminho A: `src/routes/login.tsx`, possivelmente `src/integrations/lovable/index.ts` (gerado; pode ser retirado pela plataforma), `.lovable/mcp/manifest.json` (regenerado).
- `src/lib/mcp/index.ts` não precisa de mudança de código: o emissor segue `VITE_SUPABASE_PROJECT_ID`.
- No caminho B, os segredos novos teriam nomes próprios (por exemplo `NEXUS_SUPABASE_URL` e `NEXUS_SUPABASE_KEY`) para nunca colidir com os `SUPABASE_*` gerenciados, e o acesso ficaria em um módulo exclusivo do servidor.
- Riscos em aberto: disponibilidade de `LOVABLE_API_KEY` e `LOVABLE_CRON_SECRET` após remover o Cloud não foi verificada; nada no código os usa hoje.
