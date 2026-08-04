# Documento de Requisitos

## Introdução

O FinancasApp é uma aplicação de gestão financeira pessoal com backend Go (Gin) e frontend React 18 + TypeScript + SCSS Modules. O objetivo desta spec é elevar a experiência visual para o nível de SaaS premium — inspirado em Stripe, Vercel, Copilot Money, Monarch Money e Linear — **sem alterar** a identidade visual existente (paleta, tipografia, ícones, animações, tema dark/light).

O redesign cobre seis superfícies: Dashboard, Analytics, Relatório, Transações, Compromissos e Sidebar. Foco em hierarquia visual clara, densidade de informação inteligente, visualizações ricas com Recharts (sem novas libs de gráficos) e leitura eficiente em menos de 3 segundos.

## Glossário

- **KPI_Card**: Card visual que exibe um indicador-chave de performance com valor principal, variação percentual e insight textual.
- **Sparkline**: Mini-gráfico embutido dentro de um card, sem eixos visíveis.
- **Heatmap**: Grade de células coloridas representando intensidade de valores por período (dias/meses).
- **Waterfall_Chart**: Gráfico de barras empilhadas sequenciais mostrando contribuições positivas e negativas ao saldo final.
- **Gauge_Chart**: Gráfico semicircular indicando progresso em relação a uma meta, implementado com RadialBarChart do Recharts.
- **Calendar_View**: Visualização em grade de calendário mensal com marcadores de eventos financeiros.
- **Insight_Card**: Card estrutural estático que exibirá insights textuais automáticos em iteração futura.
- **Sistema_de_Profundidade**: Hierarquia de fundos: `--color-bg-deep` → `--color-bg-base` → `--color-bg-card` → `--color-bg-elevated`, aplicada de forma consistente para gerar percepção de camadas.
- **Dashboard**: Tela principal em `Dashboard.tsx` + `Dashboard.module.scss`.
- **Analytics**: Tela de BI em `AnalyticsDashboard.tsx` + `AnalyticsDashboard.module.scss`.
- **Relatorio**: Tela de relatório anual em `RelatorioPage.tsx` + `RelatorioPage.module.scss`.
- **Transacoes**: Tela de histórico em `TransacoesPage.tsx` + `TransacoesPage.module.scss`.
- **Compromissos**: Tela de dívidas e financiamentos em `CompromissosPage.tsx`.
- **Sidebar**: Componente de navegação lateral em `Sidebar.tsx` + `Sidebar.module.scss`.
- **Design_System**: Conjunto de tokens CSS em `_variables.scss` que NÃO devem ser modificados.
- **SCSS_Module**: Arquivo `.module.scss` vinculado a um componente React específico.
- **Recharts**: Biblioteca de gráficos já instalada (`^2.13.0`) — única lib de gráficos permitida.
- **Grupo_Temporal**: Conjunto de transações agrupadas sob um rótulo de data (Hoje / Ontem / Esta Semana / Este Mês).

---

## Requisitos

### Requisito 1: Sistema de Profundidade Visual (Design System)

**User Story:** Como usuário, quero que os elementos visuais tenham hierarquia clara de profundidade, para que eu possa distinguir intuitivamente o que é background, card comum, card importante e elemento interativo em hover.

#### Critérios de Aceitação

1. THE Sistema_de_Profundidade SHALL aplicar `--color-bg-deep` como cor de fundo da página raiz em todas as telas.
2. THE Sistema_de_Profundidade SHALL aplicar `--color-bg-card` em cards de conteúdo primário e `--color-bg-elevated` em cards secundários/sobrepostos.
3. WHEN um card recebe hover, THE Sistema_de_Profundidade SHALL elevar visualmente o card aplicando `--shadow-card-hover` e uma transição de 0.2s.
4. THE Sistema_de_Profundidade SHALL respeitar todos os tokens CSS existentes em `_variables.scss` sem introduzir novas variáveis de cor base.
5. WHEN o tema é alternado entre dark e light, THE Sistema_de_Profundidade SHALL manter a mesma hierarquia de profundidade utilizando os tokens correspondentes de cada tema.

---

### Requisito 2: Dashboard — KPI Cards com Variação e Insight

**User Story:** Como usuário, quero ver quatro KPI cards no topo do Dashboard com valor principal, variação percentual em relação ao mês anterior e um insight textual, para que eu compreenda minha situação financeira em menos de 3 segundos.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir exatamente 4 KPI_Card na Seção 1: Receita Total, Despesas Totais, Saldo Atual e Taxa de Economia (%).
2. WHEN os dados do período estão disponíveis, THE KPI_Card SHALL exibir o valor principal formatado como moeda com a fonte JetBrains Mono.
3. WHEN a variação versus mês anterior é positiva para receitas ou negativa para despesas, THE KPI_Card SHALL exibir o indicador em `--color-income` com ícone de seta para cima.
4. WHEN a variação versus mês anterior é negativa para receitas ou positiva para despesas, THE KPI_Card SHALL exibir o indicador em `--color-expense` com ícone de seta para baixo.
5. THE KPI_Card SHALL exibir um Sparkline de 7 pontos representando os últimos 7 dias do indicador correspondente.
6. THE KPI_Card SHALL exibir um texto de insight com no máximo 60 caracteres abaixo do valor principal.
7. IF os dados do período estão carregando, THEN THE KPI_Card SHALL exibir o estado skeleton com a animação `shimmer` já definida em `global.scss`.

---

### Requisito 3: Dashboard — Gráfico de Fluxo de Caixa com Alternância de Período

**User Story:** Como usuário, quero um gráfico grande de fluxo de caixa que mostre Receitas, Despesas e Saldo Acumulado com alternância entre 7 dias, 30 dias e 12 meses, para que eu visualize tendências financeiras em diferentes horizontes de tempo.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 2 um AreaChart do Recharts com três séries: receitas (`--color-income`), despesas (`--color-expense`) e saldo acumulado (`--color-balance`).
2. THE Dashboard SHALL exibir botões de alternância de período: 7d, 30d e 12m, acima do gráfico.
3. WHEN o usuário seleciona um período, THE Dashboard SHALL re-renderizar o gráfico com os dados correspondentes sem recarregar a página.
4. THE Dashboard SHALL exibir o gráfico de fluxo de caixa com altura mínima de 280px.
5. THE Dashboard SHALL exibir eixo Y formatado como moeda abreviada (ex: R$2,4k) e eixo X com rótulos de data legíveis conforme o período selecionado.
6. IF não há dados suficientes para o período selecionado, THEN THE Dashboard SHALL exibir uma mensagem inline dentro do card indicando ausência de dados.

---

### Requisito 4: Dashboard — Seção Donut de Categorias e Metas Financeiras

**User Story:** Como usuário, quero ver a distribuição de despesas por categoria e o progresso das minhas metas financeiras lado a lado, para que eu possa avaliar onde estou gastando e se estou dentro das metas em uma única olhada.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 3 um layout de duas colunas: coluna esquerda com PieChart (donut) de categorias de despesa e coluna direita com painel de metas.
2. THE Dashboard SHALL exibir no donut as 6 maiores categorias de despesa do mês atual, agrupando as demais em "Outros".
3. THE Dashboard SHALL exibir legenda do donut com nome da categoria, percentual e valor total.
4. THE Dashboard SHALL exibir no painel de metas cada GoalProgress como um Gauge_Chart semicircular usando RadialBarChart do Recharts.
5. WHEN o percentual de uma meta atingir entre 80% e 99%, THE Dashboard SHALL colorir o Gauge_Chart em amarelo (`#F59E0B`).
6. WHEN o percentual de uma meta atingir ou ultrapassar 100%, THE Dashboard SHALL colorir o Gauge_Chart em `--color-expense` e exibir badge "Excedida".
7. IF não há metas configuradas, THEN THE Dashboard SHALL exibir um CTA para criar a primeira meta na tela de Analytics.

---

### Requisito 5: Dashboard — Heatmap Financeiro, Waterfall Chart e Calendar View

**User Story:** Como usuário, quero visualizar padrões de gasto por dia no heatmap, o fluxo Receita→Despesas→Saldo no waterfall e os eventos financeiros do mês no calendário, para que eu identifique padrões sazonais e me prepare para compromissos futuros.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 4 três visualizações em linha: Heatmap, Waterfall_Chart e Calendar_View.
2. THE Dashboard SHALL implementar o Heatmap como uma grade de células SVG ou divs coloridos representando intensidade de gastos por dia (últimos 90 dias), usando escala de opacidade do `--color-expense`.
3. THE Dashboard SHALL implementar o Waterfall_Chart usando BarChart do Recharts com três barras sequenciais: Receita Total (verde), Despesas Totais (vermelho) e Saldo Final (azul/verde conforme positivo/negativo).
4. THE Dashboard SHALL implementar o Calendar_View como grade mensal (7 colunas × 5-6 linhas) com marcadores de ícones para: pagamentos agendados, salários, maiores gastos e vencimentos de compromissos.
5. THE Calendar_View SHALL destacar o dia atual com borda em `--color-accent`.
6. IF um dia no Calendar_View tem múltiplos eventos, THEN THE Calendar_View SHALL exibir o número de eventos adicionais como badge numérico.

---

### Requisito 6: Dashboard — Bloco de Insights Inteligentes

**User Story:** Como usuário, quero ver um bloco de insights financeiros estruturado visualmente, para que eu possa consumir análises automáticas do meu comportamento financeiro rapidamente.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 5 um Insight_Card com layout de grid de 2 a 4 mini-cards de insight.
2. THE Insight_Card SHALL exibir cada insight com: ícone Lucide, texto descritivo de até 80 caracteres, valor destaque e indicador direcional (positivo/negativo).
3. THE Insight_Card SHALL incluir exemplos de insights computados a partir dos dados existentes: "Maior categoria do mês", "Economia vs mês anterior", "Dias até próximo compromisso" e "Categoria com maior crescimento".
4. THE Insight_Card SHALL usar `--color-bg-elevated` como fundo para se destacar do card pai.
5. THE Insight_Card SHALL exibir um badge "IA" visualmente desabilitado (opacidade 0.4) para indicar expansão futura, sem funcionalidade implementada.

---

### Requisito 7: Dashboard — Transações Agrupadas por Data

**User Story:** Como usuário, quero ver as últimas transações agrupadas por Hoje, Ontem, Esta Semana e Este Mês, com ícone, categoria, conta, data, valor e cor indicativa, para que eu leia rapidamente o que aconteceu em cada período.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 6 as últimas transações organizadas em Grupo_Temporal com cabeçalho de rótulo e totalizador do grupo.
2. THE Dashboard SHALL classificar cada transação em exatamente um Grupo_Temporal na ordem: Hoje → Ontem → Esta Semana → Este Mês.
3. WHEN uma transação é do tipo `income`, THE Dashboard SHALL exibir o valor em `--color-income` com prefixo `+`.
4. WHEN uma transação é do tipo `expense`, THE Dashboard SHALL exibir o valor em `--color-expense` com prefixo `-`.
5. THE Dashboard SHALL exibir por item de transação: ícone da categoria (Lucide), nome da transação, categoria, nome da conta/carteira, data formatada e valor.
6. THE Dashboard SHALL limitar a exibição a no máximo 20 transações recentes, com link "Ver todas" que navega para a tela Transacoes.
7. IF não há transações no período, THEN THE Dashboard SHALL exibir estado vazio com ilustração e CTA para adicionar transação.

---

### Requisito 8: Dashboard — Card Lateral de Próximos Compromissos

**User Story:** Como usuário, quero ver um card lateral com os próximos compromissos a vencer, incluindo valor da parcela, dias restantes e botão rápido de ação, para que eu não perca vencimentos importantes.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir na Seção 7 um card de "Próximos Compromissos" listando até 3 compromissos com vencimento mais próximo com status `active`.
2. THE Dashboard SHALL exibir por item: nome do compromisso, valor da parcela, dias restantes até o vencimento e progresso de parcelas pagas.
3. WHEN o vencimento de um compromisso está a 3 dias ou menos, THE Dashboard SHALL exibir o indicador de dias em `--color-expense` com ícone de alerta.
4. THE Dashboard SHALL exibir um botão rápido "Pagar parcela" que aciona o mesmo endpoint da tela de Compromissos sem navegação de página.
5. IF não há compromissos ativos, THEN THE Dashboard SHALL ocultar a Seção 7 completamente.

---

### Requisito 9: Analytics — Painel BI sem Espaços Vazios

**User Story:** Como usuário, quero que a tela de Analytics utilize 100% da área disponível com gráficos bem distribuídos e sem áreas vazias, para que eu tenha máxima densidade de informação financeira em uma única tela.

#### Critérios de Aceitação

1. THE Analytics SHALL organizar todos os gráficos em grid CSS com colunas responsivas sem células vazias visíveis.
2. THE Analytics SHALL exibir os seguintes gráficos usando exclusivamente Recharts: BarChart de Receitas vs Despesas, PieChart de categorias, AreaChart de fluxo mensal, LineChart de saldo acumulado, BarChart de comparativo mensal, lista de Top Categorias, lista de Top 5 Despesas, lista de Top 5 Receitas, Gauge_Chart de economia e Heatmap de intensidade mensal.
3. THE Analytics SHALL exibir um Waterfall_Chart mostrando a composição do saldo do mês atual.
4. THE Analytics SHALL exibir um gráfico de distribuição percentual (donut) de receitas por categoria.
5. WHEN o período selecionado não contém dados, THE Analytics SHALL exibir mensagem inline no card afetado sem colapsar o grid.
6. THE Analytics SHALL manter o seletor de período (7d / 30d / 3m / 6m / 12m) no header da página, afetando todos os gráficos de forma sincronizada.

---

### Requisito 10: Analytics — Indicadores de Resumo no Topo

**User Story:** Como usuário, quero ver os principais KPIs do período selecionado no topo da tela de Analytics antes de explorar os gráficos detalhados, para que eu tenha contexto imediato antes de mergulhar nas análises.

#### Critérios de Aceitação

1. THE Analytics SHALL exibir no topo da página uma faixa de KPI_Card com: Receita Total, Despesa Total, Saldo Líquido, Taxa de Poupança, Maior Categoria de Despesa e Média Mensal de Despesas.
2. THE KPI_Card na tela de Analytics SHALL ter altura menor (compacto) que os cards do Dashboard para não consumir espaço excessivo.
3. WHEN a taxa de poupança for maior que zero, THE Analytics SHALL colorir o indicador correspondente em `--color-income`.
4. WHEN a taxa de poupança for igual ou menor que zero, THE Analytics SHALL colorir o indicador em `--color-expense`.
5. THE Analytics SHALL exibir a projeção financeira do próximo mês no mesmo card já existente de `ProjectionCard`, mantendo sua lógica atual intacta.

---

### Requisito 11: Relatório — Painel Executivo Anual

**User Story:** Como usuário, quero um painel executivo do relatório anual com indicadores de destaque, ranking de categorias, comparativo mês a mês e gráficos ricos, para que eu tenha uma visão consolidada e profissional do meu ano financeiro.

#### Critérios de Aceitação

1. THE Relatorio SHALL exibir um painel de destaque com: Resumo do Ano (saldo total), Melhor Mês, Pior Mês, Receita Média Mensal, Despesa Média Mensal, Maior Gasto Individual, Maior Receita Individual, Economia Anual e Taxa de Poupança Anual.
2. THE Relatorio SHALL exibir cada KPI do painel de destaque como KPI_Card com ícone Lucide, rótulo, valor e cor indicativa.
3. THE Relatorio SHALL exibir o gráfico de evolução anual como BarChart com Receitas e Despesas agrupadas por mês, mantendo a implementação existente.
4. THE Relatorio SHALL exibir uma tabela de detalhamento mensal com colunas: Mês, Receitas, Despesas, Saldo e Variação vs mês anterior.
5. THE Relatorio SHALL exibir na coluna "Variação" da tabela o valor percentual colorido: verde para positivo, vermelho para negativo.
6. THE Relatorio SHALL exibir um ranking visual de categorias de despesa com barra de progresso proporcional, posição (#1, #2...), total gasto e percentual.
7. THE Relatorio SHALL exibir um gráfico de barras horizontal (BarChart do Recharts com `layout="vertical"`) para comparativo mensal de saldo.
8. THE Relatorio SHALL manter o botão "Exportar PDF" e o seletor de ano já existentes, sem alterar a lógica de geração do PDF.
9. IF o ano selecionado não tem dados, THEN THE Relatorio SHALL exibir o estado vazio existente sem renderizar nenhum gráfico ou card de KPI.

---

### Requisito 12: Transações — Agrupamento por Data e Filtros Rápidos

**User Story:** Como usuário, quero ver as transações agrupadas por data com filtros rápidos por categoria, conta, forma de pagamento e tipo, para que eu encontre rapidamente qualquer transação e tenha uma leitura clara do histórico.

#### Critérios de Aceitação

1. THE Transacoes SHALL agrupar todas as transações exibidas em Grupo_Temporal com os rótulos: Hoje, Ontem, Esta Semana, Este Mês e mês/ano para datas mais antigas.
2. THE Transacoes SHALL exibir no cabeçalho de cada Grupo_Temporal o rótulo de data e o total de entradas e saídas do grupo como mini-resumo.
3. THE Transacoes SHALL exibir por item de transação: ícone da categoria, nome da transação, nome da categoria, conta/carteira associada, data e hora, valor e badge de tipo (Receita/Despesa).
4. THE Transacoes SHALL exibir filtros rápidos em chips horizontais roláveis: categorias disponíveis, tipo (Receita/Despesa), período e valor (faixa de R$).
5. WHEN um filtro rápido é selecionado, THE Transacoes SHALL atualizar a lista imediatamente sem recarregar a página.
6. WHEN nenhuma transação corresponde aos filtros aplicados, THE Transacoes SHALL exibir estado vazio com botão para limpar filtros.
7. THE Transacoes SHALL manter a paginação existente e o painel de filtros avançados, apenas adicionando os chips de filtro rápido acima da lista.

---

### Requisito 13: Compromissos — Cards Redesenhados

**User Story:** Como usuário, quero que os cards de compromissos sejam mais espaçosos, com todas as informações relevantes organizadas hierarquicamente e botões de ação claramente distinguíveis, para que eu gerencie dívidas e financiamentos com mais clareza e menos esforço.

#### Critérios de Aceitação

1. THE Compromissos SHALL exibir cada compromisso em um card com as seguintes seções visualmente separadas: cabeçalho (nome, tipo, status), métricas financeiras (valor parcela, saldo restante, valor total), progresso (barra + parcelas pagas/restantes + %) e rodapé de ações.
2. THE Compromissos SHALL exibir a barra de progresso com altura mínima de 10px, bordas arredondadas e cor variável conforme percentual: menor que 30% em `--color-expense`, entre 30% e 59% em `#F59E0B`, entre 60% e 99% em `--color-accent-light` e 100% em `--color-income`.
3. THE Compromissos SHALL exibir o "Próximo vencimento" calculado como `start_date` + (`paid_installments` * 30 dias) com rótulo de dias restantes.
4. WHEN o próximo vencimento está a 7 dias ou menos, THE Compromissos SHALL exibir o rótulo de dias restantes em `--color-expense` com ícone de alerta.
5. THE Compromissos SHALL exibir os 4 KPI_Card de resumo no topo: Dívida Total, Custo Mensal, Em Andamento e Quitados — mantendo lógica atual com ajuste de espaçamento.
6. THE Compromissos SHALL exibir os botões "Pagar parcela", "Editar" e "Ver detalhes" no rodapé de cada card com espaçamento mínimo de 8px entre eles.
7. IF o compromisso está com status `completed`, THEN THE Compromissos SHALL exibir o card com opacidade reduzida (0.7) e substituir os botões de ação por banner "Dívida quitada".

---

### Requisito 14: Sidebar — Estrutura Premium e Suporte a Versão Recolhida

**User Story:** Como usuário, quero que a sidebar tenha melhor separação visual entre as zonas de navegação, carteira e usuário, com largura ligeiramente reduzida e suporte a colapso futuro, para que a navegação seja mais limpa e que haja mais espaço para o conteúdo principal.

#### Critérios de Aceitação

1. THE Sidebar SHALL ter largura máxima de 220px (reduzida dos atuais 240px) no estado expandido.
2. THE Sidebar SHALL separar visualmente as três zonas com divisores `border-top: 1px solid var(--color-border)`: Zona de Navegação, Zona de Carteira (WalletWidget) e Zona de Usuário (toggle de tema + rodapé).
3. THE Sidebar SHALL aplicar `--color-bg-sidebar` como fundo e uma borda direita sutil `border-right: 1px solid var(--color-border)`.
4. WHEN um item de navegação está ativo, THE Sidebar SHALL exibir um indicador visual de seleção com `background: var(--color-accent-dim)` e borda esquerda de 3px em `--color-accent`.
5. THE Sidebar SHALL incluir a estrutura de dados e CSS necessários para suportar um estado "collapsed" (apenas ícones, sem rótulos de texto) mesmo que o toggle não seja implementado neste ciclo.
6. WHERE o viewport é menor que 768px, THE Sidebar SHALL continuar usando o comportamento mobile (overlay + hamburger) já existente.

---

### Requisito 15: Grid e Espaçamento Global

**User Story:** Como usuário, quero que todas as telas tenham grid consistente com espaçamento uniforme e sem áreas vazias, para que a experiência visual seja coesa e profissional em toda a aplicação.

#### Critérios de Aceitação

1. THE Sistema_de_Profundidade SHALL aplicar padding interno de 32px nas páginas em viewport ≥ 1024px e 16px em viewport < 768px.
2. THE Sistema_de_Profundidade SHALL usar gap de 20px entre cards principais e 12px entre sub-elementos dentro de cards.
3. THE Sistema_de_Profundidade SHALL usar grid CSS com `repeat(auto-fill, minmax(X, 1fr))` para layouts de cards responsivos, onde X é definido por tela.
4. THE Sistema_de_Profundidade SHALL garantir que nenhum card de gráfico tenha altura menor que 180px nem maior que 420px sem scroll interno.
5. WHEN o viewport é redimensionado, THE Sistema_de_Profundidade SHALL reajustar o grid CSS sem sobreposição de elementos ou overflow horizontal.

---

### Requisito 16: Visualizações — Catálogo de Tipos de Gráfico

**User Story:** Como usuário, quero que todos os tipos de visualização definidos no redesign sejam implementados usando exclusivamente o Recharts já instalado, para que a experiência visual seja rica sem introduzir dependências novas.

#### Critérios de Aceitação

1. THE Sistema_de_Profundidade SHALL implementar todos os gráficos usando exclusivamente componentes do Recharts `^2.13.0` sem adicionar novas dependências de visualização.
2. THE Sistema_de_Profundidade SHALL implementar os seguintes tipos via Recharts: LineChart, AreaChart, BarChart (vertical), BarChart (horizontal com `layout="vertical"`), PieChart (donut), RadialBarChart (gauge), composição de BarChart para Waterfall e ScatterChart para Heatmap ou grade de divs coloridos.
3. THE Sistema_de_Profundidade SHALL aplicar em todos os gráficos: fundo transparente, grid com `rgba(255,255,255,0.04)`, ticks em `#8888AA` e tooltips com `background: var(--color-bg-modal)`.
4. THE Sistema_de_Profundidade SHALL aplicar gradiente de preenchimento (`linearGradient`) em todos os AreaChart já existentes e nos novos.
5. WHEN um gráfico está em estado de loading, THE Sistema_de_Profundidade SHALL exibir skeleton com a classe global `.skeleton` sem quebrar o layout do card.

---

### Requisito 17: UX — Hierarquia Visual e Leitura Rápida

**User Story:** Como usuário, quero que as informações mais importantes sejam visíveis acima da dobra e que a hierarquia visual guie meu olhar naturalmente para os dados prioritários, para que eu obtenha insights financeiros em menos de 3 segundos por tela.

#### Critérios de Aceitação

1. THE Dashboard SHALL posicionar os KPI_Card da Seção 1 acima da dobra (sem scroll necessário) em viewport ≥ 1280px.
2. THE Sistema_de_Profundidade SHALL usar tamanho de fonte 1.75rem–2.25rem para valores principais de KPI, 0.75rem–0.8rem para rótulos e 0.85rem–0.9rem para valores secundários.
3. THE Sistema_de_Profundidade SHALL evitar exibir mais de 6 itens em listas sem paginação ou "Ver mais".
4. THE Sistema_de_Profundidade SHALL usar `font-weight: 800` ou `700` para valores monetários principais e `font-weight: 500` ou `400` para textos de suporte.
5. THE Sistema_de_Profundidade SHALL manter todos os tokens de animação existentes (`fadeIn`, `shimmer`, `slideUp`) sem adicionar animações novas que causem jank visual.
6. THE Sistema_de_Profundidade SHALL NÃO alterar: paleta de cores, fontes, ícones Lucide, lógica de toggle de tema, tokens CSS existentes em `_variables.scss`, identidade do logo e comportamento de qualquer endpoint de API existente.

---

### Requisito 18: Indicadores Transversais de Status Financeiro

**User Story:** Como usuário, quero ver indicadores contextuais em todas as telas (saldo médio, maior gasto, meta atingida, dias restantes, categorias em alta/queda), para que eu tenha sempre uma visão de status financeiro sem precisar navegar entre telas.

#### Critérios de Aceitação

1. THE Dashboard SHALL exibir no KPI_Card de Taxa de Economia um indicador textual derivado: "Acima da meta" ou "Abaixo da meta" se houver uma GoalProgress de poupança configurada.
2. THE Transacoes SHALL exibir no cabeçalho da seção uma faixa de mini-indicadores: total de receitas do período, total de despesas do período, saldo do período e contagem de transações.
3. THE Analytics SHALL exibir na lista de Top Categorias de Despesa um indicador de variação percentual (↑ alta / ↓ queda) comparando com o período anterior.
4. THE Compromissos SHALL exibir no cabeçalho da página um alerta contextual indicando o número de compromissos com vencimento nos próximos 7 dias.
5. THE Relatorio SHALL exibir no painel de destaque um indicador de "Meses Positivos" e "Meses Negativos" com visualização proporcional (ex: 8 de 12 positivos).
6. WHEN um indicador de variação é calculado mas os dados do período anterior são ausentes, THE Sistema_de_Profundidade SHALL exibir "—" no lugar do indicador sem erro de runtime.

---

### Requisito 19: Não-Requisitos (Preservação da Identidade Visual)

**User Story:** Como desenvolvedor, quero garantir que o redesign não altere nenhum elemento da identidade visual existente, para que a consistência da marca seja preservada durante e após o redesign.

#### Critérios de Aceitação

1. THE Sistema_de_Profundidade SHALL NÃO modificar nenhum valor em `frontend/src/styles/_variables.scss`.
2. THE Sistema_de_Profundidade SHALL NÃO adicionar novas libs de gráficos além do Recharts já instalado.
3. THE Sistema_de_Profundidade SHALL NÃO alterar nenhuma rota, handler ou model do backend Go.
4. THE Sistema_de_Profundidade SHALL NÃO remover ou alterar a paleta de cores: `#820AD1`, `#00C2AA`, `#E84D3D`, `#3B82F6`.
5. THE Sistema_de_Profundidade SHALL NÃO substituir a família de fontes Inter/Plus Jakarta Sans (primária) ou JetBrains Mono (mono).
6. THE Sistema_de_Profundidade SHALL NÃO substituir os ícones Lucide React por outra biblioteca de ícones.
7. THE Sistema_de_Profundidade SHALL NÃO remover o suporte a tema dark/light nem alterar o mecanismo de toggle existente em `useTheme`.
8. THE Sistema_de_Profundidade SHALL NÃO alterar os border-radius padrão: 8px, 12px, 16px, 20px, 28px.
