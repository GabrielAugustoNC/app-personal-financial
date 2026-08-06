# Design — Period Selector: Month-Based Selection

## 1. New Type (wallet.ts addition)

Add to frontend/src/types/wallet.ts:

export interface MonthSelection {
  year  : number;
  months: number[];
}

Keep existing Period, PERIOD_OPTIONS, PERIOD_DAYS unchanged.

## 2. New Utility Functions (financialCalculations.ts additions)

### getAvailableYears(transactions)
Returns distinct years from transactions, sorted descending.

### getAvailableMonths(transactions, year)
Returns distinct month indices 0-11 for the given year, sorted ascending.

### getDefaultMonthSelection(transactions)
Finds the latest transaction date and returns { year, months: [latestMonth] }.
Falls back to current month if no transactions.

### filterByMonthSelection(transactions, selection)
Filters transactions where year matches and month index is in selection.months.

### calcVariationFromTransactions(transactions, type)
- Groups total by "YYYY-MM" key
- Finds most recent key (reference)
- Finds predecessor key (comparison)
- Returns PeriodVariation & { referenceMonthLabel: string }
- referenceMonthLabel is like "Jun", "Jan", etc.

## 3. MonthSelector Component

New files:
- frontend/src/components/MonthSelector/MonthSelector.tsx
- frontend/src/components/MonthSelector/MonthSelector.module.scss

Props:
  selection: MonthSelection
  onChange: (s: MonthSelection) => void
  transactions: Transaction[]

Layout (fits inline in header area):
  [ < ] 2026 [ > ]   Jan Feb Mar Apr Mai Jun Jul Ago Set Out Nov Dez   Todos

- Only months with data are rendered
- Selected months use accent color
- Todos = select all available; if all selected acts as Limpar

## 4. CashFlowChart Changes

Add prop: selection: MonthSelection
Remove: internal period state, 3-button toggle
Logic:
  - 1 month selected -> daily points for that month
  - multiple months -> one aggregated point per month

## 5. Files Modified

wallet.ts - add MonthSelection interface
financialCalculations.ts - add 5 new functions
MonthSelector/MonthSelector.tsx - NEW
MonthSelector/MonthSelector.module.scss - NEW
CashFlowChart.tsx - accept selection prop, remove toggle
Dashboard.tsx - MonthSelector + new variation logic
AnalyticsDashboard.tsx - MonthSelector replaces PeriodSelector
TransacoesPage.tsx - MonthSelector replaces PeriodSelector
