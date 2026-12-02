# Definições Metodológicas e Fórmulas Analíticas

Este documento detalha as fórmulas matemáticas, pressupostos estocásticos e literatura de suporte empregados no **Basquete BR — Atlas Tático**.

---

## 1. Dean Oliver (2004) — Quatro Fatores de Basquetebol

### 1.1 Posse de Bola Estimada (Possessions)
$$\text{Poss} = \text{FGA} + 0.44 \times \text{FTA} - \text{ORB} + \text{TOV}$$
- **Fator 0.44:** Ponderação empírica para lances livres (considerando faltas de 2 e 3 lances, faltas técnicas e cestas e-falta "and-1").

### 1.2 Ritmo Padronizado FIBA 40 Minutos (Pace 40m)
$$\text{Pace} = 40 \times \frac{\text{Poss}}{\text{MP} / 5}$$
Ao contrário da NBA (48 minutos), os jogos FIBA têm duração regulamentar de 40 minutos.

### 1.3 Quatro Fatores (Pesos Empíricos)
1. **Aproveitamento Efetivo (eFG% — Peso ~40%):**
   $$eFG\% = \frac{\text{FGM} + 0.5 \times 3\text{PM}}{\text{FGA}}$$
2. **Taxa de Desperdício de Posse (TOV% — Peso ~25%):**
   $$TOV\% = \frac{\text{TOV}}{\text{FGA} + 0.44 \times \text{FTA} + \text{TOV}}$$
3. **Taxa de Rebote Ofensivo (ORB% — Peso ~20%):**
   $$ORB\% = \frac{\text{ORB}}{\text{ORB} + \text{Opp\_DRB}}$$
4. **Taxa de Lances Livres (FTR — Peso ~15%):**
   $$FTR = \frac{\text{FTA}}{\text{FGA}}$$

### 1.4 Eficiência Ofensiva e Defensiva
- **Offensive Rating (ORtg):** $\text{ORtg} = 100 \times \frac{\text{PTS}}{\text{Poss}}$
- **Defensive Rating (DRtg):** $\text{DRtg} = 100 \times \frac{\text{Opp\_PTS}}{\text{Opp\_Poss}}$
- **Net Rating:** $\text{NetRtg} = \text{ORtg} - \text{DRtg}$

### 1.5 Expectativa Pitagórica de Vitórias (Pythagorean Win Expectancy)
$$\text{ExpWin\%} = \frac{\text{ORtg}^{13.91}}{\text{ORtg}^{13.91} + \text{DRtg}^{13.91}}$$
O expoente $13.91$ foi calibrado por Daryl Morey e Dean Oliver especificamente para a distribuição de pontos no basquete.

---

## 2. Modelagem Estocástica de Markov (Sandholtz & Bornn 2020)

Uma posse de basquete é modelada como um processo estocástico em tempo discreto com estados transitórios $Q$ e absorventes $R$.

### 2.1 Forma Canônica da Matriz de Transição
$$P = \begin{pmatrix} Q & R \\ 0 & I \end{pmatrix}$$
Onde:
- $Q \in \mathbb{R}^{m \times m}$ representa as probabilidades de transição entre estados não-terminais.
- $R \in \mathbb{R}^{m \times k}$ representa as probabilidades de transição para os estados absorventes (cesta 2PT, cesta 3PT, lance livre, turnover, rebote defensivo).

### 2.2 Matriz Fundamental
$$N = (I - Q)^{-1} = I + Q + Q^2 + Q^3 + \dots$$
O elemento $n_{ij}$ da matriz fundamental indica o número médio de vezes que o ataque passa pelo estado transitório $j$ dado que iniciou no estado $i$.

### 2.3 Probabilidades de Absorção e Valor Esperado (EPV)
$$B = N \cdot R$$
$$EPV(S_i) = \sum_{k=1}^5 B_{i, k} \times \text{Recompensa}(A_k)$$

---

## 3. Eficiência Espacial de Kirk Goldsberry (2012, 2019)

### 3.1 Pontos por Arremesso (Points Per Shot — PPS)
$$PPS_{\text{zona}} = \frac{\text{Pontos Marcados}_{\text{zona}}}{\text{Tentativas}_{\text{zona}}}$$

### 3.2 Superávit de Eficiência Espacial (Spatial Efficiency Surplus — SES)
$$SES = PPS_{\text{zona}} - PPS_{\text{benchmark\_liga}}$$
- **Zona Quente (Hot):** $SES \ge +0.10$ pts/arremesso.
- **Zona Neutra (Neutral):** $-0.10 < SES < +0.10$ pts/arremesso.
- **Zona Fria (Cold):** $SES \le -0.10$ pts/arremesso.

---

## 4. Métricas Individuais e Incerteza Amostral

### 4.1 True Shooting Percentage (TS%)
$$TS\% = \frac{\text{PTS}}{2 \times (\text{FGA} + 0.44 \times \text{FTA})}$$

### 4.2 Taxa de Uso de Posse (USG%)
$$USG\% = 100 \times \frac{(\text{FGA} + 0.44 \times \text{FTA} + \text{TOV}) \times (\text{Tm\_MP} / 5)}{\text{MP} \times (\text{Tm\_FGA} + 0.44 \times \text{Tm\_FTA} + \text{Tm\_TOV})}$$

### 4.3 Performance Index Rating Oficial FIBA (PIR)
$$PIR = (\text{PTS} + \text{TRB} + \text{AST} + \text{STL} + \text{BLK} + \text{FR}) - ((\text{FGA} - \text{FGM}) + (\text{FTA} - \text{FTM}) + \text{TOV} + \text{FC})$$

### 4.4 Intervalo de Confiança de Wilson (95%)
$$w = \frac{p + \frac{z^2}{2n} \pm z \sqrt{\frac{p(1-p)}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}}$$
Com $z = 1.96$ para 95% de confiança bicaudal.

---

## 5. Súmula individual por jogo

Quando a fonte publica linhas individuais completas de arremesso, o painel da partida calcula:

- **2P%, 3P% e FT%:** convertidos divididos por tentativas do respectivo tipo.
- **eFG%:** $(2PM + 1.5 \times 3PM) / (2PA + 3PA)$.
- **TS%:** $PTS / [2 \times (FGA + 0.44 \times FTA)]$.
- **3PA/FGA:** tentativas de três divididas por tentativas de quadra.
- **FTA/FGA:** tentativas de lance livre divididas por tentativas de quadra; este é o fator de lances livres dos Four Factors.

Os dados CBI publicados nesta captura permitem pontuação, arremessos de dois e três e lances livres. O feed também preenche rebotes, assistências e turnovers com zero sem confiabilidade; esses três campos são omitidos e tratados como indisponíveis. Não há minutos por atleta. Por isso, não se calculam ORB%, TOV%, posses, pace, ORtg/DRtg por posse, usage%, Game Score ou PIR a partir desta súmula. Apenas dois dos quatro fatores são calculáveis: eFG% e FTA/FGA.

Os totais de uma equipe só são publicados se todas as linhas de atletas participantes tiverem contagens válidas, cada linha fechar com sua pontuação ($PTS = 2 \times 2PM + 3 \times 3PM + FTM$) e a soma dos pontos dos atletas coincidir com o placar oficial. Linhas ausentes, DNPs e denominadores iguais a zero não são transformados em observações ou percentuais zero.

O exportador LNB/NBB contém totais de arremessos de quadra e, em parte dos relatórios, arremessos individuais classificados por período. O snapshot atual não registra o placar total oficial de cada quarto. O painel distingue essas estatísticas parciais de uma súmula individual; o contrato comum está documentado em [GAME_STAT_STANDARD.md](GAME_STAT_STANDARD.md).

### Referências

- Oliver, D. (2004). *Basketball on Paper: Rules and Tools for Performance Analysis*. Potomac Books. Referência para análise por posse e Four Factors.
- Kubatko, J., Oliver, D., Pelton, K., & Rosenbaum, D. T. (2007). [A Starting Point for Analyzing Basketball Statistics](https://doi.org/10.2202/1559-0410.1070). *Journal of Quantitative Analysis in Sports, 3*(3). Referência metodológica para eficiência e comparação por posse.
- NBA Stats. [Frequently Asked Questions](https://www.nba.com/stats/help/faq). Definição operacional de eFG% e visão geral dos Four Factors.
