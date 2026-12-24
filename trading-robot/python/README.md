# Nucleo Python de analise

Este pacote e a primeira implementacao executavel do robo. Usa somente a biblioteca padrao do Python, sem APIs pagas, corretoras, banco de dados ou conexoes externas.

## Requisitos

- Python 3.11 ou superior.

## Executar testes

No terminal, entre nesta pasta (`trading-robot/python`) e execute:

```bash
python -m unittest discover -s tests -v
```

## Indicadores incluidos

- SMA: media movel simples.
- EMA: media movel exponencial.
- RSI: indice de forca relativa com suavizacao de Wilder.
- ATR: amplitude media verdadeira com suavizacao de Wilder.
- Fibonacci: niveis de retracao para movimentos de alta ou baixa ja identificados.
- Pivos: topos e fundos locais confirmados, com separacao de suportes e resistencias potenciais.
- Travas de risco: bloqueio por conta real, desconexao, dados invalidos, perda diaria, quantidade de posicoes, exposicao e stop/alvo incoerentes.

O modulo de risco apenas avalia uma proposta; nao envia ordens. O padrao `demo_only=True` bloqueia contas reais.

Os pivos so sao considerados confirmados depois das barras posteriores configuradas (`right`). Isso evita usar um topo/fundo antes de ele poder ser conhecido no mercado real.

## Limites desta etapa

- Nao conecta ao MetaTrader 5.
- Nao recebe dados ao vivo.
- Nao gera recomendacao de compra/venda.
- Nao envia, altera ou fecha ordens.
- Nao usa IA externa.

Os calculos recebem series numericas fornecidas pelos testes ou por modulos futuros. A integracao com dados de mercado sera implementada e validada separadamente, mantendo o modo demo como requisito.
