# Requisitos de segurança e validação

## Bloqueios obrigatórios
- Ambiente permitido nesta fase: conta demo.
- Bloquear conta real por configuração e validação no EA e no serviço.
- Não operar sem cotação atualizada, símbolo selecionado e parâmetros válidos.
- Não operar se o serviço de decisão não responder dentro do prazo.
- Limites de perda, exposição e operações simultâneas devem ser configuráveis.
- Stop-loss deve ser validado antes de enviar a ordem, quando suportado pelo instrumento.
- Implementar botão de pausa e parada de emergência.

## Testes antes de qualquer execução
1. Testes unitários de indicadores e estratégias.
2. Backtests com spread, comissão e slippage modelados.
3. Testes de dados incompletos, candles duplicados e desconexões.
4. Testes de rejeição de ordens e reconciliação de posições.
5. Testes no Strategy Tester e em conta demo.
6. Revisão dos resultados e dos logs antes de habilitar qualquer modo automático.

## Métricas
- Retorno líquido e por estratégia.
- Drawdown máximo.
- Profit factor.
- Expectativa por operação.
- Taxa de acerto e relação ganho/perda.
- Exposição, custos e quantidade de operações.
- Resultados fora da amostra e estabilidade por período/mercado.

## Segurança de credenciais
- Nunca commitar arquivos de ambiente, tokens, senhas ou chaves privadas.
- Usar variáveis de ambiente ou gerenciador de segredos.
- Não compartilhar credenciais da corretora no chat ou em arquivos do GitHub.
