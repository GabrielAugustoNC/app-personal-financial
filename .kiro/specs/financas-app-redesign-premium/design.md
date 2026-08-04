# Design Document — Finanças App Redesign Premium

## 1. Visão Geral da Arquitetura

### Estratégia de Implementação

Refatoração incremental tela a tela, na seguinte ordem de risco crescente:

1. **Sidebar** — menor risco, zero lógica de dados, impacto visual imediato
2. **Compromissos** — refatoração de estilos + cálculo de `próximo vencimento`
3. **Relatório** — adicionar novos KPI cards e tabela mensal aprimorada
4. **Transações** — adicionar agrupamento temporal e chips de filtro
5. **Analytics** — adicionar KPI strip, Top lists e preencher espaços vazios
6. **Dashboard** — maior risco, novos componentes visuais e lógica de dados local

Cada tela é implementada como uma PR atômica: o app funciona corretamente antes e depois de cada merge.

### Princípios do Sistema de Profundidade Visual

O redesign aplica uma hierarquia de 4 camadas usando tokens existentes:

```
Nível 0 — Fundo da página   →  --color-bg-deep   (#06060A)
Nível 1 — Background base   →  --color-bg-base   (#0A0A10)
Nível 2 — Cards primários   →  --color-bg-card   (#13131C)
Nível 3 — Cards elevados    →  --color-bg-elevated (#1A1A26)
```

Regra de aplicação:
- `body` / `.page` / `.dashboard` usam `--color-bg-deep`
- Cards de primeiro nível (KPI, gráficos, seções) usam `--color-bg-card`
- Mini-cards internos, badges e tooltips usam `--color-bg-elevated`
- Hover em cards aplica `--shadow-card-hover` + `translateY(-1px)` com `$transition-base`

### Tokens Aplicados por Contexto

| Contexto | Token |
|---|---|
| Página raiz | `--color-bg-deep` |
| Card principal | `--color-bg-card` + `--shadow-card` |
| Card hover | `--shadow-card-hover` |
| Mini-card interno | `--color-bg-elevated` |
| Borda padrão | `--color-border` |
| Borda em destaque | `--color-border-medium` |
| Item ativo | `--color-accent-dim` + borda `--color-accent` |
| Skeleton | classe global `.skeleton` |

---

## 2. Novos Componentes a Criar

### 2.1 `components/Dashboard/KpiCard.tsx`

**Responsabilidade:** Card de KPI com valor principal, variação vs mês anterior, sparkline de 7 dias e texto de insight.

**Requisitos atendidos:** 2, 17, 18

**Props Interface:**
```typescript
interface KpiCardProps {
  label     : string;                        // "Receita Total", "Despesas Totais", etc.
  value     : number;                        // Valor monetário principal
  change    : number;                        // Variação percentual vs mês anterior (pode ser negativo)
  changeType: 'income' | 'expense' | 'neutral'; // Contexto para colorir a variação
  sparkline : number[];                      // Array de 7 pontos para o mini-gráfico
  insight   : string;                        // Texto de até 60 caracteres
  isLoading?: boolean;
  icon      : React.ReactNode;               // Ícone Lucide
}
```

**Estrutura visual:**
```
┌─────────────────────────────────────┐
│  [icon]  RÓTULO          +2.4% ↑    │  ← header row
│  R$ 4.230,00                         │  ← valor (2rem, mono, 800)
│  Maior mês do trimestre              │  ← insight (0.72rem, muted)
│  ▁▂▄▃▅▆▇  (sparkline 64×24px)      │  ← mini sparkline
└─────────────────────────────────────┘
```

**Decisões técnicas:**
- Sparkline implementado com `LineChart` do Recharts sem eixos, `width={64}` `height={24}`, `margin={0}`
- `ResponsiveContainer` não é usado no sparkline — dimensões fixas para evitar reflow
- Variação colorida: `--color-income` se `changeType === 'income' && change > 0` ou `changeType === 'expense' && change < 0`; `--color-expense` caso contrário
- Ícone de seta: `TrendingUp` ou `TrendingDown` do lucide-react conforme sign do change
- Arquivo SCSS: `KpiCard.module.scss`

---

### 2.2 `components/Dashboard/CashFlowChart.tsx`

**Responsabilidade:** AreaChart com 3 séries (receitas, despesas, saldo acumulado) e toggle de período 7d/30d/12m.

**Requisitos atendidos:** 3, 16

**Props Interface:**
```typescript
interface CashFlowChartProps {
  transactions: Transaction[];  // Array completo para calcular os 3 períodos localmente
}
```

**Estado interno:**
```typescript
type CashFlowPeriod = '7d' | '30d' | '12m';
const [period, setPeriod] = useState<CashFlowPeriod>('30d');
```

**Estrutura de dados computada:**
```typescript
interface CashFlowPoint {
  label    : string;   // "01/Jan", "Seg", "Jan" conforme período
  income   : number;
  expense  : number;
  balance  : number;   // Saldo acumulado (running sum)
}
```

**Decisões técnicas:**
- Para `7d`: 1 ponto por dia, label `dd/MM`, saldo acumulado sobre os 7 dias
- Para `30d`: agrupa por dia, label `dd/MM`, últimos 30 dias
- Para `12m`: agrupa por mês usando `MonthlyEvolution` já do `useAnalytics`, label `MMM`
- Altura mínima do gráfico: `280px`
- `ComposedChart` do Recharts com `Area` para receitas/despesas e `Line` para saldo acumulado
- Gradientes: `gradCashIncome` (verde 25%→0%), `gradCashExpense` (vermelho 25%→0%)
- Eixo Y: `tickFormatter={v => 'R$' + (v/1000).toFixed(1) + 'k'}`
- Arquivo SCSS: `CashFlowChart.module.scss`

---

### 2.3 `components/Dashboard/CategoryDonut.tsx`

**Responsabilidade:** PieChart donut de distribuição de despesas por categoria com legenda lateral.

**Requisitos atendidos:** 4, 16

**Props Interface:**
```typescript
interface CategoryDonutProps {
  breakdown : CategoryBreakdown[];  // De useAnalytics().overview.data.category_breakdown
  isLoading?: boolean;
}
```

**Decisões técnicas:**
- Top 6 categorias + "Outros" (mesmo algoritmo já usado no AnalyticsDashboard)
- `PieChart` com `innerRadius={56}` `outerRadius={88}` `paddingAngle={2}` `strokeWidth={0}`
- Label central: valor total das top 6 renderizado como `<text>` SVG via `customLabel`
- Legenda à direita: flex-column com dot + nome + percentual + valor
- Paleta de cores (constante): `['#7C6AF7','#00D9A3','#FF5B7F','#60A5FA','#F59E0B','#EC4899','#8888AA']`
- Arquivo SCSS: `CategoryDonut.module.scss`

---

### 2.4 `components/Dashboard/FinancialHeatmap.tsx`

**Responsabilidade:** Grade de células coloridas com intensidade de gastos por dia (últimos 90 dias).

**Requisitos atendidos:** 5, 16

**Props Interface:**
```typescript
interface FinancialHeatmapProps {
  transactions: Transaction[];
}
```

**Decisões técnicas:**
- Implementado como grade de `div`s (não SVG), `display: grid`, `grid-template-columns: repeat(13, 1fr)` (13 semanas)
- Cada célula: `width: 100%`, `aspect-ratio: 1`, `border-radius: 3px`
- Escala de cor: 5 níveis de opacidade do `--color-expense`: 0.08 / 0.20 / 0.38 / 0.60 / 1.0
- Nível calculado: `Math.floor((dayTotal / maxDayTotal) * 4)` clampado em 0-4
- Dias sem gasto: `background: rgba(255,255,255,0.04)`
- Tooltip HTML nativo (`title` attr) com data + valor formatado
- Linha de rótulos de mês acima do grid (calculada como primeira semana de cada mês)
- Arquivo SCSS: `FinancialHeatmap.module.scss`

---

### 2.5 `components/Dashboard/WaterfallChart.tsx`

**Responsabilidade:** Gráfico waterfall com 3 barras: Receita Total, Despesas Totais, Saldo Final.

**Requisitos atendidos:** 5, 16

**Props Interface:**
```typescript
interface WaterfallChartProps {
  income   : number;
  expenses : number;
  balance  : number;
}
```

**Decisões técnicas:**
- Implementado com `BarChart` do Recharts usando 2 `Bar` empilhadas (técnica de barra invisível + barra visível)
- Dados:
  ```typescript
  [
    { name: 'Receitas',  invisible: 0,       visible: income,   color: 'var(--color-income)'  },
    { name: 'Despesas',  invisible: income,   visible: expenses, color: 'var(--color-expense)' },
    { name: 'Saldo',     invisible: 0,        visible: balance,  color: balance >= 0 ? 'var(--color-income)' : 'var(--color-expense)' },
  ]
  ```
- `Bar` com `dataKey="invisible"` usa `fill="transparent"` `stackId="wf"`
- `Bar` com `dataKey="visible"` usa `fill` via `Cell` `stackId="wf"`
- Altura: `180px`
- Arquivo SCSS: inline styles apenas (componente simples)

---

### 2.6 `components/Dashboard/FinancialCalendar.tsx`

**Responsabilidade:** Grade mensal 7×6 com marcadores de eventos financeiros do mês atual.

**Requisitos atendidos:** 5, 16

**Props Interface:**
```typescript
interface CalendarEvent {
  date : string;   // ISO date "2024-01-15"
  type : 'income' | 'expense' | 'commitment';
  label: string;
  amount: number;
}

interface FinancialCalendarProps {
  transactions : Transaction[];
  commitments  : Commitment[];
  month?       : number;  // 0-11, default: current month
  year?        : number;  // default: current year
}
```

**Decisões técnicas:**
- Grade CSS: `display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px`
- Dia atual: `border: 1.5px solid var(--color-accent)`
- Marcadores: até 3 dots coloridos por dia (income=verde, expense=vermelho, commitment=accent)
- Dias com mais de 3 eventos: badge numérico `+N` em `--color-bg-elevated`
- Dias de outros meses: `opacity: 0.25`
- Próximos vencimentos de compromissos calculados com `start_date + paid_installments * 30`
- Arquivo SCSS: `FinancialCalendar.module.scss`

---

### 2.7 `components/Dashboard/InsightCard.tsx`

**Responsabilidade:** Grid de 2-4 mini-cards com insights computados localmente.

**Requisitos atendidos:** 6, 18

**Props Interface:**
```typescript
interface InsightItem {
  icon    : React.ReactNode;
  label   : string;          // Rótulo do insight (máx 40 chars)
  text    : string;          // Texto descritivo (máx 80 chars)
  value   : string;          // Valor destaque formatado
  positive: boolean | null;  // true=verde, false=vermelho, null=neutro
}

interface InsightCardProps {
  transactions : Transaction[];
  overview     : AnalyticsOverview | null;
  commitments  : Commitment[];
}
```

**Insights computados internamente:**
1. **Maior categoria do mês**: `category_breakdown[0].category` + valor
2. **Economia vs mês anterior**: `balance_atual - balance_mes_anterior` em %
3. **Dias até próximo compromisso**: `calcNextDue(commitments)` → `N dias`
4. **Categoria com maior crescimento**: `month_comparison` ordenado por `diff_pct desc` para expenses

**Decisões técnicas:**
- Badge "IA" com `opacity: 0.4`, `cursor: default`, sem onClick
- Grid: `display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px` (colapsa para 1 col em mobile)
- Fundo dos mini-cards: `--color-bg-elevated`
- Arquivo SCSS: `InsightCard.module.scss`

---

### 2.8 `components/Dashboard/TransactionGroup.tsx`

**Responsabilidade:** Lista de transações agrupadas por Grupo_Temporal com cabeçalho e totalizador.

**Requisitos atendidos:** 7, 12, 18

**Props Interface:**
```typescript
type TemporalGroup = 'Hoje' | 'Ontem' | 'Esta Semana' | 'Este Mês' | string;

interface TransactionGroupItem {
  group        : TemporalGroup;
  transactions : Transaction[];
  totalIncome  : number;
  totalExpense : number;
}

interface TransactionGroupProps {
  transactions    : Transaction[];   // Últimas 20 transações
  onEdit         ?: (t: Transaction) => void;
  onDelete       ?: (id: string) => void;
  onAddClick     ?: () => void;
  onViewAll      ?: () => void;      // Navega para tela Transacoes
  maxItems?       : number;          // Default: 20
}
```

**Algoritmo de agrupamento (função utilitária `groupTransactions`):**
```typescript
function groupTransactions(transactions: Transaction[]): TransactionGroupItem[] {
  const today     = startOfDay(new Date());
  const yesterday = subDays(today, 1);
  const weekStart = startOfWeek(today);
  const monthStart= startOfMonth(today);

  // Classifica cada transação sem usar date-fns (apenas Date nativo):
  // - Hoje: same day as today
  // - Ontem: same day as yesterday
  // - Esta Semana: >= weekStart e < yesterday
  // - Este Mês: >= monthStart e < weekStart
  // - Mais antigo: "Mmm YYYY" label
}
```

**Decisões técnicas:**
- Não usa `date-fns` — toda comparação com `Date` nativo para não adicionar dependência
- Cabeçalho do grupo: rótulo em `--color-text-muted` + mini-badges de entrada/saída
- Ícone de categoria: mapeamento `CATEGORY_ICON_MAP` via `Record<string, LucideIcon>` definido no componente
- Valores: `+R$ X,XX` em `--color-income` / `-R$ X,XX` em `--color-expense`
- Link "Ver todas" invoca `onViewAll` prop para navegar para TransacoesPage
- Arquivo SCSS: `TransactionGroup.module.scss`

---

### 2.9 `components/Dashboard/UpcomingCommitments.tsx`

**Responsabilidade:** Card lateral listando até 3 compromissos com vencimento mais próximo.

**Requisitos atendidos:** 8, 18

**Props Interface:**
```typescript
interface UpcomingCommitmentsProps {
  commitments : Commitment[];
  onPay       : (id: string) => Promise<void>;
  isLoading  ?: boolean;
}
```

**Algoritmo de ordenação:**
```typescript
// Próximo vencimento = start_date + (paid_installments * 30 dias)
function calcNextDue(c: Commitment): Date {
  const start = new Date(c.start_date);
  const daysElapsed = c.paid_installments * 30;
  return new Date(start.getTime() + daysElapsed * 86400000);
}

// Ordena pelo próximo vencimento mais próximo
const sorted = commitments
  .filter(c => c.status === 'active')
  .sort((a, b) => calcNextDue(a).getTime() - calcNextDue(b).getTime())
  .slice(0, 3);
```

**Decisões técnicas:**
- Card oculto completamente se `sorted.length === 0` (retorna `null`)
- Alerta de urgência: dias ≤ 3 → texto em `--color-expense` + ícone `AlertTriangle` do lucide
- Botão "Pagar parcela": invoca `onPay(id)` → chama `commitmentService.pay()` no componente pai
- Mini barra de progresso de 4px de altura abaixo de cada item
- Arquivo SCSS: `UpcomingCommitments.module.scss`

---

### 2.10 `components/Analytics/AnalyticsKpiStrip.tsx`

**Responsabilidade:** Faixa compacta de 6 KPIs no topo da tela Analytics.

**Requisitos atendidos:** 10, 18

**Props Interface:**
```typescript
interface AnalyticsKpiStripProps {
  overview  : AnalyticsOverview;
  isLoading : boolean;
}
```

**6 KPIs exibidos:**
1. Receita Total do período (`monthly_evolution` somado)
2. Despesa Total do período
3. Saldo Líquido (receita - despesa)
4. Taxa de Poupança `%` — cor: `--color-income` se > 0, `--color-expense` se ≤ 0
5. Maior Categoria de Despesa (`category_breakdown[0].category`)
6. Média Mensal de Despesas (`total_expenses / months_count`)

**Decisões técnicas:**
- Layout: `display: flex; gap: 12px; overflow-x: auto` (rolável em mobile)
- Cada mini-card: `flex: 0 0 auto; min-width: 140px; padding: 12px 16px`
- Altura compacta: `padding: 10px 14px` (vs 20px nos KPI cards do Dashboard)
- Fonte do valor: `1.1rem` (vs `2rem` no Dashboard) — `font-weight: 700`, `font-family: mono`
- Arquivo SCSS: `AnalyticsKpiStrip.module.scss`

---

### 2.11 `components/Analytics/TopItemsList.tsx`

**Responsabilidade:** Lista de top 5 despesas ou receitas do período com indicador de variação.

**Requisitos atendidos:** 9, 18

**Props Interface:**
```typescript
interface TopItem {
  title    : string;
  category : string;
  amount   : number;
  change   : number;    // diff_pct de month_comparison, 0 se não encontrado
  trend    : 'up' | 'down' | 'stable';
  type     : 'income' | 'expense';
}

interface TopItemsListProps {
  items     : TopItem[];
  title     : string;   // "Top 5 Despesas" ou "Top 5 Receitas"
  isLoading?: boolean;
}
```

**Decisões técnicas:**
- Variação `↑ alta` em `--color-expense` para despesas, `--color-income` para receitas
- Variação `↓ queda` em `--color-income` para despesas, `--color-expense` para receitas
- Barra de progresso proporcional ao maior valor da lista (não ao total)
- `max-height: 280px; overflow-y: auto` para listas longas
- Arquivo SCSS: `TopItemsList.module.scss`

---

## 3. Arquivos a Modificar

### 3.1 `components/Dashboard/Dashboard.tsx`

**O que muda:**
- Remover: `SummaryCards`, `TransactionList`, `Paginator`, `PeriodSelector` do layout principal
- Adicionar: importar e montar as 7 novas seções (`KpiCard` ×4, `CashFlowChart`, `CategoryDonut` + GoalProgressPanel, Seção 4 com Heatmap+Waterfall+Calendar, `InsightCard`, `TransactionGroup`, `UpcomingCommitments`)
- Adicionar: `useAnalytics()` e `commitmentService.getAll()` para alimentar os novos componentes
- Adicionar: lógica de cálculo local de sparklines e variação vs mês anterior (ver Seção 6)
- Manter: `TransactionForm` modal, `CardDetailModal`, `NotificationBanner`, toda lógica de CRUD
- Manter: `filterPanel` e `quickFilters` movidos para dentro do componente `TransactionGroup`
- SCSS: `Dashboard.module.scss` — reescrever o grid principal, manter estilos de modal e filter panel

**Estrutura do novo grid:**
```scss
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 32px;
  background: var(--color-bg-deep);
}

.kpiGrid       { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.cashFlowCard  { /* full width */ }
.midGrid       { display: grid; grid-template-columns: 3fr 2fr; gap: 20px; }
.bottomGrid3   { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.insightCard   { /* full width */ }
.transactionsRow { display: grid; grid-template-columns: 1fr 320px; gap: 20px; }
```

---

### 3.2 `components/Dashboard/Dashboard.module.scss`

**O que muda:** Reescrever grid principal e cards de seção. Remover: `.listCard`, `.chartCard`, `.emptyChart`. Manter: `.filterPanel`, `.filterGrid`, `.filterField`, `.newBtn`, `.filterBtn`, `.quickBtn` — esses estilos são reutilizados pelo `TransactionGroup`.

**O que é preservado:** Todos os estilos de modal overlay (usados via `TransactionForm`).

---

### 3.3 `components/Analytics/AnalyticsDashboard.tsx`

**O que muda:**
- Adicionar `AnalyticsKpiStrip` no topo (antes do grid existente)
- Adicionar `TopItemsList` ×2 (despesas e receitas) em cards novos no grid
- Adicionar `WaterfallChart` para composição do mês atual
- Adicionar donut de receitas por categoria (novo `PieChart`)
- Preencher células vazias no grid com os novos componentes
- Manter: todo código existente de `ProjectionCard`, `AttentionList`, `ComparisonTable`, gráficos existentes

**O que é preservado:** Toda lógica de `useAnalytics`, seletor de período, botão de exportar PDF, `GoalProgressPanel`.

---

### 3.4 `components/Analytics/AnalyticsDashboard.module.scss`

**O que muda:** Ajustar `.grid` para 3 colunas com `grid-template-columns: repeat(3, 1fr)` e adicionar classes `.span1`, `.span2`, `.span3` (já existe `.spanFull`). Sem remoções de classes existentes.

---

### 3.5 `pages/RelatorioPage.tsx`

**O que muda:**
- Adicionar 5 novos KPI cards ao `kpiGrid` (Maior Gasto Individual, Maior Receita Individual, Economia Anual, Melhor Mês, Pior Mês)
- Adicionar coluna "Variação %" na tabela mensal (`monthTable`)
- Adicionar `BarChart horizontal` (layout="vertical") para comparativo de saldo mensal
- Adicionar ranking visual de categorias com barra de progresso proporcional (substituir a lista plana atual)
- Adicionar indicador "Meses Positivos / Meses Negativos" visual

**O que é preservado:** Lógica de `exportPDF`, seletor de ano, loading state, estado vazio, `BarChart` de evolução mensal existente.

---

### 3.6 `pages/RelatorioPage.module.scss`

**O que muda:** Expandir `.kpiGrid` para `repeat(auto-fill, minmax(180px, 1fr))` e adicionar `.twoCol` grid para layout de duas colunas na seção de gráficos.

---

### 3.7 `pages/TransacoesPage.tsx`

**O que muda:**
- Substituir renderização plana da `TransactionList` por `TransactionGroup` (agrupamento temporal)
- Adicionar `chipFilters` — faixa horizontal rolável de chips de filtro rápido por categoria
- Adicionar mini-indicadores no cabeçalho (total receitas, despesas, saldo, contagem)
- Manter: painel de filtros avançados, paginação, comparativo vs mês anterior, CRUD modal

**O que é preservado:** Todo estado e handlers existentes. A paginação continua sobre `periodFiltered`.

---

### 3.8 `pages/CompromissosPage.tsx`

**O que muda:**
- Adicionar cálculo de `próximo vencimento` em `CommitmentCard` usando `calcNextDue`
- Adicionar alerta contextual no header (compromissos vencendo em ≤ 7 dias)
- Ajustar estilos inline para usar classes SCSS (criar `CompromissosPage.module.scss`)
- Adicionar seções visualmente separadas no card (cabeçalho / métricas / progresso / ações)
- Manter: toda lógica de CRUD, modal, KPI cards, filtros por status

---

### 3.9 `components/Sidebar/Sidebar.module.scss`

**O que muda:**
- `$sidebar-width: 220px` — redução de 240px para 220px (override local, não altera `_variables.scss`)
- Adicionar `.zone` com `border-top: 1px solid var(--color-border)` para separar as 3 zonas
- `.navItem.active`: adicionar `border-left: 3px solid var(--color-accent)` e `background: var(--color-accent-dim)`
- Adicionar `.collapsed` state CSS (apenas visual, sem toggle funcional neste ciclo)

**O que é preservado:** Toda estrutura mobile (hamburger, overlay), ThemeToggle, WalletWidget área, footer.

---

### 3.10 `styles/global.scss`

**O que muda:**
- Adicionar utilitário `.chip` para os chips de filtro da TransacoesPage
- Adicionar `.section-label` consistente com `0.68rem uppercase 700`
- Sem alteração de animações ou variáveis existentes

---

## 4. Layout de Cada Tela

### 4.1 Dashboard

```
┌──────────────────────────────────────────────────────────────┐
│  [HEADER]  título + botão Nova Transação                     │
│  [NOTIFICATIONS]                                             │
│  ────────────────────────────────────────────────────────    │
│  [S1] KPI GRID  (4 colunas)                                  │
│  [ Receita ]  [ Despesas ]  [ Saldo ]  [ Taxa Economia ]     │
│  ────────────────────────────────────────────────────────    │
│  [S2] CASH FLOW CHART  (full width, 280px min height)        │
│       [7d][30d][12m] toggle acima do gráfico                 │
│  ────────────────────────────────────────────────────────    │
│  [S3] MID GRID  (3fr + 2fr)                                  │
│  [ CategoryDonut ] | [ GoalProgressPanel ]                   │
│  ────────────────────────────────────────────────────────    │
│  [S4] BOTTOM 3 GRID  (1fr 1fr 1fr)                          │
│  [ Heatmap ]  [ Waterfall ]  [ Calendar ]                    │
│  ────────────────────────────────────────────────────────    │
│  [S5] INSIGHTS  (full width)                                 │
│  [ Maior cat ] [ Economia ] [ Próx. comp. ] [ Cat. alta ]    │
│  ────────────────────────────────────────────────────────    │
│  [S6+S7] TRANSACTIONS ROW  (1fr + 320px fixo)               │
│  [ TransactionGroup ]  |  [ UpcomingCommitments ]            │
└──────────────────────────────────────────────────────────────┘
```

**CSS Grid principal:**
```scss
.kpiGrid       : grid-template-columns: repeat(4, 1fr); gap: 16px
.midGrid       : grid-template-columns: 3fr 2fr; gap: 20px
.bottomGrid3   : grid-template-columns: repeat(3, 1fr); gap: 20px
.transactionsRow: grid-template-columns: 1fr 320px; gap: 20px
```

**Responsive breakpoints:**
- `< 1280px`: `.kpiGrid` colapsa para `repeat(2, 1fr)`
- `< 1024px`: `.midGrid` e `.bottomGrid3` colapsam para `1fr`
- `< 768px`: `.transactionsRow` colapsa para `1fr`; `padding: 16px`

---

### 4.2 Analytics

```
┌──────────────────────────────────────────────────────────────┐
│  [HEADER]  título + PeriodSelector + Exportar PDF            │
│  ────────────────────────────────────────────────────────    │
│  [KPI STRIP]  6 mini-cards em faixa horizontal               │
│  ────────────────────────────────────────────────────────    │
│  [MAIN GRID]  3 colunas                                      │
│  [ ProjectionCard — span 3 (full) ]                          │
│  [ GoalProgressPanel — span 3 (full) ]                       │
│  [ BarChart Evolução — span 2 ] | [ Donut Categorias ]       │
│  [ CategoryOverview — span 3 (full) ]                        │
│  [ LineChart Saldo — span 2 ] | [ RadialBar Poupança ]       │
│  [ WaterfallChart — span 1 ] | [ Top 5 Despesas — span 2 ]  │
│  [ AttentionList — span 1 ] | [ ComparisonTable — span 2 ]  │
│  [ TopItemsList Receitas — span 3 (full) ]                   │
└──────────────────────────────────────────────────────────────┘
```

**CSS Grid:**
```scss
.grid: display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px
.span1: grid-column: span 1
.span2: grid-column: span 2
.span3, .spanFull: grid-column: 1 / -1
```

---

### 4.3 Relatório

```
┌──────────────────────────────────────────────────────────────┐
│  [HEADER]  título + year select + exportar PDF               │
│  ────────────────────────────────────────────────────────    │
│  [KPI GRID]  auto-fill minmax(180px, 1fr)                    │
│  9 cards: Receitas, Despesas, Saldo, Taxa Pouup,             │
│           Melhor Mês, Pior Mês, Rec. Média, Desp. Média,     │
│           Meses Positivos                                     │
│  ────────────────────────────────────────────────────────    │
│  [TWO COL GRID]  (1fr 1fr)                                   │
│  [ BarChart Evolução Mensal ] | [ BarChart Horizontal Saldo] │
│  ────────────────────────────────────────────────────────    │
│  [FULL WIDTH]                                                │
│  [ Ranking Categorias com progress bars ]                    │
│  ────────────────────────────────────────────────────────    │
│  [FULL WIDTH]                                                │
│  [ Tabela Detalhamento Mensal + coluna Variação % ]          │
└──────────────────────────────────────────────────────────────┘
```

---

### 4.4 Transações

```
┌──────────────────────────────────────────────────────────────┐
│  [HEADER]  título + quick filter chips + Nova Transação       │
│  [MINI INDICATORS]  receitas | despesas | saldo | contagem   │
│  [CHIPS]  categoria chips horizontais roláveis               │
│  [FILTER PANEL]  (colapsável — já existente)                 │
│  ────────────────────────────────────────────────────────    │
│  [TRANSACTION GROUPS]  (full width)                          │
│  ─ Hoje ──────────────────────────────  R$+X  R$-Y           │
│    [item] [item] [item]                                      │
│  ─ Ontem ─────────────────────────────  R$+X  R$-Y           │
│    [item] [item]                                             │
│  ─ Esta Semana ────────────────────────  ...                 │
│  [PAGINATOR]                                                 │
│  ────────────────────────────────────────────────────────    │
│  [COMPARATIVO vs MÊS ANTERIOR]  (já existente)              │
└──────────────────────────────────────────────────────────────┘
```

---

### 4.5 Compromissos

```
┌──────────────────────────────────────────────────────────────┐
│  [HEADER]  título + alerta contextual + Novo compromisso     │
│  [KPI GRID]  auto-fill minmax(140px, 1fr)  — já existente    │
│  [FILTRO TABS]  Todos | Em aberto | Quitados                 │
│  ────────────────────────────────────────────────────────    │
│  [CARDS GRID]  auto-fill minmax(340px, 1fr)                  │
│  ┌──────────────────┐  ┌──────────────────┐                  │
│  │ [Header]         │  │ [Header]         │                  │
│  │ nome + cat + st  │  │                  │                  │
│  │─────────────────│  │                  │                  │
│  │ [Métricas 3 col]│  │                  │                  │
│  │─────────────────│  │                  │                  │
│  │ [Progresso]     │  │                  │                  │
│  │ [Próx. venc.]   │  │                  │                  │
│  │─────────────────│  │                  │                  │
│  │ [Ações footer]  │  │                  │                  │
│  └──────────────────┘  └──────────────────┘                  │
└──────────────────────────────────────────────────────────────┘
```

---

### 4.6 Sidebar

```
┌───────────────────────┐  (220px)
│  [LOGO]               │
│  ─── Zona Nav ───────│  ← border-top
│  [Dashboard]          │  ← .navItem active: accent-dim + left border 3px
│  [Analytics]          │
│  [Transações]         │
│  [Relatório]          │
│  [Compromissos]       │
│  [Configurações]      │
│  ─── Zona Carteira ──│  ← border-top
│  [WalletWidget]       │
│  ─── Zona Usuário ───│  ← border-top
│  [ThemeToggle]        │
│  [userName  [logout]] │
└───────────────────────┘
```

---

## 5. Especificações dos Gráficos Recharts

### 5.1 KPI Sparkline (dentro de `KpiCard`)

| Propriedade | Valor |
|---|---|
| Componente | `LineChart` |
| Dimensões | `width={64}` `height={24}` (fixo, sem `ResponsiveContainer`) |
| `margin` | `{ top: 2, right: 2, bottom: 2, left: 2 }` |
| `dataKey` | `"v"` (array `[{v: number}]` gerado localmente) |
| `stroke` | `--color-income` para receita/saldo, `--color-expense` para despesas |
| `strokeWidth` | `1.5` |
| `dot` | `false` |
| Eixos | nenhum (sem `XAxis`, sem `YAxis`) |
| Grid | nenhum |
| Tooltip | nenhum |

---

### 5.2 Cash Flow Chart (`CashFlowChart`)

| Propriedade | Valor |
|---|---|
| Componente | `ComposedChart` |
| Altura | `min: 280px` via `ResponsiveContainer height={280}` |
| `Area` income | `dataKey="income"` `stroke="var(--color-income)"` `fill="url(#gradIncome)"` `strokeWidth={2}` |
| `Area` expense | `dataKey="expense"` `stroke="var(--color-expense)"` `fill="url(#gradExpense)"` `strokeWidth={2}` |
| `Line` balance | `dataKey="balance"` `stroke="var(--color-balance)"` `strokeWidth={2.5}` `dot={false}` |
| Gradiente income | `id="gradIncome"` 25%→0% opacidade de `#00C2AA` |
| Gradiente expense | `id="gradExpense"` 25%→0% opacidade de `#E84D3D` |
| `XAxis` | `tick={{ fill: '#8888AA', fontSize: 11 }}` `axisLine={false}` `tickLine={false}` |
| `YAxis` | `tickFormatter={v => 'R$' + (v/1000).toFixed(1) + 'k'}` `width={64}` |
| `CartesianGrid` | `stroke="rgba(255,255,255,0.04)"` `strokeDasharray="4 4"` `vertical={false}` |
| `Tooltip` | `contentStyle={{ background: 'var(--color-bg-modal)', border: '1px solid var(--color-border-medium)', borderRadius: 10, fontSize: 12 }}` |

---

### 5.3 Category Donut (`CategoryDonut`)

| Propriedade | Valor |
|---|---|
| Componente | `PieChart` + `Pie` |
| `innerRadius` | `56` |
| `outerRadius` | `88` |
| `paddingAngle` | `2` |
| `strokeWidth` | `0` |
| `dataKey` | `"amount"` |
| `nameKey` | `"category"` |
| Label central | Texto SVG customizado com valor total |
| `Tooltip` | Formata como moeda + nome da categoria |
| `Cell` cores | `CATEGORY_COLORS` array (7 cores) |
| Legenda | Custom HTML (não usa componente Legend do Recharts) |

---

### 5.4 Waterfall Chart (`WaterfallChart`)

| Propriedade | Valor |
|---|---|
| Componente | `BarChart` com 2 `Bar` empilhadas |
| `stackId` | `"wf"` em ambas as barras |
| Barra invisível | `dataKey="invisible"` `fill="transparent"` `stackId="wf"` |
| Barra visível | `dataKey="visible"` `stackId="wf"` com `Cell` por cor |
| Cores | Receita: `#00C2AA`, Despesa: `#E84D3D`, Saldo+: `#3B82F6`, Saldo-: `#E84D3D` |
| `radius` | `[4, 4, 0, 0]` na barra visível |
| Altura | `180px` |
| `YAxis` | `tickFormatter={v => 'R$' + (v/1000).toFixed(0) + 'k'}` |

---

### 5.5 Goal Progress Gauge (em `GoalProgressPanel` — Analytics e Dashboard)

| Propriedade | Valor |
|---|---|
| Componente | `RadialBarChart` |
| `innerRadius` | `"60%"` |
| `outerRadius` | `"90%"` |
| `startAngle` | `180` |
| `endAngle` | `0` |
| `dataKey` | `"value"` (0-100, percentual de progresso) |
| Cor < 80% | `var(--color-accent-light)` |
| Cor 80-99% | `#F59E0B` |
| Cor ≥ 100% | `var(--color-expense)` |
| Background | `fill="rgba(255,255,255,0.04)"` |
| `RadialBar` | `cornerRadius={4}` `background` |

---

### 5.6 Savings Rate Radial (Analytics — já existente, mantido)

Sem alterações no componente existente.

---

### 5.7 BarChart Horizontal de Saldo (Relatório)

| Propriedade | Valor |
|---|---|
| Componente | `BarChart` com `layout="vertical"` |
| `dataKey` | `"balance"` |
| `XAxis` | `type="number"` `tickFormatter={v => 'R$' + (v/1000).toFixed(0) + 'k'}` |
| `YAxis` | `type="category"` `dataKey="month"` `width={48}` |
| `Cell` | Verde para balance ≥ 0, vermelho para < 0 |
| `radius` | `[0, 4, 4, 0]` |
| Altura | `220px` |

---

## 6. Estratégia de Dados

### 6.1 Variação vs Mês Anterior (KPI Cards do Dashboard)

Os dados de `month_comparison` do `useAnalytics()` fornecem variação por transação individual. Para calcular variação agregada por tipo (receita total / despesa total):

```typescript
function calcPeriodVariation(
  overview: AnalyticsOverview | null,
  type: 'income' | 'expense'
): { change: number; direction: 'up' | 'down' | 'stable' } {
  if (!overview) return { change: 0, direction: 'stable' };

  const items = overview.month_comparison.filter(c => c.type === type);
  if (items.length === 0) return { change: 0, direction: 'stable' };

  const currentTotal  = items.reduce((s, i) => s + i.current_month, 0);
  const previousTotal = items.reduce((s, i) => s + i.last_month, 0);

  if (previousTotal === 0) return { change: 0, direction: 'stable' };

  const change = Math.round(((currentTotal - previousTotal) / previousTotal) * 100);
  return {
    change,
    direction: change > 0 ? 'up' : change < 0 ? 'down' : 'stable'
  };
}
```

### 6.2 Sparklines dos Últimos 7 Dias

Calculado sobre `allTransactions` do `useTransactions()`, sem fetch adicional:

```typescript
function calcSparkline(
  transactions: Transaction[],
  type: 'income' | 'expense' | 'balance'
): number[] {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(day.getDate() - (6 - i));  // Do mais antigo ao mais recente
    const dayStr = day.toISOString().substring(0, 10);

    const dayTxs = transactions.filter(t => t.date.startsWith(dayStr));

    if (type === 'income')  return dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    if (type === 'expense') return dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    // balance: income - expense do dia
    const inc = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return inc - exp;
  });
}
```

**Taxa de Economia (4º KPI):** Calculada sobre os dados do `useAnalytics()`:
```typescript
const savingsRate = (income > 0) ? Math.round(((income - expenses) / income) * 100) : 0;
```

### 6.3 Agrupamento Temporal de Transações

```typescript
type TemporalLabel = 'Hoje' | 'Ontem' | 'Esta Semana' | 'Este Mês' | string;

function getTemporalLabel(dateStr: string): TemporalLabel {
  const txDate  = new Date(dateStr);
  const now     = new Date();

  const toDay   = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const todayD  = toDay(now);
  const txDay   = toDay(txDate);
  const diffDays = Math.floor((todayD.getTime() - txDay.getTime()) / 86400000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';

  // Início da semana corrente (domingo = 0)
  const weekStart = new Date(todayD);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  if (txDay >= weekStart) return 'Esta Semana';

  // Início do mês corrente
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  if (txDay >= monthStart) return 'Este Mês';

  // Meses anteriores: "Jan 2024", "Dez 2023"...
  const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return `${MONTHS[txDate.getMonth()]} ${txDate.getFullYear()}`;
}
```

### 6.4 Próximo Vencimento de Compromissos

```typescript
function calcNextDue(c: Commitment): Date {
  const start     = new Date(c.start_date);
  const daysAdded = c.paid_installments * 30;
  return new Date(start.getTime() + daysAdded * 86400000);
}

function daysUntilDue(c: Commitment): number {
  const due   = calcNextDue(c);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
}
```

### 6.5 Insights Computados Localmente

| Insight | Fonte | Cálculo |
|---|---|---|
| Maior categoria do mês | `overview.category_breakdown[0]` | Primeiro item após sort por `amount desc` |
| Economia vs mês anterior | `month_comparison` | `((currentBalance - prevBalance) / prevBalance) * 100` |
| Dias até próximo compromisso | `commitments` ativo com menor `calcNextDue` | `daysUntilDue(sorted[0])` |
| Categoria com maior crescimento | `month_comparison` filtrado por `expense`, sort por `diff_pct desc` | `items[0]` |

Quando dados ausentes (overview null, commitments vazio): exibe `"—"` sem erro de runtime.

### 6.6 Dados para AnalyticsKpiStrip

Os 6 KPIs da faixa são calculados diretamente sobre `overview.data`:

```typescript
const totalIncome    = evolution.reduce((s, m) => s + m.income, 0);
const totalExpenses  = evolution.reduce((s, m) => s + m.expenses, 0);
const netBalance     = totalIncome - totalExpenses;
const savingsRate    = totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : 0;
const topCategory    = breakdown[0]?.category ?? '—';
const avgMonthlyExp  = evolution.length > 0 ? totalExpenses / evolution.length : 0;
```

---

## 7. Dependências Entre Componentes

```
App.tsx
└── Sidebar  (Sidebar.tsx)
    [sem dependência de hooks de dados]

Dashboard.tsx
├── useTransactions()    → allTransactions
│   ├── KpiCard ×4
│   │   └── calcSparkline(allTransactions)
│   │   └── calcPeriodVariation(overview)
│   ├── CashFlowChart    → allTransactions (calcula 7d/30d localmente)
│   ├── TransactionGroup → allTransactions.slice(0,20)
│   └── FinancialHeatmap → allTransactions
├── useAnalytics()       → overview.data
│   ├── KpiCard ×4       → overview.data.month_comparison
│   ├── CashFlowChart    → overview.data.monthly_evolution (período 12m)
│   ├── CategoryDonut    → overview.data.category_breakdown
│   ├── GoalProgressPanel (já existente)
│   ├── InsightCard      → overview.data (tudo)
│   └── WaterfallChart   → calcula income/expenses do mês atual via allTransactions
├── commitmentService.getAll()   → commitments (fetch separado em useEffect)
│   ├── UpcomingCommitments → commitments
│   ├── FinancialCalendar   → commitments + allTransactions
│   └── InsightCard         → commitments[0] (próximo vencimento)
└── useCategories()      → para dropdown de filtro (já existente)

AnalyticsDashboard.tsx
├── useAnalytics()       → overview.data (já existente)
│   ├── AnalyticsKpiStrip   → overview.data (novo)
│   ├── TopItemsList ×2     → overview.data.month_comparison (novo)
│   ├── WaterfallChart      → overview.data.monthly_evolution[último] (novo)
│   └── [todos os gráficos existentes mantidos]

TransacoesPage.tsx
├── useTransactions()    → allTransactions (já existente)
│   └── TransactionGroup → allTransactions (agrupado localmente)
└── useAnalytics()       → overview.data.month_comparison (já existente)

CompromissosPage.tsx
└── commitmentService.getAll()  → items (já existente)
    └── calcNextDue(item)       → próximo vencimento (novo cálculo)

RelatorioPage.tsx
└── annualReportService.getAnnualReport(year) → report (já existente)
    └── [novos KPI cards computados sobre report]
```

---

## 8. Ordem de Implementação

### Prioridade 1 — Zero Risco (sem lógica de dados nova)
1. **Sidebar** — ajuste de width (220px) + 3 zonas com dividers + estado ativo aprimorado
2. **global.scss** — adicionar `.chip`, `.section-label` utilitários

### Prioridade 2 — Baixo Risco (dados existentes, refatoração de estilos)
3. **CompromissosPage** — criar `CompromissosPage.module.scss`, adicionar `calcNextDue`, alerta header
4. **RelatorioPage** — novos KPI cards, BarChart horizontal, coluna variação na tabela

### Prioridade 3 — Risco Médio (novos componentes isolados)
5. **KpiCard.tsx** — novo componente, sem dependência externa
6. **WaterfallChart.tsx** — novo componente, props simples
7. **AnalyticsKpiStrip.tsx** — novo componente, dados do useAnalytics já disponíveis
8. **TopItemsList.tsx** — novo componente, dados do useAnalytics já disponíveis
9. **AnalyticsDashboard** — integrar os 2 novos componentes + fechar gaps do grid

### Prioridade 4 — Risco Médio (novos componentes com lógica de dados)
10. **TransactionGroup.tsx** — novo componente, algoritmo de agrupamento local
11. **TransacoesPage** — integrar TransactionGroup, chips de filtro, mini-indicadores

### Prioridade 5 — Risco Alto (Dashboard — maior quantidade de mudanças)
12. **CashFlowChart.tsx** — novo componente, lógica de 3 períodos
13. **CategoryDonut.tsx** — novo componente, dados do Analytics
14. **FinancialHeatmap.tsx** — novo componente, dados das transações
15. **FinancialCalendar.tsx** — novo componente, dados misto (transações + compromissos)
16. **InsightCard.tsx** — novo componente, lógica de insights locais
17. **UpcomingCommitments.tsx** — novo componente, fetch de compromissos
18. **Dashboard.tsx + Dashboard.module.scss** — orquestração final, novo grid, integração de todos os componentes

---

## 9. Tratamento de Erros

### Loading States
- Todos os novos componentes aceitam `isLoading?: boolean` e renderizam `<div className="skeleton" />` com mesmas dimensões do conteúdo real para evitar layout shift
- `KpiCard`: skeleton 3 barras empilhadas simulando label + value + sparkline
- `AnalyticsKpiStrip`: skeleton de 6 mini-cards com `animationDelay` escalonado
- `UpcomingCommitments`: skeleton de 3 itens

### Dados Ausentes
- Todos os cálculos de variação retornam `"—"` quando `month_comparison` está vazio (Requisito 18.6)
- `InsightCard` renderiza itens apenas quando o dado fonte não é null/undefined
- `UpcomingCommitments` retorna `null` quando não há compromissos ativos (oculta a seção)
- `CashFlowChart` exibe mensagem inline quando o array de dados resultante está vazio

### Erros de API
- Componentes que fazem fetch próprio (ex: `commitmentService.getAll()` no Dashboard) encapsulam em `try/catch` e exibem estado de erro via classe `.errorState` já definida no AnalyticsDashboard

---

## 10. Estratégia de Testes

Esta feature é predominantemente de **UI/visual** — refatoração de componentes React, layouts CSS e visualizações Recharts. PBT não se aplica aqui pois:

- Os componentes são renderizações visuais sem lógica pura de transformação de dados testável via propriedades universais
- As funções de cálculo (sparkline, agrupamento temporal, próximo vencimento) são utilitários simples
- Não há parsers, serializadores ou algoritmos de negócio complexos sendo introduzidos

**Estratégia de teste recomendada:**

1. **Testes unitários** para as funções utilitárias puras:
   - `getTemporalLabel(dateStr)` — testar os 5 ramos (Hoje, Ontem, Esta Semana, Este Mês, mês anterior)
   - `calcNextDue(commitment)` — testar com `paid_installments` = 0, 1, N
   - `calcSparkline(transactions, type)` — testar os 3 tipos e array vazio
   - `calcPeriodVariation(overview, type)` — testar previousTotal = 0, positivo, negativo
   - `groupTransactions(transactions)` — testar agrupamento com datas mistas

2. **Testes de snapshot** para os novos componentes visuais:
   - `KpiCard`, `AnalyticsKpiStrip`, `TopItemsList`, `WaterfallChart`

3. **Testes de integração** para os fluxos críticos:
   - Botão "Pagar parcela" em `UpcomingCommitments` chama `commitmentService.pay()`
   - Toggle de período em `CashFlowChart` re-renderiza com dados corretos
   - Agrupamento temporal em `TransactionGroup` com transações de múltiplos dias

**Framework sugerido:** Vitest + Testing Library (já compatível com Vite/React 18)

---

## 11. Decisões de Design Relevantes

| Decisão | Escolha | Justificativa |
|---|---|---|
| Sparkline com dimensões fixas | `width={64} height={24}` sem `ResponsiveContainer` | Evita reflow em cards com flex layout |
| Agrupamento temporal sem date-fns | Cálculos com `Date` nativo | Não adicionar dependência nova |
| Heatmap com divs (não SVG/Recharts) | `display: grid` de divs | Recharts não tem componente nativo de heatmap; divs são mais simples e leves |
| Waterfall com 2 Bars empilhadas | `stackId="wf"` com barra transparente | Técnica padrão Recharts para waterfall; evita biblioteca externa |
| Dados de compromissos no Dashboard | `commitmentService.getAll()` em `useEffect` local | Compromissos não têm hook dedicado; fetch direto é simples e não duplica lógica |
| KpiStrip com overflow-x auto | Faixa horizontal rolável | 6 KPIs compactos cabem em desktop; em mobile rolam sem quebrar grid |
| Grid do Dashboard com 7 seções explícitas | Cada seção tem classe CSS própria | Facilita colapso responsivo independente por seção sem affecting other sections |
| `$sidebar-width: 220px` como override local | Definido em `Sidebar.module.scss` | Não altera `_variables.scss` conforme Requisito 19.1 |
