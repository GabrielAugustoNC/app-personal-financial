// ============================================================
// TransacoesPage — página dedicada ao histórico de transações
// e ao comparativo mensal vs mês anterior.
// Ocupa toda a área disponível, sem divisão de grid com outros cards.
// ============================================================

import { useMemo, useState } from 'react';
import type {
  Transaction,
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionFilter,
  TransactionType,
} from '@/types';
import type { Period }            from '@/types/wallet';
import type { TransactionComparison } from '@/types/analytics';
import { PERIOD_DAYS }            from '@/types/wallet';
import { useTransactions, PAGE_SIZE } from '@/hooks/useTransactions';
import { useCategories }          from '@/hooks/useCategories';
import { useAnalytics }           from '@/hooks/useAnalytics';
import { categoryService }        from '@/services/categoryService';
import { transactionService }     from '@/services/transactionService';
import { TransactionList }        from '@/components/TransactionList/TransactionList';
import { TransactionForm }        from '@/components/TransactionForm/TransactionForm';
import { CardDetailModal }        from '@/components/CardDetailModal/CardDetailModal';
import { Paginator }              from '@/components/Paginator/Paginator';
import { PeriodSelector }         from '@/components/PeriodSelector/PeriodSelector';
import { formatCurrency }         from '@/utils/format';
import styles from './TransacoesPage.module.scss';
import {
  Plus, SlidersHorizontal, X, RotateCcw,
  ArrowDownCircle, ArrowUpCircle, List,
  ArrowUpRight, ArrowDownRight, Minus,
} from 'lucide-react';

type ModalMode = 'create' | 'edit' | null;

interface FilterDraft {
  type: TransactionType | '';
  category: string; title: string;
  start_date: string; end_date: string;
  tag: string;
}
const EMPTY_DRAFT: FilterDraft = { type: '', category: '', title: '', start_date: '', end_date: '', tag: '' };

function draftToFilter(d: FilterDraft): TransactionFilter {
  const f: TransactionFilter = {};
  if (d.type)       f.type       = d.type;
  if (d.category)   f.category   = d.category;
  if (d.title)      f.title      = d.title;
  if (d.start_date) f.start_date = d.start_date;
  if (d.end_date)   f.end_date   = d.end_date;
  if (d.tag)        f.tag        = d.tag;
  return f;
}

function countActiveFilters(d: FilterDraft): number {
  return [d.type, d.category, d.title, d.start_date, d.end_date, d.tag].filter(Boolean).length;
}

function filterByPeriod(transactions: Transaction[], period: Period): Transaction[] {
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - PERIOD_DAYS[period]);
  return transactions.filter(t => new Date(t.date) >= cutoff);
}

// TrendIcon — seta direcional para o comparativo
function TrendIcon({ trend }: { trend: string }) {
  if (trend === 'up')   return <ArrowUpRight   size={14} style={{ color: '#FF5B7F' }} />;
  if (trend === 'down') return <ArrowDownRight  size={14} style={{ color: '#00D9A3' }} />;
  return <Minus size={14} style={{ color: '#8888AA' }} />;
}

export function TransacoesPage() {
  // ---- Transações ----
  const {
    allTransactions, status,
    createTransaction, updateTransaction, deleteTransaction,
    setFilter, refetch,
  } = useTransactions();

  const [modalMode, setModalMode]             = useState<ModalMode>(null);
  const [editTarget, setEditTarget]           = useState<Transaction | null>(null);
  const [filterOpen, setFilterOpen]           = useState(false);
  const [draft, setDraft]                     = useState<FilterDraft>(EMPTY_DRAFT);
  const [quickFilter, setQuickFilter]         = useState<TransactionFilter>({});
  const [period, setPeriod]                   = useState<Period>('1m');
  const [currentPage, setCurrentPage]         = useState(1);
  const [cardDetailTarget, setCardDetailTarget] = useState<Transaction | null>(null);

  const { categories, expenseCategories, incomeCategories } = useCategories();
  const allCategoryNames = categories.map(c => c.name);
  const categoryOptions =
    draft.type === 'income'  ? incomeCategories  :
    draft.type === 'expense' ? expenseCategories :
    [...incomeCategories, ...expenseCategories];

  const activeCount  = countActiveFilters(draft);
  const isLoading    = status === 'loading' || status === 'idle';

  const periodFiltered = useMemo(
    () => filterByPeriod(allTransactions, period),
    [allTransactions, period]
  );

  const totalItems  = periodFiltered.length;
  const totalPages  = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return periodFiltered.slice(start, start + PAGE_SIZE);
  }, [periodFiltered, currentPage]);

  function handleQuickFilter(filter: TransactionFilter): void {
    setQuickFilter(filter); setDraft(EMPTY_DRAFT);
    setFilterOpen(false); setFilter(filter); setCurrentPage(1);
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
    setQuickFilter({}); setFilter(draftToFilter(draft));
    setFilterOpen(false); setCurrentPage(1);
  }

  function clearFilters(): void {
    setDraft(EMPTY_DRAFT); setQuickFilter({});
    setFilter({}); setCurrentPage(1);
  }

  function openCreate(): void  { setEditTarget(null); setModalMode('create'); }
  function openEdit(t: Transaction): void { setEditTarget(t); setModalMode('edit'); }
  function closeModal(): void  { setModalMode(null); setEditTarget(null); }

  async function handleSubmit(input: CreateTransactionInput | UpdateTransactionInput): Promise<void> {
    if (modalMode === 'edit' && editTarget)
      await updateTransaction(editTarget.id, input as UpdateTransactionInput);
    else
      await createTransaction(input as CreateTransactionInput);
  }

  async function handleCategoryChange(transaction: Transaction, newCategory: string): Promise<void> {
    await transactionService.update(transaction.id, { category: newCategory });
    await categoryService.bulkUpdate({ reference_title: transaction.title, new_category: newCategory });
    await refetch();
  }

  // ---- Comparativo ----
  const { overview } = useAnalytics();
  const comparison: TransactionComparison[] = overview.data?.month_comparison ?? [];

  const expenseComparisons = comparison.filter(c => c.type === 'expense');
  const incomeComparisons  = comparison.filter(c => c.type === 'income');

  return (
    <div className={styles.page}>
      {/* ---- Header ---- */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Transações</h1>
          <p className={styles.subtitle}>
            {isLoading ? 'Carregando...' : `${totalItems} transações no período`}
          </p>
        </div>
        <div className={styles.actions}>
          {/* Quick filters */}
          <div className={styles.quickFilters}>
            {[
              { label: 'Todas',    filter: {},                                     icon: <List size={13} /> },
              { label: 'Receitas', filter: { type: 'income'  as TransactionType }, icon: <ArrowDownCircle size={13} /> },
              { label: 'Despesas', filter: { type: 'expense' as TransactionType }, icon: <ArrowUpCircle size={13} /> },
            ].map(q => (
              <button
                key={q.label}
                className={`${styles.quickBtn} ${isQuickActive(q.filter) ? styles.quickActive : ''}`}
                onClick={() => handleQuickFilter(q.filter)}
              >
                {q.icon}{q.label}
              </button>
            ))}
          </div>
          <button
            className={`${styles.filterBtn} ${filterOpen ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterOpen(v => !v)}
          >
            <SlidersHorizontal size={14} />
            Filtros
            {activeCount > 0 && <span className={styles.filterBadge}>{activeCount}</span>}
          </button>
          {activeCount > 0 && (
            <button className={styles.clearBtn} onClick={clearFilters}>
              <RotateCcw size={13} />
            </button>
          )}
          <button className={styles.newBtn} onClick={openCreate}>
            <Plus size={14} /> Nova Transação
          </button>
        </div>
      </header>

      {/* ---- Filtros avançados ---- */}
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
              <input name="title" type="text" className={styles.filterInput} value={draft.title}
                onChange={handleDraftChange} placeholder="Buscar..." />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Data inicial</label>
              <input name="start_date" type="date" className={styles.filterInput}
                value={draft.start_date} onChange={handleDraftChange} />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Data final</label>
              <input name="end_date" type="date" className={styles.filterInput}
                value={draft.end_date} onChange={handleDraftChange} />
            </div>
            <div className={styles.filterField}>
              <label className={styles.filterLabel}>Tag</label>
              <input name="tag" type="text" className={styles.filterInput}
                value={draft.tag} onChange={handleDraftChange} placeholder="Ex: viagem, fixo..." />
            </div>
          </div>
          <div className={styles.filterActions}>
            <button className={styles.cancelFilterBtn} onClick={() => setFilterOpen(false)}>
              <X size={13} />Fechar
            </button>
            <button className={styles.applyBtn} onClick={applyFilters}>Aplicar</button>
          </div>
        </div>
      )}

      {/* ---- Lista de transações ---- */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Histórico</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className={styles.count}>
              {totalItems} {totalItems === 1 ? 'item' : 'itens'}
            </span>
            <PeriodSelector value={period} onChange={p => { setPeriod(p); setCurrentPage(1); }} />
          </div>
        </div>

        <TransactionList
          transactions={paginatedItems}
          isLoading={isLoading}
          categories={allCategoryNames}
          onEdit={openEdit}
          onDelete={deleteTransaction}
          onCategoryChange={handleCategoryChange}
          onOpenCardDetails={t => setCardDetailTarget(t)}
        />

        <Paginator
          page={currentPage}
          totalPages={totalPages}
          total={totalItems}
          limit={PAGE_SIZE}
          onChange={setCurrentPage}
        />
      </div>

      {/* ---- Comparativo vs mês anterior ---- */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Comparativo vs mês anterior</h2>
        </div>

        {overview.status === 'loading' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 52, borderRadius: 10 }} />
            ))}
          </div>
        ) : comparison.length === 0 ? (
          <p className={styles.empty}>Sem dados comparativos disponíveis.</p>
        ) : (
          <>
            {[
              { label: 'Despesas', items: expenseComparisons },
              { label: 'Receitas', items: incomeComparisons  },
            ].map(group => group.items.length > 0 && (
              <div key={group.label} className={styles.compGroup}>
                <span className={styles.compGroupLabel}>{group.label}</span>
                <div className={styles.compTable}>
                  <div className={styles.compHead}>
                    <span>Título</span>
                    <span>Mês ant.</span>
                    <span>Este mês</span>
                    <span>Variação</span>
                  </div>
                  {group.items.map((item, i) => (
                    <div key={i} className={styles.compRow}>
                      <div className={styles.compInfo}>
                        <span className={styles.compTitle}>{item.title}</span>
                        <span className={styles.compCat}>{item.category}</span>
                      </div>
                      <span className={`${styles.compVal} mono`}>
                        {item.last_month > 0 ? formatCurrency(item.last_month) : '—'}
                      </span>
                      <span className={`${styles.compVal} mono`}>
                        {item.current_month > 0 ? formatCurrency(item.current_month) : '—'}
                      </span>
                      <div className={styles.compTrend}>
                        <TrendIcon trend={item.trend} />
                        <span
                          className={`${styles.compPct} mono`}
                          style={{
                            color: item.trend === 'up'   ? 'var(--color-expense)'
                                 : item.trend === 'down' ? 'var(--color-income)'
                                 : 'var(--color-text-muted)',
                          }}
                        >
                          {item.diff_pct !== 0 ? `${item.diff_pct > 0 ? '+' : ''}${item.diff_pct}%` : 'Estável'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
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
