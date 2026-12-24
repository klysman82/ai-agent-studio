# Arquitetura técnica

## Componentes

1. **Adaptador MT5 (MQL5 / Expert Advisor)**
   - Obtém cotações e candles disponíveis na conta.
   - Recebe instruções validadas do serviço de decisão.
   - Confirma ordens, posições, rejeições e estado da conexão.
   - Não contém chaves de IA nem credenciais externas.

2. **Serviço de análise (Python)**
   - Normaliza dados de mercado e períodos.
   - Calcula indicadores e estruturas técnicas.
   - Executa estratégias versionadas e testáveis.
   - Expõe uma interface autenticada para o EA.

3. **Motor de decisão**
   - Combina regras técnicas explícitas e contexto.
   - Exige confirmação de dados suficientes e atualizados.
   - Produz: comprar, vender ou aguardar, com explicação e validade.
   - A IA é consultiva; não contorna regras determinísticas.

4. **Motor de risco**
   - Valida tamanho da posição, stop, exposição e limites configurados.
   - Bloqueia ordens quando há dados inválidos, conexão instável ou limites excedidos.
   - É independente do modelo de IA e tem autoridade final para bloquear.

5. **Persistência**
   - Registra sinais, decisões, versões de estratégia, ordens e resultados.
   - Credenciais ficam em gerenciador de segredos/variáveis de ambiente, nunca no repositório.

6. **Painel**
   - Mostra estado, mercados, períodos, sinais, operações e explicações.
   - Permite pausar o robô e acionar parada de emergência.

## Fluxo

MT5 → ingestão/validação → indicadores e estrutura → estratégias → motor de risco → decisão autorizada → EA/MT5 → confirmação → histórico.

## Indicadores planejados

- Tendência: EMA/SMA e linhas de tendência.
- Fibonacci: retrações e extensões.
- Estrutura: suporte/resistência, topos/fundos, rompimentos, BOS e CHoCH.
- Volume/liquidez: volume disponível, VWAP quando os dados permitirem, varreduras de máximas/mínimas.
- Padrões: candles e figuras gráficas.

Cada indicador deve declarar parâmetros, período, fonte de dados, regras de validade e testes.

## Multi-timeframe

Todos os períodos suportados pelo MT5 poderão ser selecionados. A configuração inicial sugerida separa contexto (D1/H4), estrutura (H1/M30), confirmação (M15/M5) e entrada (M1), mas isso será configurável e validado por estratégia.

## IA

A IA interpreta contexto e explica cenários. Não é usada como única fonte de sinal nem para decisões de execução de baixa latência. Se o serviço de IA estiver indisponível, a política padrão é não abrir novas operações automáticas.

## Portabilidade

A lógica de análise e risco não deve depender de funções exclusivas do MT5. O MT5 será o primeiro adaptador de execução; outros adaptadores poderão ser adicionados futuramente.
