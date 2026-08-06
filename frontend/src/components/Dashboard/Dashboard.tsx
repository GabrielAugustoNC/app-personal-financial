// ============================================================
// Dashboard — tela principal com lista paginada de transações.
//
// Fluxo de dados:
//   useTransactions.getAll(filtro) → allTransactions (completo, para gráfico)
//   filterByPeriod(allTransactions) → periodFiltered (para cards e chart)
//   paginação client-side sobre periodFiltered → paginatedItems (para lista)
//
// O Paginator opera sobre periodFiltered — não sobre allTransactions —
// para que o contador e as páginas reflitam o período selecionado.
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import type {
  Transaction,
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionFilter,
  TransactionType,
  TransactionSummary,
} from '@/types';
import { useTransactions, PAGE_SIZE } from '@/hooks/useTransactions';
import { useCategories }        from '@/hooks/useCategories';
import { useAnalytics }         from '@/hooks/useAnalytics';
import { commitmentService }    from '@/services/commitmentService';
import type { Commitment }      from '@/types/commitment';
import {
  calcSparkline,
  calcSavingsRate,
  getDefaultMonthSelection,
  filterByMonthSelection,
  calcVariationFromTransactions,
} from '@/utils/financialCalculations';
import { MonthSelector } from '@/components/MonthSelector/MonthSelector';
import type { MonthSelection } from '@/types/wallet';
import { TransactionForm }      from '@/components/TransactionForm/TransactionForm';
import { InsightCard }           from './InsightCard';
import { TransactionGroup }      from './TransactionGroup';
import { UpcomingCommitments }   from './UpcomingCommitments';
import { Paginator }            from '@/components/Paginator/Paginator';
import { CardDetailModal }      from '@/components/CardDetailModal/CardDetailModal';
import { NotificationBanner }   from '@/components/NotificationBanner/NotificationBanner';
import { formatCurrency } from '@/utils/format';
import styles from './Dashboard.module.scss';
import {
  Plus, SlidersHorizontal, X, RotateCcw,
  ArrowDownCircle, ArrowUpCircle, List,
} from 'lucide-react';
import { KpiCard }           from './KpiCard';
import { CashFlowChart }     from './CashFlowChart';
import { CategoryDonut }     from './CategoryDonut';
import { WaterfallChart }    from './WaterfallChart';
import { FinancialHeatmap }  from './FinancialHeatmap';
import { FinancialCalendar } from './FinancialCalendar';
import {
  TrendingUp, TrendingDown, Wallet, PiggyBank,
} from 'lucide-react';
import { GoalProgressPanel } from '@/components/Analytics/GoalProgress';

type ModalMode = 'create' | 'edit' | null;

interface QuickFilter {
  label  : string;
  filter : TransactionFilter;
  icon   : React.ReactNode;
  accent : 'default' | 'income' | 'expense';
}

const QUICK_FILTERS: QuickFilter[] = [
  { label: 'Todas',    filter: {},                                   icon: <List size={14} />,           accent: 'default' },
  { label: 'Receitas', filter: { type: 'income'  as TransactionType }, icon: <ArrowDownCircle size={14} />, accent: 'income'  },
  { label: 'Despesas', filter: { type: 'expense' as TransactionType }, icon: <ArrowUpCircle size={14} />,  accent: 'expense' },
];

interface FilterDraft {
  type: TransactionType | ''; category: string;
  title: string; start_date: string; end_date: string;
}
const EMPTY_DRAFT: FilterDraft = { type: '', category: '', title: '', start_date: '', end_date: '' };

function draftToFilter(d: FilterDraft): TransactionFilter {
  const f: TransactionFilter = {};
  if (d.type)       f.type       = d.type;
  if (d.category)   f.category   = d.category;
  if (d.title)      f.title      = d.title;
  if (d.start_date) f.start_date = d.start_date;
  if (d.end_date)   f.end_date   = d.end_date;
  return f;
}

function countActiveFilters(d: FilterDraft): number {
  return [d.type, d.category, d.title, d.start_date, d.end_date].filter(Boolean).length;
}

// Calcula o resumo financeiro a partir de um array de transações
function computeSummary(transactions: Transaction[]): TransactionSummary {
  let totalIncome = 0, totalExpenses = 0;
  for (const t of transactions) {
    if (t.type === 'income') totalIncome   += t.amount;
    else                      totalExpenses += t.amount;
  }
  return {
    total_income   : Math.round(totalIncome   * 100) / 100,
    total_expenses : Math.round(totalExpenses * 100) / 100,
    balance        : Math.round((totalIncome - totalExpenses) * 100) / 100,
    count          : transactions.length,
  };
}

export function Dashboard() {
  const {
    allTransactions,
    status,
    createTransaction, updateTransaction,
    setFilter, refetch,
  } = useTransactions();

  const [modalMode, setModalMode]           = useState<ModalMode>(null);
  const [editTarget, setEditTarget]         = useState<Transaction | null>(null);
  const [filterOpen, setFilterOpen]         = useState<boolean>(false);
  const [draft, setDraft]                   = useState<FilterDraft>(EMPTY_DRAFT);
  const [quickFilter, setQuickFilter]       = useState<TransactionFilter>({});
  const [cardDetailTarget, setCardDetailTarget] = useState<Transaction | null>(null);
  // Página atual é gerenciada localmente sobre o slice de periodFiltered
  const [currentPage, setCurrentPage]       = useState<number>(1);

  const { expenseCategories: expCats, incomeCategories: incCats } = useCategories();
  const activeCount    = countActiveFilters(draft);

  // ---- Novos hooks para o redesign premium ----
  const { overview } = useAnalytics();
  const analyticsData = overview.data;

  // Fetch de compromissos para UpcomingCommitments, InsightCard e FinancialCalendar
  const [commitments, setCommitments]               = useState<Commitment[]>([]);
  const [commitmentsLoading, setCommitmentsLoading] = useState(true);

  useEffect(() => {
    commitmentService.getAll()
      .then(setCommitments)
      .catch(() => setCommitments([]))
      .finally(() => setCommitmentsLoading(false));
  }, []);

  // ---- Month selection state ----
  const [monthSelection, setMonthSelection] = useState<MonthSelection>(
    () => getDefaultMonthSelection([])
  );

  // Auto-select the last month with data once transactions load
  useEffect(() => {
    if (allTransactions.length > 0 && monthSelection.months.length === 0) {
      setMonthSelection(getDefaultMonthSelection(allTransactions));
    }
  }, [allTransactions]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cálculo de sparklines (7 pontos, dos últimos 7 dias)
  const sparkIncome  = useMemo(() => calcSparkline(allTransactions, 'income'),  [allTransactions]);
  const sparkExpense = useMemo(() => calcSparkline(allTransactions, 'expense'), [allTransactions]);
  const sparkBalance = useMemo(() => calcSparkline(allTransactions, 'balance'), [allTransactions]);

  // Variação vs mês anterior
  const incomeVar  = calcVariationFromTransactions(allTransactions, 'income');
  const expenseVar = calcVariationFromTransactions(allTransactions, 'expense');


  const categoryOptions =
    draft.type === 'income'  ? incCats  :
    draft.type === 'expense' ? expCats  :
    [...incCats, ...expCats];

  // 1. Filtra pelo período selecionado (afeta cards, gráfico e lista)
  const periodFiltered = useMemo(
    () => filterByMonthSelection(allTransactions, monthSelection),
    [allTransactions, monthSelection]
  );

  // 2. Paginação client-side sobre periodFiltered
  const totalItems = periodFiltered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return periodFiltered.slice(start, start + PAGE_SIZE);
  }, [periodFiltered, currentPage]);

  // 3. Resumo calculado sobre periodFiltered (reflete período + filtros)
  const periodSummary = useMemo(
    () => computeSummary(periodFiltered),
    [periodFiltered]
  );

  // KPI values calculados sobre o período filtrado (usados pelos cards premium)
  const totalIncome   = periodSummary.total_income;
  const totalExpenses = periodSummary.total_expenses;
  const balance       = periodSummary.balance;
  const savingsRate   = calcSavingsRate(totalIncome, totalExpenses);

  // Função para pagar parcela de compromisso (usada pelo UpcomingCommitments)
  async function handlePayInstallment(id: string): Promise<void> {
    await commitmentService.pay(id);
    const updated = await commitmentService.getAll();
    setCommitments(updated);
  }

  function handleQuickFilter(filter: TransactionFilter): void {
    setQuickFilter(filter);
    setDraft(EMPTY_DRAFT);
    setFilterOpen(false);
    setFilter(filter);
    setCurrentPage(1);
  }

  function isQuickActive(filter: TransactionFilter): boolean {
    return JSON.stringify(filter) === JSON.stringify(quickFilter);
  }

  function handleDraftChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>): void {
    const { name, value } = e.target;
    if (name === 'type') setDraft(prev => ({ ...prev, type: value as TransactionType | '', category: '' }));
    else setDraft(prev => ({ ...prev, [name]: value }));
  }

  function applyFilters(): void {
    setQuickFilter({});
    setFilter(draftToFilter(draft));
    setFilterOpen(false);
    setCurrentPage(1);
  }

  function clearFilters(): void {
    setDraft(EMPTY_DRAFT);
    setQuickFilter({});
    setFilter({});
    setCurrentPage(1);
  }

  function openCreate(): void { setEditTarget(null); setModalMode('create'); }
  function openEdit(t: Transaction): void { setEditTarget(t); setModalMode('edit'); }
  function closeModal(): void { setModalMode(null); setEditTarget(null); }

  async function handleSubmit(input: CreateTransactionInput | UpdateTransactionInput): Promise<void> {
    if (modalMode === 'edit' && editTarget) await updateTransaction(editTarget.id, input as UpdateTransactionInput);
    else await createTransaction(input as CreateTransactionInput);
  }

  const isLoading = status === 'loading' || status === 'idle';

  return (
    <div className={styles.dashboard}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.pageTitle}>Dashboard</h1>
          <p className={styles.pageSubtitle}>
            {isLoading
              ? 'Carregando...'
              : `${totalItems} transações no período`}
          </p>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.quickFilters}>
            {QUICK_FILTERS.map((q) => (
              <button
                key={q.label}
                className={`${styles.quickBtn} ${styles[`quick-${q.accent}`]} ${isQuickActive(q.filter) ? styles.quickActive : ''}`}
                onClick={() => handleQuickFilter(q.filter)}
              >
                {q.icon}{q.label}
              </button>
            ))}
          </div>
          <MonthSelector
            selection={monthSelection}
            onChange={(s) => { setMonthSelection(s); setCurrentPage(1); }}
            transactions={allTransactions}
          />
          <div className={styles.divider} />
          <button
            className={`${styles.filterBtn} ${filterOpen ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterOpen(prev => !prev)}
          >
            <SlidersHorizontal size={15} />
            Filtros
            {activeCount > 0 && <span className={styles.filterBadge}>{activeCount}</span>}
          </button>
          {activeCount > 0 && (
            <button className={styles.clearBtn} onClick={clearFilters} title="Limpar filtros">
              <RotateCcw size={14} />
            </button>
          )}
          <button className={styles.newBtn} onClick={openCreate}>
            <Plus size={15} /> Nova Transação
          </button>
        </div>
      </header>

      {/* Alertas */}
      <NotificationBanner />

      {/* Painel de filtros avançados */}
      {filterOpen && (
        <div className={styles.filterPanel}>
          <div className={styles.filterGrid}>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Tipo</label>
              <select name="type" className={styles.filterSelect} value={draft.type} onChange={handleDraftChange}>
                <option value="">Todos</option>
                <option value="income">Receita</option>
                <option value="expense">Despesa</option>
              </select>
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Categoria</label>
              <select name="category" className={styles.filterSelect} value={draft.category} onChange={handleDraftChange}>
                <option value="">Todas</option>
                {categoryOptions.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Título</label>
              <input name="title" type="text" className={styles.filterInput} value={draft.title} onChange={handleDraftChange} placeholder="Buscar por título..." />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Data inicial</label>
              <input name="start_date" type="date" className={styles.filterInput} value={draft.start_date} onChange={handleDraftChange} />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Data final</label>
              <input name="end_date" type="date" className={styles.filterInput} value={draft.end_date} onChange={handleDraftChange} />
            </div>
          </div>
          <div className={styles.filterActions}>
            <div className={styles.filterActionsRight}>
              <button className={styles.cancelFilterBtn} onClick={() => setFilterOpen(false)}><X size={14} />Fechar</button>
              <button className={styles.applyBtn} onClick={applyFilters}>Aplicar</button>
            </div>
          </div>
        </div>
      )}

      {/* S1 — KPI Grid (4 cards) */}
      <div className={styles.kpiGrid}>
        <KpiCard
          label="Receita Total"
          value={formatCurrency(totalIncome)}
          change={incomeVar.change}
          changeType="income"
          sparkline={sparkIncome}
          insight={incomeVar.referenceMonthLabel ? (incomeVar.direction === 'up' ? `Acima de ${incomeVar.referenceMonthLabel}` : incomeVar.direction === 'down' ? `Abaixo de ${incomeVar.referenceMonthLabel}` : `Estável em ${incomeVar.referenceMonthLabel}`) : 'Sem dados comparativos'}
          icon={<TrendingUp size={14} />}
          isLoading={isLoading}
        />
        <KpiCard
          label="Despesas Totais"
          value={formatCurrency(totalExpenses)}
          change={expenseVar.change}
          changeType="expense"
          sparkline={sparkExpense}
          insight={expenseVar.referenceMonthLabel ? (expenseVar.direction === 'down' ? `Abaixo de ${expenseVar.referenceMonthLabel}` : expenseVar.direction === 'up' ? `Acima de ${expenseVar.referenceMonthLabel}` : `Estável em ${expenseVar.referenceMonthLabel}`) : 'Sem dados comparativos'}
          icon={<TrendingDown size={14} />}
          isLoading={isLoading}
        />
        <KpiCard
          label="Saldo Atual"
          value={formatCurrency(balance)}
          change={0}
          changeType="neutral"
          sparkline={sparkBalance}
          insight={balance >= 0 ? 'Saldo positivo no período' : 'Saldo negativo no período'}
          icon={<Wallet size={14} />}
          isLoading={isLoading}
        />
        <KpiCard
          label="Taxa de Economia"
          value={`${savingsRate}%`}
          change={0}
          changeType={savingsRate > 0 ? 'income' : 'expense'}
          sparkline={sparkBalance}
          insight={savingsRate > 20 ? 'Excelente taxa de poupança' : savingsRate > 0 ? 'Economizando no período' : 'Sem economia este período'}
          icon={<PiggyBank size={14} />}
          isLoading={isLoading}
        />
      </div>

      {/* S2 — Fluxo de Caixa (full width) */}
      <CashFlowChart transactions={allTransactions} selection={monthSelection} />

      {/* S3 — Donut de Categorias + GoalProgress (3fr + 2fr) */}
      <div className={styles.midGrid}>
        <CategoryDonut
          breakdown={analyticsData?.category_breakdown ?? []}
          isLoading={overview.status === 'loading'}
        />
        <div className={styles.premiumCard}>
          <GoalProgressPanel />
        </div>
      </div>

      {/* S4 — Heatmap + Waterfall + Calendar (3 colunas) */}
      <div className={styles.bottomGrid3}>
        <FinancialHeatmap transactions={allTransactions} />
        <div className={styles.premiumCard}>
          <WaterfallChart
            income={totalIncome}
            expenses={totalExpenses}
            balance={balance}
          />
        </div>
        <FinancialCalendar
          transactions={allTransactions}
          commitments={commitments}
        />
      </div>

      {/* S5 — Insights Financeiros (full width) */}
      <InsightCard
        overview={analyticsData ?? null}
        transactions={allTransactions}
        commitments={commitments}
      />

      {/* S6 + S7 — Transações agrupadas + Próximos Compromissos */}
      <div className={styles.transactionsRow}>
        {/* S6 — TransactionGroup */}
        <div className={styles.premiumCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 className={styles.sectionTitle}>Últimas Transações</h2>
            <span className={styles.count}>{totalItems} itens</span>
          </div>
          <TransactionGroup
            transactions={paginatedItems}
            maxItems={PAGE_SIZE}
            onEdit={openEdit}
          />
          <Paginator
            page={currentPage}
            totalPages={totalPages}
            total={totalItems}
            limit={PAGE_SIZE}
            onChange={setCurrentPage}
          />
        </div>

        {/* S7 — UpcomingCommitments */}
        <UpcomingCommitments
          commitments={commitments}
          onPay={handlePayInstallment}
          isLoading={commitmentsLoading}
        />
      </div>

      {/* Modais */}
      {modalMode && (
        <TransactionForm
          onSubmit={handleSubmit}
          onClose={closeModal}
          onRefetch={refetch}
          editData={editTarget}
        />
      )}
      {cardDetailTarget && (
        <CardDetailModal
          transaction={cardDetailTarget}
          onClose={() => setCardDetailTarget(null)}
        />
      )}
    </div>
  );
}
