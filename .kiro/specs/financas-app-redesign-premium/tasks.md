# Plano de Implementação: FinancasApp Redesign Premium

## Visão Geral

Refatoração incremental tela a tela, do menor para o maior risco. Cada fase mantém o app funcional e compilando antes de avançar para a próxima. A implementação segue a ordem de prioridade definida no design: Sidebar → Compromissos/Relatório → Novos componentes isolados → TransacoesPage → Dashboard completo.

---

## Tarefas

### Fase 1 — Zero Risco: Sidebar e Utilitários CSS

- [x] 1. Refatorar Sidebar e estilos globais
  - [x] 1.1 Atualizar `frontend/src/components/Sidebar/Sidebar.module.scss`
    - Reduzir `$sidebar-width` para `220px` como override local (não alterar `_variables.scss`)
    - Adicionar classes `.zone` com `border-top: 1px solid var(--color-border)` para separar as 3 zonas (Nav, Carteira, Usuário)
    - Atualizar `.navItem.active` com `background: var(--color-accent-dim)` e `border-left: 3px solid var(--color-accent)`
    - Adicionar classe `.collapsed` (apenas CSS estrutural, sem toggle funcional)
    - _Requisitos: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [x] 1.2 Atualizar `frontend/src/components/Sidebar/Sidebar.tsx`
    - Adicionar elemento `<div className={styles.zone}>` ao redor de cada zona (nav, carteira, usuário)
    - Garantir que o item ativo aplique `styles.active` corretamente
    - _Requisitos: 14.2, 14.4_

  - [x] 1.3 Adicionar utilitários em `frontend/src/styles/global.scss`
    - Adicionar classe `.chip` para chips de filtro horizontal (padding: 6px 12px, border-radius: 20px, border: 1px solid var(--color-border), cursor: pointer)
    - Adicionar classe `.chip.active` com `background: var(--color-accent-dim); border-color: var(--color-accent)`
    - Adicionar classe `.section-label` com `font-size: 0.68rem; text-transform: uppercase; font-weight: 700; color: var(--color-text-muted); letter-spacing: 0.08em`
    - _Requisitos: 1.4, 12.4, 15.2_

- [x] 2. Checkpoint — Fase 1 concluída
  - Verificar que o app compila sem erros (`npm run build` no frontend)
  - Confirmar que a Sidebar renderiza com 220px de largura, zonas separadas e item ativo com indicador esquerdo
  - Confirmar que as classes `.chip` e `.section-label` estão disponíveis no bundle
  - Garantir que todos os testes existentes passam, perguntar ao usuário se houver dúvidas

---

### Fase 2 — Baixo Risco: CompromissosPage e RelatorioPage

- [x] 3. Refatorar CompromissosPage
  - [x] 3.1 Criar `frontend/src/pages/CompromissosPage.module.scss`
    - Migrar estilos inline existentes para classes SCSS
    - Criar `.cardHeader`, `.cardMetrics`, `.cardProgress`, `.cardActions` para as seções do card
    - Criar `.alertBanner` para alerta contextual no header (cor `--color-expense`, ícone AlertTriangle)
    - Criar `.progressBar` com height: 10px, border-radius, cor variável por percentual
    - _Requisitos: 13.1, 13.2, 13.5_

  - [x] 3.2 Atualizar `frontend/src/pages/CompromissosPage.tsx`
    - Importar `CompromissosPage.module.scss` e aplicar as novas classes
    - Adicionar função `calcNextDue(c: Commitment): Date` — `start_date + (paid_installments * 30 * 86400000ms)`
    - Adicionar função `daysUntilDue(c: Commitment): number` — diferença em dias entre `calcNextDue` e hoje
    - Adicionar alerta contextual no header: contar compromissos com `daysUntilDue <= 7` e exibir `alertBanner`
    - Exibir "Próximo vencimento" em cada card com `daysUntilDue` — colorir em `--color-expense` quando ≤ 7 dias
    - Aplicar opacidade 0.7 e substituir botões por banner "Dívida quitada" quando `status === 'completed'`
    - _Requisitos: 13.1, 13.2, 13.3, 13.4, 13.6, 13.7, 18.4_

- [x] 4. Refatorar RelatorioPage
  - [x] 4.1 Atualizar `frontend/src/pages/RelatorioPage.module.scss`
    - Expandir `.kpiGrid` para `grid-template-columns: repeat(auto-fill, minmax(180px, 1fr))`
    - Adicionar `.twoCol` com `display: grid; grid-template-columns: 1fr 1fr; gap: 20px`
    - Adicionar `.rankingBar` com height: 8px, border-radius, fundo `--color-bg-elevated`
    - _Requisitos: 11.1, 11.2, 15.3_

  - [x] 4.2 Atualizar `frontend/src/pages/RelatorioPage.tsx` — KPIs e tabela
    - Adicionar os 4 novos KPI cards ao `kpiGrid`: Maior Gasto Individual, Maior Receita Individual, Economia Anual, Melhor Mês, Pior Mês (computados sobre `report`)
    - Adicionar coluna "Variação %" na tabela mensal: calcular `((saldo_atual - saldo_anterior) / Math.abs(saldo_anterior)) * 100`, colorir verde/vermelho
    - Adicionar indicador visual de "Meses Positivos / Meses Negativos" (ex: "8 de 12 positivos")
    - _Requisitos: 11.1, 11.2, 11.4, 11.5, 18.5_

  - [x] 4.3 Atualizar `frontend/src/pages/RelatorioPage.tsx` — gráficos e ranking
    - Adicionar `BarChart` horizontal (`layout="vertical"`) para comparativo de saldo mensal — `dataKey="balance"`, `Cell` verde/vermelho, altura 220px
    - Substituir lista plana de categorias por ranking visual com barra de progresso proporcional, posição (#1, #2...) e percentual
    - Preservar: `exportPDF`, seletor de ano, loading state, estado vazio, `BarChart` de evolução existente
    - _Requisitos: 11.3, 11.6, 11.7, 11.8, 11.9_

- [~] 5. Checkpoint — Fase 2 concluída
  - Verificar que o app compila e as telas Compromissos e Relatório renderizam sem erros
  - Confirmar cálculo de `calcNextDue` e alerta de vencimentos próximos
  - Confirmar novos KPI cards e coluna variação na tabela do Relatório
  - Garantir que todos os testes existentes passam, perguntar ao usuário se houver dúvidas

---

### Fase 3 — Risco Médio: Novos Componentes Isolados

- [x] 6. Criar funções utilitárias puras
  - [x] 6.1 Criar `frontend/src/utils/financialCalculations.ts`
    - Exportar `calcNextDue(c: Commitment): Date`
    - Exportar `daysUntilDue(c: Commitment): number`
    - Exportar `calcSparkline(transactions: Transaction[], type: 'income' | 'expense' | 'balance'): number[]` — últimos 7 dias por data ISO
    - Exportar `calcPeriodVariation(overview: AnalyticsOverview | null, type: 'income' | 'expense'): { change: number; direction: 'up' | 'down' | 'stable' }`
    - Exportar `getTemporalLabel(dateStr: string): string` — retorna 'Hoje' | 'Ontem' | 'Esta Semana' | 'Este Mês' | 'Mmm YYYY'
    - Exportar `groupTransactions(transactions: Transaction[]): TransactionGroupItem[]`
    - Todos os cálculos devem usar apenas `Date` nativo, sem `date-fns`
    - _Requisitos: 2.5, 6.3, 7.2, 8.1, 12.1, 13.3_

- [x] 7. Criar componente KpiCard
  - [x] 7.1 Criar `frontend/src/components/Dashboard/KpiCard.tsx`
    - Props: `label`, `value`, `change`, `changeType: 'income' | 'expense' | 'neutral'`, `sparkline: number[]`, `insight`, `isLoading?`, `icon`
    - Renderizar sparkline com `LineChart` de dimensões fixas `width={64} height={24}` sem `ResponsiveContainer`, `dot={false}`, sem eixos nem grid
    - Colorir variação: `--color-income` quando change positivo para income ou change negativo para expense; `--color-expense` caso contrário
    - Ícone de tendência: `TrendingUp` ou `TrendingDown` do lucide-react conforme sinal do `change`
    - Estado loading: skeleton com 3 barras simulando label + value + sparkline usando classe `.skeleton`
    - _Requisitos: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [x] 7.2 Criar `frontend/src/components/Dashboard/KpiCard.module.scss`
    - Fundo `--color-bg-card`, border-radius 16px, padding 20px, `--shadow-card`
    - Hover: `--shadow-card-hover` + `transform: translateY(-1px)` com `$transition-base`
    - Valor principal: `font-size: 2rem; font-weight: 800; font-family: var(--font-mono)`
    - Insight: `font-size: 0.72rem; color: var(--color-text-muted)`
    - _Requisitos: 1.2, 1.3, 17.2, 17.4_

- [x] 8. Criar componente WaterfallChart
  - [x] 8.1 Criar `frontend/src/components/Dashboard/WaterfallChart.tsx`
    - Props: `income: number`, `expenses: number`, `balance: number`
    - Implementar com `BarChart` do Recharts — 2 `Bar` empilhadas com `stackId="wf"`
    - Barra invisível: `dataKey="invisible"` `fill="transparent"`
    - Barra visível: `dataKey="visible"` com `Cell` colorindo cada barra (income=`#00C2AA`, expense=`#E84D3D`, balance=azul/vermelho)
    - Eixo Y com `tickFormatter={v => 'R$' + (v/1000).toFixed(0) + 'k'}`, altura 180px, `radius={[4, 4, 0, 0]}`
    - _Requisitos: 5.3, 9.3, 16.2_

- [x] 9. Criar componente AnalyticsKpiStrip
  - [x] 9.1 Criar `frontend/src/components/Analytics/AnalyticsKpiStrip.tsx`
    - Props: `overview: AnalyticsOverview`, `isLoading: boolean`
    - Calcular os 6 KPIs: Receita Total, Despesa Total, Saldo Líquido, Taxa de Poupança (%), Maior Categoria, Média Mensal de Despesas
    - Colorir Taxa de Poupança: `--color-income` se > 0, `--color-expense` se ≤ 0
    - Layout: `display: flex; gap: 12px; overflow-x: auto` — cada mini-card com `flex: 0 0 auto; min-width: 140px`
    - Estado loading: 6 skeletons com `animationDelay` escalonado
    - _Requisitos: 10.1, 10.2, 10.3, 10.4_

  - [x] 9.2 Criar `frontend/src/components/Analytics/AnalyticsKpiStrip.module.scss`
    - Mini-card: `padding: 10px 14px`, font-size valor `1.1rem`, `font-weight: 700`, `font-family: mono`
    - Fundo `--color-bg-card`, border-radius 12px, `--shadow-card`
    - _Requisitos: 10.2, 17.2_

- [x] 10. Criar componente TopItemsList
  - [x] 10.1 Criar `frontend/src/components/Analytics/TopItemsList.tsx`
    - Props: `items: TopItem[]`, `title: string`, `isLoading?: boolean`
    - Interface `TopItem`: `title`, `category`, `amount`, `change`, `trend: 'up'|'down'|'stable'`, `type: 'income'|'expense'`
    - Barra de progresso proporcional ao maior valor da lista
    - Indicador ↑/↓ colorido: alta em despesas = `--color-expense`; queda em despesas = `--color-income` (e vice-versa para receitas)
    - `max-height: 280px; overflow-y: auto` para listas longas
    - _Requisitos: 9.2, 18.3_

  - [x] 10.2 Criar `frontend/src/components/Analytics/TopItemsList.module.scss`
    - Fundo `--color-bg-card`, border-radius 16px, padding 20px
    - Item: padding 10px 0, border-bottom `1px solid var(--color-border)`
    - _Requisitos: 1.2, 9.2_

- [x] 11. Integrar novos componentes no AnalyticsDashboard
  - [x] 11.1 Atualizar `frontend/src/components/Analytics/AnalyticsDashboard.module.scss`
    - Atualizar `.grid` para `grid-template-columns: repeat(3, 1fr)`
    - Adicionar classes `.span1`, `.span2`, `.span3` (preservar `.spanFull` existente)
    - _Requisitos: 9.1, 15.1_

  - [x] 11.2 Atualizar `frontend/src/components/Analytics/AnalyticsDashboard.tsx`
    - Importar e renderizar `AnalyticsKpiStrip` no topo (antes do grid existente), passando `overview.data` e `isLoading`
    - Importar e renderizar `TopItemsList` ×2 (Top 5 Despesas, Top 5 Receitas) como novos cards no grid — computar `TopItem[]` a partir de `overview.data.month_comparison`
    - Importar e renderizar `WaterfallChart` com dados de `monthly_evolution[último mês]`
    - Adicionar donut de receitas por categoria (novo `PieChart` do Recharts) com mesmo padrão do CategoryDonut
    - Aplicar classes `.span1`, `.span2`, `.span3` nos cards existentes e novos para preencher o grid sem células vazias
    - Preservar: todo código de `ProjectionCard`, `AttentionList`, `ComparisonTable`, `GoalProgressPanel`, seletor de período, botão PDF
    - _Requisitos: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.1, 10.5_

- [~] 12. Checkpoint — Fase 3 concluída
  - Verificar que o app compila e a tela Analytics renderiza com KPI strip + novos cards
  - Confirmar que não há células vazias visíveis no grid do Analytics
  - Garantir que todos os testes existentes passam, perguntar ao usuário se houver dúvidas

---

### Fase 4 — Risco Médio: TransactionGroup e TransacoesPage

- [x] 13. Criar componente TransactionGroup
  - [x] 13.1 Criar `frontend/src/components/Dashboard/TransactionGroup.tsx`
    - Props: `transactions: Transaction[]`, `onEdit?`, `onDelete?`, `onAddClick?`, `onViewAll?`, `maxItems?: number` (default 20)
    - Usar `groupTransactions` de `financialCalculations.ts` para agrupar as transações
    - Cabeçalho de grupo: rótulo em `--color-text-muted` + mini-badges com total de entradas e saídas do grupo
    - Por item: ícone da categoria (`CATEGORY_ICON_MAP: Record<string, LucideIcon>`), nome, categoria, conta/carteira, data, valor colorido com `+`/`-`
    - Valores: `+R$ X,XX` em `--color-income` / `-R$ X,XX` em `--color-expense`
    - Link "Ver todas" invoca `onViewAll`
    - Estado vazio: ilustração + CTA para adicionar transação
    - _Requisitos: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [x] 13.2 Criar `frontend/src/components/Dashboard/TransactionGroup.module.scss`
    - Cabeçalho do grupo: `font-size: 0.68rem; text-transform: uppercase; font-weight: 700; color: var(--color-text-muted)`
    - Item: padding 12px 0, `border-bottom: 1px solid var(--color-border)`, hover com `--color-bg-elevated`
    - Mini-badges de grupo: `background: var(--color-bg-elevated)`, border-radius 8px, padding 2px 8px
    - _Requisitos: 7.1, 7.3, 7.4_

- [x] 14. Refatorar TransacoesPage
  - [x] 14.1 Atualizar `frontend/src/pages/TransacoesPage.tsx` — agrupamento e indicadores
    - Substituir renderização plana da `TransactionList` por `TransactionGroup`, passando `periodFiltered` como `transactions`
    - Adicionar faixa de mini-indicadores no cabeçalho: total receitas, total despesas, saldo e contagem de transações do período
    - Manter: estado, handlers, paginação (a paginação continua sobre `periodFiltered`), filtros avançados, comparativo vs mês anterior
    - _Requisitos: 12.1, 12.2, 12.3, 12.7, 18.2_

  - [x] 14.2 Atualizar `frontend/src/pages/TransacoesPage.tsx` — chips de filtro
    - Adicionar `chipFilters`: faixa horizontal rolável (`overflow-x: auto`) de chips de categoria usando classe `.chip` do `global.scss`
    - Chips derivados de `useCategories()` — ao clicar, atualiza estado de filtro ativo e filtra `periodFiltered` imediatamente
    - Chip "Todos" para limpar filtro de categoria
    - Estado vazio com botão "Limpar filtros" quando nenhuma transação corresponder
    - _Requisitos: 12.4, 12.5, 12.6_

  - [x] 14.3 Atualizar `frontend/src/pages/TransacoesPage.module.scss`
    - Adicionar `.miniIndicators` com `display: flex; gap: 16px; margin-bottom: 16px`
    - Adicionar `.chipRow` com `display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 16px`
    - _Requisitos: 12.4, 18.2_

- [~] 15. Checkpoint — Fase 4 concluída
  - Verificar que o app compila e a tela Transações renderiza com agrupamento temporal e chips
  - Confirmar que clicar em chip filtra as transações imediatamente
  - Confirmar que mini-indicadores no cabeçalho mostram totais corretos
  - Garantir que todos os testes existentes passam, perguntar ao usuário se houver dúvidas

---

### Fase 5 — Risco Alto: Dashboard Completo

- [x] 16. Criar componente CashFlowChart
  - [x] 16.1 Criar `frontend/src/components/Dashboard/CashFlowChart.tsx`
    - Props: `transactions: Transaction[]`
    - Estado interno: `period: '7d' | '30d' | '12m'` (default `'30d'`)
    - Calcular `CashFlowPoint[]` localmente para cada período — para `12m` usar agrupamento mensal
    - `ComposedChart`: `Area` para receitas e despesas com gradientes `url(#gradIncome)` / `url(#gradExpense)`, `Line` para saldo acumulado
    - Toggle de período acima do gráfico (3 botões: 7d / 30d / 12m)
    - `ResponsiveContainer height={280}`, eixo Y formatado `R$Xk`, grid `rgba(255,255,255,0.04)`
    - Mensagem inline quando array de dados resultante está vazio
    - _Requisitos: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [x] 16.2 Criar `frontend/src/components/Dashboard/CashFlowChart.module.scss`
    - Fundo `--color-bg-card`, border-radius 16px, padding 20px
    - `.toggleRow`: `display: flex; gap: 8px; margin-bottom: 12px`
    - Botão ativo: `background: var(--color-accent-dim); border-color: var(--color-accent)`
    - _Requisitos: 3.2, 1.2_

- [x] 17. Criar componente CategoryDonut
  - [x] 17.1 Criar `frontend/src/components/Dashboard/CategoryDonut.tsx`
    - Props: `breakdown: CategoryBreakdown[]`, `isLoading?: boolean`
    - Top 6 categorias + "Outros" (mesmo algoritmo do AnalyticsDashboard)
    - `PieChart` com `innerRadius={56} outerRadius={88} paddingAngle={2} strokeWidth={0}`
    - Label central SVG com valor total
    - Legenda customizada HTML à direita (dot + nome + percentual + valor), sem componente `Legend` do Recharts
    - Paleta: `['#7C6AF7','#00D9A3','#FF5B7F','#60A5FA','#F59E0B','#EC4899','#8888AA']`
    - Estado loading: skeleton
    - _Requisitos: 4.1, 4.2, 4.3, 16.1_

  - [x] 17.2 Criar `frontend/src/components/Dashboard/CategoryDonut.module.scss`
    - Layout: `display: flex; gap: 20px; align-items: center`
    - Legenda: `display: flex; flex-direction: column; gap: 8px`
    - _Requisitos: 4.3, 1.2_

- [x] 18. Criar componente FinancialHeatmap
  - [x] 18.1 Criar `frontend/src/components/Dashboard/FinancialHeatmap.tsx`
    - Props: `transactions: Transaction[]`
    - Calcular totais por dia (últimos 90 dias) e `maxDayTotal`
    - Grade de `div`s: `display: grid; grid-template-columns: repeat(13, 1fr); gap: 3px` (13 semanas)
    - Cada célula: `aspect-ratio: 1`, border-radius 3px, escala de cor 5 níveis de opacidade de `--color-expense`
    - Dias sem gasto: `background: rgba(255,255,255,0.04)`
    - Tooltip via atributo `title` (HTML nativo) com data + valor formatado
    - Linha de rótulos de mês acima do grid
    - _Requisitos: 5.1, 5.2, 16.2_

  - [x] 18.2 Criar `frontend/src/components/Dashboard/FinancialHeatmap.module.scss`
    - `.grid`: `display: grid; grid-template-columns: repeat(13, 1fr); gap: 3px`
    - `.monthLabels`: `display: flex; justify-content: space-between; font-size: 0.65rem; color: var(--color-text-muted)`
    - _Requisitos: 5.2_

- [x] 19. Criar componente FinancialCalendar
  - [x] 19.1 Criar `frontend/src/components/Dashboard/FinancialCalendar.tsx`
    - Props: `transactions: Transaction[]`, `commitments: Commitment[]`, `month?: number`, `year?: number`
    - Grade 7×6: `display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px`
    - Dia atual: `border: 1.5px solid var(--color-accent)`
    - Marcadores: até 3 dots coloridos por dia (income=verde, expense=vermelho, commitment=accent)
    - Dias com > 3 eventos: badge `+N` em `--color-bg-elevated`
    - Dias de outros meses: `opacity: 0.25`
    - Vencimentos de compromissos calculados com `calcNextDue` de `financialCalculations.ts`
    - _Requisitos: 5.1, 5.4, 5.5, 5.6_

  - [x] 19.2 Criar `frontend/src/components/Dashboard/FinancialCalendar.module.scss`
    - `.grid`: `display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px`
    - `.day`: `aspect-ratio: 1; padding: 4px; position: relative; border-radius: 6px`
    - `.dayActive`: `border: 1.5px solid var(--color-accent)`
    - `.dots`: `display: flex; gap: 2px; position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%)`
    - _Requisitos: 5.4, 5.5, 5.6_

- [x] 20. Criar componente InsightCard
  - [x] 20.1 Criar `frontend/src/components/Dashboard/InsightCard.tsx`
    - Props: `transactions: Transaction[]`, `overview: AnalyticsOverview | null`, `commitments: Commitment[]`
    - Computar internamente os 4 insights: maior categoria do mês, economia vs mês anterior, dias até próximo compromisso, categoria com maior crescimento
    - Grid 2×2: `display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px` (colapsa para 1 col em mobile)
    - Cada mini-card com `--color-bg-elevated`, ícone Lucide, label, texto descritivo, valor destaque, indicador positivo/negativo
    - Badge "IA" com `opacity: 0.4`, sem funcionalidade
    - Quando dados ausentes, exibir `"—"` sem erro
    - _Requisitos: 6.1, 6.2, 6.3, 6.4, 6.5, 18.6_

  - [x] 20.2 Criar `frontend/src/components/Dashboard/InsightCard.module.scss`
    - `.grid`: `display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px`
    - `.miniCard`: `background: var(--color-bg-elevated); border-radius: 12px; padding: 16px`
    - `.badge`: `font-size: 0.65rem; opacity: 0.4; border: 1px solid currentColor; border-radius: 4px; padding: 1px 5px`
    - _Requisitos: 6.4, 6.5_

- [x] 21. Criar componente UpcomingCommitments
  - [x] 21.1 Criar `frontend/src/components/Dashboard/UpcomingCommitments.tsx`
    - Props: `commitments: Commitment[]`, `onPay: (id: string) => Promise<void>`, `isLoading?: boolean`
    - Filtrar `status === 'active'`, ordenar por `calcNextDue` ascendente, pegar top 3
    - Retornar `null` se `sorted.length === 0`
    - Por item: nome, valor da parcela, dias restantes, mini barra de progresso de parcelas pagas (height: 4px)
    - Urgência ≤ 3 dias: texto em `--color-expense` + ícone `AlertTriangle`
    - Botão "Pagar parcela" chama `onPay(id)`
    - Estado loading: 3 skeletons
    - _Requisitos: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [x] 21.2 Criar `frontend/src/components/Dashboard/UpcomingCommitments.module.scss`
    - Fundo `--color-bg-card`, border-radius 16px, padding 20px
    - Item: padding 12px 0, border-bottom `1px solid var(--color-border)`
    - `.progressBar`: height 4px, border-radius 2px, background `--color-bg-elevated`
    - `.progressFill`: background `--color-accent`, border-radius 2px, transition 0.3s
    - _Requisitos: 8.2, 1.2_

- [x] 22. Checkpoint — Componentes da Fase 5 criados
  - Verificar que o app compila com todos os novos componentes criados
  - Verificar que cada componente renderiza individualmente sem erros quando testado em isolamento
  - Garantir que `financialCalculations.ts` exporta todas as funções sem erros de TypeScript
  - Perguntar ao usuário se houver dúvidas antes de integrar no Dashboard

- [x] 23. Integrar tudo no Dashboard
  - [x] 23.1 Reescrever grid em `frontend/src/components/Dashboard/Dashboard.module.scss`
    - Reescrever `.dashboard`: `display: flex; flex-direction: column; gap: 20px; padding: 32px; background: var(--color-bg-deep)`
    - Adicionar `.kpiGrid`: `grid-template-columns: repeat(4, 1fr); gap: 16px`
    - Adicionar `.midGrid`: `grid-template-columns: 3fr 2fr; gap: 20px`
    - Adicionar `.bottomGrid3`: `grid-template-columns: repeat(3, 1fr); gap: 20px`
    - Adicionar `.transactionsRow`: `grid-template-columns: 1fr 320px; gap: 20px`
    - Breakpoints responsivos: `< 1280px` kpiGrid → `repeat(2, 1fr)`; `< 1024px` midGrid e bottomGrid3 → `1fr`; `< 768px` transactionsRow → `1fr`, padding → `16px`
    - Remover: `.listCard`, `.chartCard`, `.emptyChart` (não usados mais)
    - Preservar: `.filterPanel`, `.filterGrid`, `.filterField`, `.newBtn`, `.filterBtn`, `.quickBtn`, todos os estilos de modal
    - _Requisitos: 1.1, 15.1, 15.2, 15.5_

  - [x] 23.2 Atualizar `frontend/src/components/Dashboard/Dashboard.tsx` — hooks e dados
    - Manter: `useTransactions()`, `useCategories()`, `useWallets()`, `TransactionForm`, `CardDetailModal`, `NotificationBanner`
    - Adicionar: `useAnalytics()` para alimentar KpiCards, CategoryDonut, InsightCard
    - Adicionar: `useEffect` com `commitmentService.getAll()` para popular estado local de compromissos (try/catch com estado de erro)
    - Adicionar: chamadas a `calcSparkline` e `calcPeriodVariation` de `financialCalculations.ts` para os 4 KPI cards
    - _Requisitos: 2.1, 4.1, 6.1, 8.1_

  - [x] 23.3 Atualizar `frontend/src/components/Dashboard/Dashboard.tsx` — Seções S1 a S4
    - S1: renderizar `<div className={styles.kpiGrid}>` com 4 `KpiCard` (Receita, Despesas, Saldo, Taxa Economia) passando sparklines e variação calculados
    - S2: renderizar `<CashFlowChart transactions={allTransactions} />` full width
    - S3: renderizar `<div className={styles.midGrid}>` com `CategoryDonut` (col esquerda) e `GoalProgressPanel` (col direita, já existente)
    - S4: renderizar `<div className={styles.bottomGrid3}>` com `FinancialHeatmap`, `WaterfallChart` e `FinancialCalendar`
    - _Requisitos: 2.1, 3.1, 4.1, 5.1_

  - [x] 23.4 Atualizar `frontend/src/components/Dashboard/Dashboard.tsx` — Seções S5 a S7
    - S5: renderizar `<InsightCard transactions={allTransactions} overview={overview?.data} commitments={commitments} />` full width
    - S6+S7: renderizar `<div className={styles.transactionsRow}>` com `TransactionGroup` (col principal) e `UpcomingCommitments` (col lateral 320px)
    - `TransactionGroup.onEdit` e `onDelete` delegam para handlers existentes de CRUD
    - `TransactionGroup.onViewAll` navega para `/transacoes` usando `useNavigate`
    - `UpcomingCommitments.onPay` chama `commitmentService.pay(id)` e atualiza estado local
    - Remover do JSX: `SummaryCards`, `TransactionList`, `Paginator`, `PeriodSelector` (substituídos pelos novos componentes)
    - _Requisitos: 6.1, 7.1, 8.1_

- [ ] 24. Testes unitários das funções utilitárias
  - [ ]* 24.1 Criar testes para `financialCalculations.ts`
    - Testar `getTemporalLabel`: 5 ramos (Hoje, Ontem, Esta Semana, Este Mês, mês anterior)
    - Testar `calcNextDue`: `paid_installments = 0`, `= 1`, `= N`
    - Testar `calcSparkline`: tipos income/expense/balance e array vazio
    - Testar `calcPeriodVariation`: previousTotal = 0, positivo, negativo
    - Testar `groupTransactions`: agrupamento com datas mistas cobrindo todos os ramos
    - Framework: Vitest + Testing Library
    - _Requisitos: 2.5, 7.2, 8.1, 13.3_

- [x] 25. Checkpoint final — Fase 5 concluída
  - Verificar que o app compila completamente sem erros de TypeScript
  - Confirmar que o Dashboard renderiza todas as 7 seções corretamente
  - Confirmar que `UpcomingCommitments` oculta quando não há compromissos ativos
  - Confirmar que toggle de período no `CashFlowChart` re-renderiza com dados corretos
  - Confirmar que Sistema de Profundidade visual está aplicado (bg-deep na página, bg-card nos cards, bg-elevated nos mini-cards)
  - Confirmar que `_variables.scss` não foi modificado
  - Garantir que todos os testes passam; perguntar ao usuário se houver dúvidas

---

## Notas

- Tarefas marcadas com `*` são opcionais e podem ser puladas para um MVP mais rápido
- Cada fase termina com um Checkpoint — o app deve compilar e funcionar corretamente antes de avançar
- `financialCalculations.ts` centraliza todas as funções puras, facilitando testes e reuso
- `_variables.scss` não deve ser tocado em nenhuma tarefa
- Nenhuma nova lib de gráficos ou de utilitários de data deve ser adicionada — apenas Recharts e Date nativo
- Todas as referências de requisitos usam notação `X.Y` do `requirements.md`

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["3.1", "3.2", "4.1"] },
    { "id": 2, "tasks": ["4.2", "4.3", "6.1"] },
    { "id": 3, "tasks": ["7.1", "7.2", "8.1", "9.1", "9.2", "10.1", "10.2"] },
    { "id": 4, "tasks": ["11.1", "11.2", "13.1", "13.2"] },
    { "id": 5, "tasks": ["14.1", "14.2", "14.3", "16.1", "16.2"] },
    { "id": 6, "tasks": ["17.1", "17.2", "18.1", "18.2", "19.1", "19.2"] },
    { "id": 7, "tasks": ["20.1", "20.2", "21.1", "21.2"] },
    { "id": 8, "tasks": ["23.1", "23.2"] },
    { "id": 9, "tasks": ["23.3", "23.4"] },
    { "id": 10, "tasks": ["24.1", "25"] }
  ]
}
```
