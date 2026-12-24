# Robô de Trading com IA

Projeto independente de robô de negociação, inicialmente integrado ao MetaTrader 5 (MT5).

## Escopo inicial
- Operação: gerar sinais e permitir execução automática configurável.
- Inteligência: análise técnica determinística combinada com IA para interpretação contextual.
- Mercados: instrumentos disponibilizados pela corretora conectada ao MT5.
- Períodos: todos os períodos suportados pelo MT5, com hierarquia de análise configurável.
- Ambiente inicial: somente conta de demonstração.
- Arquitetura: modular, com adaptadores para permitir futuras plataformas.

## Princípios de segurança
- Nenhuma operação real nesta fase.
- O motor de risco pode bloquear qualquer ordem.
- A IA não envia ordens diretamente e não pode alterar limites de risco.
- Toda decisão deve registrar dados, estratégia, indicadores e justificativa.
- Segredos e credenciais nunca devem ser versionados no Git.

## Estrutura
Consulte [ARCHITECTURE.md](./ARCHITECTURE.md) e [SAFETY.md](./SAFETY.md).

## Estado
Fase 0 — documentação e fundação. Nenhuma conexão com corretora, conta ou execução foi ativada.
