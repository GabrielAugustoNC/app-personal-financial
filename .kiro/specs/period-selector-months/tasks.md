# Tasks — Period Selector: Month-Based Selection

## Tasks

- [x] 1. Add MonthSelection type to wallet.ts
  - Open frontend/src/types/wallet.ts
  - Add after existing interfaces: export interface MonthSelection { year: number; months: number[]; }
  - Keep all existing types (Period, PERIOD_OPTIONS, PERIOD_DAYS) untouched
  - _Requirements: 1.1_

- [x] 2. Add utility functions to financialCalculations.ts
  - Open frontend/src/utils/financialCalculations.ts
  - Add import: import type { MonthSelection } from '@/types/wallet';
  - Add getAvailableYears(transactions: Transaction[]): number[] — returns distinct years sorted descending
  - Add getAvailableMonths(transactions: Transaction[], year: number): number[] — returns distinct month indices 0-11 for that year sorted ascending
  - Add getDefaultMonthSelection(transactions: Transaction[]): MonthSelection — returns { year, months: [latestMonth] } based on most recent transaction; falls back to { year: currentYear, months: [currentMonth] } if no transactions
  - Add filterByMonthSelection(transactions: Transaction[], selection: MonthSelection): Transaction[] — filters to year+months match; returns [] if selection.months is empty
  - Add calcVariationFromTransactions(transactions: Transaction[], type: 'income' | 'expense'): PeriodVariation & { referenceMonthLabel: string } — groups by YYYY-MM key, finds most recent month with data vs predecessor, returns percentage change + month label abbreviation (Jan/Fev/Mar etc)
  - Keep existing calcPeriodVariation unchanged
  - _Requirements: 1.2, 1.3, 3.1, 4.1-4.6_

- [x] 3. Create MonthSelector component and SCSS
  - Create frontend/src/components/MonthSelector/MonthSelector.tsx
  - Create frontend/src/components/MonthSelector/MonthSelector.module.scss
  - Props: selection: MonthSelection, onChange: (s: MonthSelection) => void, transactions: Transaction[]
  - Import MonthSelection from @/types/wallet
  - Import getAvailableYears, getAvailableMonths from @/utils/financialCalculations
  - Import Transaction from @/types/index
  - Import ChevronLeft, ChevronRight from lucide-react
  - Import styles from ./MonthSelector.module.scss
  - Internal state: displayYear (number) initialized from selection.year
  - MONTH_LABELS constant: ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
  - Compute availableYears = getAvailableYears(transactions)
  - Compute availableMonths = getAvailableMonths(transactions, displayYear)
  - allSelected = availableMonths.every(m => selection.year === displayYear && selection.months.includes(m))
  - Year nav: prev button (disabled if no earlier year with data), year label, next button
  - When year changes via nav: update displayYear AND call onChange with { year: newYear, months: all available months for newYear }
  - Month chips: map over MONTH_LABELS with index; only render chip if availableMonths.includes(index); isSelected = selection.year === displayYear && selection.months.includes(index)
  - Click month: if selected remove from months; if not add to months; year = displayYear
  - Todos chip: if allSelected -> onChange({ year: displayYear, months: [] }); else onChange({ year: displayYear, months: availableMonths })
  - SCSS uses @use '../../styles/variables' as * and @use '../../styles/mixins' as *
  - Wrapper: display flex, align-items center, gap 8px, flex-wrap wrap
  - Year section: display flex, align-items center, gap 4px
  - yearBtn: small button, no background, color text-muted, hover text-primary
  - yearLabel: font-weight 700, font-size 0.85rem, color text-primary, min-width 40px, text-align center
  - monthChipsRow: display flex, gap 4px, flex-wrap wrap
  - chip: display inline-flex, padding 4px 10px, border-radius radius-full, font-size 0.75rem, font-weight 600, border 1px solid color-border, background transparent, color text-muted, cursor pointer, transition all transition-fast
  - chip.active: background color-accent, color #fff, border-color color-accent, box-shadow shadow-accent
  - chip.todos: border-color color-border-medium, color text-secondary
  - chip:hover (when not active): border-color color-border-strong, color text-primary
  - _Requirements: 2.1-2.6_

- [x] 4. Update CashFlowChart.tsx to use MonthSelection
  - Open frontend/src/components/Dashboard/CashFlowChart.tsx
  - Add imports: MonthSelection from @/types/wallet, filterByMonthSelection from @/utils/financialCalculations
  - Change CashFlowChartProps: add selection: MonthSelection (keep transactions: Transaction[])
  - Remove: local type Period = '7d' | '30d' | '12m', const [period, setPeriod] = useState<Period>('30d'), PERIOD_LABELS constant, the toggle buttons JSX block
  - Replace data computation with:
    MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
    If selection.months.length === 1: build daily points for that specific month/year
      - Get first and last day of the selected month
      - Iterate each day from 1 to last day of month
      - Filter transactions for that day
    If selection.months.length > 1 or === 0: build one aggregated point per selected month
      - Sort selection.months ascending
      - For each month index: sum income and expenses from filterByMonthSelection filtered further to just that month
      - label = MONTH_LABELS[monthIndex]
    In both cases compute running balance (saldo acumulado)
  - Remove the .header / .toggleRow / .toggleBtn JSX; keep chart title and chart
  - Keep ComposedChart, Area, Line, defs, gradients, CartesianGrid, XAxis, YAxis, Tooltip, Legend all unchanged
  - _Requirements: 5.1-5.4_

- [x] 5. Update Dashboard.tsx to use MonthSelector
  - Open frontend/src/components/Dashboard/Dashboard.tsx
  - Add imports at top: MonthSelector from @/components/MonthSelector/MonthSelector, MonthSelection from @/types/wallet, getDefaultMonthSelection + filterByMonthSelection + calcVariationFromTransactions from @/utils/financialCalculations
  - Remove imports: Period from @/types/wallet, PERIOD_DAYS from @/types/wallet (if only used for filterByPeriod)
  - Remove functions: getPeriodCutoff, filterByPeriod
  - Remove state: const [chartPeriod] = useState<Period>('1m')
  - Add state: const [monthSelection, setMonthSelection] = useState<MonthSelection>({ year: new Date().getFullYear(), months: [] })
  - Add useEffect that watches allTransactions: when allTransactions.length > 0 AND monthSelection.months.length === 0, call setMonthSelection(getDefaultMonthSelection(allTransactions))
  - Change periodFiltered computation: const periodFiltered = useMemo(() => filterByMonthSelection(allTransactions, monthSelection), [allTransactions, monthSelection])
  - Change incomeVar: const incomeVar = calcVariationFromTransactions(allTransactions, 'income')
  - Change expenseVar: const expenseVar = calcVariationFromTransactions(allTransactions, 'expense')
  - Update KPI insight texts:
    Receita: incomeVar.direction === 'up' ? `Acima de ${incomeVar.referenceMonthLabel}` : incomeVar.direction === 'down' ? `Abaixo de ${incomeVar.referenceMonthLabel}` : 'Estável no período'
    Despesas: expenseVar.direction === 'down' ? `Abaixo de ${expenseVar.referenceMonthLabel}` : expenseVar.direction === 'up' ? `Acima de ${expenseVar.referenceMonthLabel}` : 'Estável no período'
  - Add MonthSelector in header: place <MonthSelector selection={monthSelection} onChange={(s) => { setMonthSelection(s); setCurrentPage(1); }} transactions={allTransactions} /> inside .headerActions div, right before the divider
  - Pass selection={monthSelection} to <CashFlowChart transactions={allTransactions} selection={monthSelection} />
  - Keep ALL other logic untouched: CRUD, filter panel, quick filters, commitments, modals, sparklines, WaterfallChart, CategoryDonut, etc.
  - _Requirements: 1.3, 1.4, 3.1-3.3, 4.1-4.6_

- [x] 6. Update AnalyticsDashboard.tsx to use MonthSelector
  - Open frontend/src/components/Analytics/AnalyticsDashboard.tsx
  - Add imports: MonthSelector from @/components/MonthSelector/MonthSelector, MonthSelection from @/types/wallet, getDefaultMonthSelection + filterByMonthSelection from @/utils/financialCalculations, useTransactions from @/hooks/useTransactions
  - Inside AnalyticsDashboard function body (after existing hooks), add:
    const { allTransactions } = useTransactions()
    const [monthSelection, setMonthSelection] = useState<MonthSelection>({ year: new Date().getFullYear(), months: [] })
    useEffect to set default when allTransactions loads (same pattern as Dashboard)
  - Replace <PeriodSelector value={period} onChange={setPeriod} /> with <MonthSelector selection={monthSelection} onChange={setMonthSelection} transactions={allTransactions} />
  - Remove import of PeriodSelector
  - Keep useAnalytics(), period, setPeriod and ALL existing charts, PDF export, data processing untouched
  - _Requirements: 2.6_

- [x] 7. Update TransacoesPage.tsx to use MonthSelector
  - Open frontend/src/pages/TransacoesPage.tsx
  - Add imports: MonthSelector from @/components/MonthSelector/MonthSelector, MonthSelection from @/types/wallet, getDefaultMonthSelection + filterByMonthSelection from @/utils/financialCalculations
  - Remove imports: PeriodSelector from @/components/PeriodSelector/PeriodSelector, Period type from @/types/wallet (keep TransactionComparison), PERIOD_DAYS from @/types/wallet
  - Remove: const [period, setPeriod] = useState<Period>('1m') and the filterByPeriod function definition
  - Add: const [monthSelection, setMonthSelection] = useState<MonthSelection>({ year: new Date().getFullYear(), months: [] })
  - Add useEffect to set default when allTransactions loads
  - Change periodFiltered: use filterByMonthSelection(allTransactions, monthSelection)
  - Replace <PeriodSelector value={period} onChange={p => { setPeriod(p); setCurrentPage(1); }} /> with <MonthSelector selection={monthSelection} onChange={(s) => { setMonthSelection(s); setCurrentPage(1); }} transactions={allTransactions} />
  - Keep chip filters (activeChipCategory), paginator, comparativo section, CRUD modals ALL untouched
  - _Requirements: 2.6, 3.1_
