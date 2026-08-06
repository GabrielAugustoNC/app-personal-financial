# Requirements — Period Selector: Month-Based Selection

## Introduction

Replace the current 7d/30d/12m period selector with a month-chip selector across all screens that show charts. Also fix the period comparison logic to always use the last month with real data vs its predecessor.

## Requirements

### Requirement 1: Month Selection Type

**User Story:** As a user, I want to select one or more specific months to filter my financial data.

#### Acceptance Criteria

1. THE system SHALL provide a MonthSelection type: { year: number; months: number[] } where months is an array of month indices (0=Jan, 11=Dec).
2. THE system SHALL detect which months have transaction data from allTransactions locally.
3. THE system SHALL default to the last month that has transaction data when the app loads.
4. THE system SHALL allow multi-select — selecting multiple months sums their data for KPIs and charts.
5. THE system SHALL allow year selection — available years are derived from transaction dates.

### Requirement 2: MonthSelector Component

**User Story:** As a user, I want to see month chips (Jan, Feb, Mar) instead of 7d/30d/12m buttons.

#### Acceptance Criteria

1. THE MonthSelector SHALL display only months that have at least one transaction as clickable chips.
2. THE MonthSelector SHALL display a year selector (prev/next buttons) to navigate years.
3. WHEN a month chip is clicked, THE MonthSelector SHALL toggle that month's selection.
4. THE MonthSelector SHALL display selected months with accent color highlight.
5. THE MonthSelector SHALL show a "Todos" chip to select all available months for that year.
6. THE MonthSelector SHALL be used in Dashboard, Analytics, and Transacoes pages.

### Requirement 3: Data Filtering by Selected Months

#### Acceptance Criteria

1. THE system SHALL filter allTransactions to only include transactions from the selected { year, months[] }.
2. WHEN no months are selected, THE system SHALL show an empty state.
3. THE filtered data SHALL be used for: KPI totals, CashFlowChart, CategoryDonut, WaterfallChart, TransactionGroup list.

### Requirement 4: Smart Comparison (Last Month With Data vs Predecessor)

#### Acceptance Criteria

1. THE system SHALL add calcVariationFromTransactions(transactions, type) that works purely from transaction data.
2. THE new function SHALL find the most recent month that has transactions (the reference month).
3. THE new function SHALL find the month immediately before the reference month.
4. THE new function SHALL calculate: (referenceTotal - comparisonTotal) / comparisonTotal * 100.
5. WHEN no comparison month exists, THE function SHALL return { change: 0, direction: 'stable' }.
6. THE insight text SHALL use the reference month label (e.g., "Acima de Jun").

### Requirement 5: CashFlowChart Receives Selected Months

#### Acceptance Criteria

1. THE CashFlowChart SHALL accept a MonthSelection prop instead of managing its own period toggle.
2. THE internal 7d/30d/12m toggle SHALL be removed from CashFlowChart.
3. WHEN only 1 month is selected, THE chart SHALL show daily breakdown for that month.
4. WHEN multiple months are selected, THE chart SHALL show one aggregated point per month.
