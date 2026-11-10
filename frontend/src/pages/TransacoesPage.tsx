// ============================================================
// TransacoesPage — histórico de transações redesenhado.
//
// Layout:
//   1. Seletor de ano + meses (todos os 12 meses visíveis)
//   2. KPI strip: Receitas / Despesas / Saldo / Total
//   3. Grade 2 colunas: Receitas (esq) | Despesas (dir)
//   4. Comparativo vs mês anterior (full width)
// ============================================================

import { useMemo, useState } from 'react';
import type {
  Transaction,
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionFilter,
  TransactionType,
} from '@/types';
import type { TransactionComparison } from '@/types/analytics';
import type { MonthSelection }    from '@/types/wallet';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories }          from '@/hooks/useCategories';
import { TransactionForm }        from '@/components/TransactionForm/TransactionForm';
import { CardDetailModal }        from '@/components/CardDetailModal/CardDetailModal';
import { formatCurrency }         from '@/utils/format';
import {
  filterByMonthSelection,
} from '@/utils/financialCalculations';
import { Receipt } from 'lucide-react';
import styles from './TransacoesPage.module.scss';
import {
  Plus, SlidersHorizontal, X, RotateCcw,
  ArrowUpRight, ArrowDownRight, Minus,
  ChevronLeft, ChevronRight,
  TrendingUp, TrendingDown, Wallet, ListChecks,
} from 'lucide-react';
import { getCategoryIcon } from '@/utils/categoryIcons';
const isCardCategory = (c: string) =>
  c.toLowerCase().startsWith('cartão de crédito') ||
  c.toLowerCase().startsWith('cartao de credito');

// ── Constantes ─────────────────────────────────────────────
const MONTH_NAMES  = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MONTH_FULL   = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                      'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

type ModalMode = 'create' | 'edit' | null;

interface FilterDraft {
  type: TransactionType | '';
  category: string; title: string;
  start_date: string; end_date: string;
  tag: string;
}
const EMPTY_DRAFT: FilterDraft = {
  type: '', category: '', title: '', start_date: '', end_date: '', tag: '',
};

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

// ── TrendIcon ──────────────────────────────────────────────
function TrendIcon({ trend, type }: { trend: string; type: string }) {
  const isGood    = (type === 'income' && trend === 'up') || (type === 'expense' && trend === 'down');
  const isNeutral = trend === 'stable';
  const color     = isNeutral ? '#8888AA' : isGood ? '#10B981' : '#FF5C4D';
  if (trend === 'up')   return <ArrowUpRight  size={13} style={{ color }} />;
  if (trend === 'down') return <ArrowDownRight size={13} style={{ color }} />;
  return <Minus size={13} style={{ color: '#8888AA' }} />;
}

// ── TransactionRow ─────────────────────────────────────────
function TransactionRow({
  tx, onEdit, onCardDetail,
}: {
  tx: Transaction;
  onEdit?: (t: Transaction) => void;
  onCardDetail?: (t: Transaction) => void;
}) {
  const d   = new Date(tx.date);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = MONTH_NAMES[d.getMonth()];

  return (
    <div className={styles.txRow} onClick={() => onEdit?.(tx)}>
      <div className={styles.txIconWrap}>
        {getCategoryIcon(tx.category, tx.type, 14)}
      </div>
      <div className={styles.txInfo}>
        <span className={styles.txTitle}>{tx.title}</span>
        <span className={styles.txCat}>{tx.category}</span>
      </div>
      <div className={styles.txRight}>
        <span
          className={`${styles.txAmount} mono`}
          style={{ color: tx.type === 'income' ? 'var(--color-income)' : 'var(--color-expense)' }}
        >
          {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
        </span>
        <span className={styles.txDate}>{day}/{mon}</span>
        {onCardDetail && isCardCategory(tx.category) && (
          <button
            className={styles.cardBtn}
            onClick={e => { e.stopPropagation(); onCardDetail(tx); }}
          >
            <Receipt size={10} /> fatura
          </button>
        )}
      </div>
    </div>
  );
}

// ── Coluna de transações (receitas OU despesas) ────────────
function TransactionColumn({
  type, transactions, total, onEdit, onCardDetail,
}: {
  type: 'income' | 'expense';
  transactions: Transaction[];
  total: number;
  onEdit?: (t: Transaction) => void;
  onCardDetail?: (t: Transaction) => void;
}) {
  const isIncome = type === 'income';
  const label    = isIncome ? 'Receitas' : 'Despesas';
  const color    = isIncome ? 'var(--color-income)' : 'var(--color-expense)';
  const bgColor  = isIncome ? 'rgba(16,185,129,0.06)' : 'rgba(255,92,77,0.06)';
  const border   = isIncome ? 'rgba(16,185,129,0.18)' : 'rgba(255,92,77,0.18)';
  const ColIcon  = isIncome ? TrendingUp : TrendingDown;

  return (
    <div className={styles.txCol} style={{ borderColor: border }}>
      {/* Cabeçalho da coluna */}
      <div className={styles.colHeader} style={{ background: bgColor }}>
        <div className={styles.colHeaderLeft}>
          <ColIcon size={14} style={{ color }} />
          <span className={styles.colLabel} style={{ color }}>{label}</span>
          <span className={styles.colCount}>{transactions.length} {transactions.length === 1 ? 'item' : 'itens'}</span>
        </div>
        <span className={`${styles.colTotal} mono`} style={{ color }}>
          {isIncome ? '+' : '-'}{formatCurrency(total)}
        </span>
      </div>

      {/* Lista */}
      <div className={styles.colList}>
        {transactions.length === 0 ? (
          <div className={styles.colEmpty}>
            Nenhuma {label.toLowerCase()} no período
          </div>
        ) : (
          transactions.map(tx => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              onEdit={onEdit}
              onCardDetail={onCardDetail}
            />
          ))
        )}
      </div>
    </div>
  );
}

// ── Componente principal ───────────────────────────────────
export function TransacoesPage() {
  const {
    allTransactions, status,
    createTransaction, updateTransaction,
    setFilter, refetch,
  } = useTransactions();

  const [modalMode, setModalMode]               = useState<ModalMode>(null);
  const [editTarget, setEditTarget]             = useState<Transaction | null>(null);
  const [filterOpen, setFilterOpen]             = useState(false);
  const [draft, setDraft]                       = useState<FilterDraft>(EMPTY_DRAFT);
  const [cardDetailTarget, setCardDetailTarget] = useState<Transaction | null>(null);

  // Ano e mês selecionados independentemente (sem MonthSelector antigo)
  const now = new Date();
  const [selectedYear,  setSelectedYear]  = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth()); // 0-11

  const activeCount = countActiveFilters(draft);
  const isLoading   = status === 'loading' || status === 'idle';

  const { expenseCategories, incomeCategories } = useCategories();
  const categoryOptions =
    draft.type === 'income'  ? incomeCategories  :
    draft.type === 'expense' ? expenseCategories :
    [...incomeCategories, ...expenseCategories];

  // Filtrar transações pelo mês/ano selecionado
  const monthSelection: MonthSelection = useMemo(
    () => ({ year: selectedYear, months: [selectedMonth] }),
    [selectedYear, selectedMonth]
  );

  const periodFiltered = useMemo(
    () => filterByMonthSelection(allTransactions, monthSelection),
    [allTransactions, monthSelection]
  );

  // Separar em receitas e despesas
  const incomes   = useMemo(() => periodFiltered.filter(t => t.type === 'income')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [periodFiltered]);
  const expenses  = useMemo(() => periodFiltered.filter(t => t.type === 'expense')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [periodFiltered]);

  const totalIncome   = useMemo(() => incomes.reduce((s, t) => s + t.amount, 0),  [incomes]);
  const totalExpenses = useMemo(() => expenses.reduce((s, t) => s + t.amount, 0), [expenses]);
  const balance       = totalIncome - totalExpenses;

  // Anos disponíveis para o seletor
  const availableYears = useMemo(() => {
    const years = new Set(allTransactions.map(t => new Date(t.date).getFullYear()));
    years.add(now.getFullYear());
    return [...years].sort((a, b) => b - a);
  }, [allTransactions]);

  // Meses com dados (para destacar no seletor)
  const monthsWithData = useMemo(() => {
    const set = new Set<number>();
    for (const t of allTransactions) {
      const d = new Date(t.date);
      if (d.getFullYear() === selectedYear) set.add(d.getMonth());
    }
    return set;
  }, [allTransactions, selectedYear]);

  function handleDraftChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>): void {
    const { name, value } = e.target;
    if (name === 'type') setDraft(prev => ({ ...prev, type: value as TransactionType | '', category: '' }));
    else setDraft(prev => ({ ...prev, [name]: value }));
  }

  function applyFilters(): void {
    setFilter(draftToFilter(draft)); setFilterOpen(false);
  }

  function clearFilters(): void {
    setDraft(EMPTY_DRAFT); setFilter({});
  }

  function openCreate(): void { setEditTarget(null); setModalMode('create'); }
  function openEdit(t: Transaction): void { setEditTarget(t); setModalMode('edit'); }
  function closeModal(): void { setModalMode(null); setEditTarget(null); }

  async function handleSubmit(input: CreateTransactionInput | UpdateTransactionInput): Promise<void> {
    if (modalMode === 'edit' && editTarget)
      await updateTransaction(editTarget.id, input as UpdateTransactionInput);
    else
      await createTransaction(input as CreateTransactionInput);
  }

  // Comparativo calculado localmente — responde ao mês/ano selecionado
  // Compara o mês selecionado com o mês imediatamente anterior
  const comparison: TransactionComparison[] = useMemo(() => {
    const prevMonth = selectedMonth === 0 ? 11 : selectedMonth - 1;
    const prevYear  = selectedMonth === 0 ? selectedYear - 1 : selectedYear;

    const currentTxs = allTransactions.filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === selectedYear && d.getMonth() === selectedMonth;
    });
    const prevTxs = allTransactions.filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === prevYear && d.getMonth() === prevMonth;
    });

    // Agrupa por título+tipo
    const groups = new Map<string, { type: string; category: string; current: number; last: number }>();
    for (const t of currentTxs) {
      const key = `${t.type}::${t.title}`;
      const cur = groups.get(key) ?? { type: t.type, category: t.category, current: 0, last: 0 };
      groups.set(key, { ...cur, current: cur.current + t.amount });
    }
    for (const t of prevTxs) {
      const key = `${t.type}::${t.title}`;
      const cur = groups.get(key) ?? { type: t.type, category: t.category, current: 0, last: 0 };
      groups.set(key, { ...cur, last: cur.last + t.amount });
    }

    return [...groups.entries()].map(([key, v]) => {
      const title   = key.split('::').slice(1).join('::');
      const diff    = v.current - v.last;
      const diffPct = v.last > 0 ? Math.round((diff / v.last) * 100) : 0;
      const trend   = Math.abs(diffPct) <= 5 ? 'stable' : diff > 0 ? 'up' : 'down';
      return {
        title,
        type    : v.type as 'income' | 'expense',
        category: v.category,
        current_month: Math.round(v.current * 100) / 100,
        last_month   : Math.round(v.last * 100) / 100,
        diff         : Math.round(diff * 100) / 100,
        diff_pct     : diffPct,
        trend        : trend as 'up' | 'down' | 'stable',
      };
    });
  }, [allTransactions, selectedYear, selectedMonth]);

  const expenseComparisons = comparison.filter(c => c.type === 'expense');
  const incomeComparisons  = comparison.filter(c => c.type === 'income');

  return (
    <div className={styles.page}>

      {/* ── Header ─────────────────────────────────────────── */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Receipt size={22} style={{ color: '#60A5FA', flexShrink: 0 }} />
            Transações
          </h1>
          <p className={styles.subtitle}>
            {isLoading
              ? 'Carregando...'
              : `${periodFiltered.length} transações em ${MONTH_FULL[selectedMonth]} ${selectedYear}`}
          </p>
        </div>
        <div className={styles.actions}>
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

      {/* ── Filtros avançados ──────────────────────────────── */}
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
              <input name="title" type="text" className={styles.filterInput}
                value={draft.title} onChange={handleDraftChange} placeholder="Buscar..." />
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

      {/* ── Seletor de ano + 12 meses ──────────────────────── */}
      <div className={styles.periodSelector}>
        <div className={styles.yearNav}>
          <button
            className={styles.yearBtn}
            onClick={() => setSelectedYear(y => y - 1)}
            disabled={availableYears.length > 0 && selectedYear <= Math.min(...availableYears)}
          >
            <ChevronLeft size={15} />
          </button>
          <span className={styles.yearLabel}>{selectedYear}</span>
          <button
            className={styles.yearBtn}
            onClick={() => setSelectedYear(y => y + 1)}
            disabled={selectedYear >= now.getFullYear()}
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className={styles.monthGrid}>
          {MONTH_NAMES.map((name, i) => {
            const hasData   = monthsWithData.has(i);
            const isActive  = i === selectedMonth;
            const isFuture  = selectedYear === now.getFullYear() && i > now.getMonth();
            return (
              <button
                key={i}
                className={[
                  styles.monthBtn,
                  isActive  ? styles.monthActive  : '',
                  hasData   ? styles.monthHasData : '',
                  isFuture  ? styles.monthFuture  : '',
                ].filter(Boolean).join(' ')}
                onClick={() => setSelectedMonth(i)}
                disabled={isFuture}
              >
                {name}
                {hasData && !isActive && <span className={styles.monthDot} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── KPI Strip ──────────────────────────────────────── */}
      <div className={styles.kpiStrip}>
        <div className={`${styles.kpiCard} ${styles.kpiIncome}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <TrendingUp size={14} style={{ color: 'var(--color-income)', opacity: 0.8 }} />
            <span className={styles.kpiLabel}>Receitas</span>
          </div>
          <span className={`${styles.kpiValue} mono`}>{formatCurrency(totalIncome)}</span>
          <span className={styles.kpiSub}>{incomes.length} lançamentos</span>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiExpense}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <TrendingDown size={14} style={{ color: 'var(--color-expense)', opacity: 0.8 }} />
            <span className={styles.kpiLabel}>Despesas</span>
          </div>
          <span className={`${styles.kpiValue} mono`}>{formatCurrency(totalExpenses)}</span>
          <span className={styles.kpiSub}>{expenses.length} lançamentos</span>
        </div>
        <div className={`${styles.kpiCard} ${balance >= 0 ? styles.kpiBalance : styles.kpiNegative}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Wallet size={14} style={{ color: balance >= 0 ? 'var(--color-income)' : 'var(--color-expense)', opacity: 0.8 }} />
            <span className={styles.kpiLabel}>Saldo do Mês</span>
          </div>
          <span className={`${styles.kpiValue} mono`}>{formatCurrency(balance)}</span>
          <span className={styles.kpiSub}>{balance >= 0 ? 'Positivo ↑' : 'Negativo ↓'}</span>
        </div>
        <div className={styles.kpiCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <ListChecks size={14} style={{ color: 'var(--color-accent-light)', opacity: 0.8 }} />
            <span className={styles.kpiLabel}>Total de Lançamentos</span>
          </div>
          <span className={`${styles.kpiValue} mono`}>{periodFiltered.length}</span>
          <span className={styles.kpiSub}>{MONTH_FULL[selectedMonth]}</span>
        </div>
      </div>

      {/* ── Grade 3 colunas: Receitas | Despesas | Comparativo ─ */}
      <div className={styles.txGrid}>
        <TransactionColumn
          type="income"
          transactions={incomes}
          total={totalIncome}
          onEdit={openEdit}
          onCardDetail={t => setCardDetailTarget(t)}
        />
        <TransactionColumn
          type="expense"
          transactions={expenses}
          total={totalExpenses}
          onEdit={openEdit}
          onCardDetail={t => setCardDetailTarget(t)}
        />

        {/* Comparativo vs mês anterior — coluna azul */}
        <div className={styles.compCol}>
          <div className={styles.compColHeader}>
            <span className={styles.compColLabel}>Comparativo vs mês ant.</span>
          </div>

          {isLoading ? (
            <div className={styles.compColBody}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 48, borderRadius: 8, margin: '0 16px' }} />
              ))}
            </div>
          ) : comparison.filter(c => c.trend !== 'stable' && c.diff_pct !== 0).length === 0 ? (
            <div className={styles.compColEmpty}>
              Nenhuma variação significativa este mês.
            </div>
          ) : (
            <div className={styles.compColBody}>
              {/* Despesas com variação */}
              {expenseComparisons.filter(c => c.trend !== 'stable' && c.diff_pct !== 0).map((item, i) => (
                <div key={`e-${i}`} className={styles.compItem}>
                  <div className={styles.compItemInfo}>
                    <span className={styles.compItemTitle}>{item.title}</span>
                    <span className={styles.compItemCat}>{item.category}</span>
                  </div>
                  <div className={styles.compItemRight}>
                    <div className={styles.compItemVals}>
                      <span className={`${styles.compItemPrev} mono`}>{formatCurrency(item.last_month)}</span>
                      <span className={styles.compItemArrow}>→</span>
                      <span className={`${styles.compItemCurr} mono`}>{formatCurrency(item.current_month)}</span>
                    </div>
                    <span
                      className={`${styles.compItemPct} mono`}
                      style={{
                        color: (item.type === 'expense' && item.trend === 'down')
                          ? 'var(--color-income)'
                          : 'var(--color-expense)',
                      }}
                    >
                      <TrendIcon trend={item.trend} type={item.type} />
                      {item.diff_pct > 0 ? '+' : ''}{item.diff_pct}%
                    </span>
                  </div>
                </div>
              ))}

              {/* Receitas com variação */}
              {incomeComparisons.filter(c => c.trend !== 'stable' && c.diff_pct !== 0).map((item, i) => (
                <div key={`r-${i}`} className={styles.compItem}>
                  <div className={styles.compItemInfo}>
                    <span className={styles.compItemTitle}>{item.title}</span>
                    <span className={styles.compItemCat}>{item.category}</span>
                  </div>
                  <div className={styles.compItemRight}>
                    <div className={styles.compItemVals}>
                      <span className={`${styles.compItemPrev} mono`}>{formatCurrency(item.last_month)}</span>
                      <span className={styles.compItemArrow}>→</span>
                      <span className={`${styles.compItemCurr} mono`}>{formatCurrency(item.current_month)}</span>
                    </div>
                    <span
                      className={`${styles.compItemPct} mono`}
                      style={{
                        color: (item.type === 'income' && item.trend === 'up')
                          ? 'var(--color-income)'
                          : 'var(--color-expense)',
                      }}
                    >
                      <TrendIcon trend={item.trend} type={item.type} />
                      {item.diff_pct > 0 ? '+' : ''}{item.diff_pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modais ─────────────────────────────────────────── */}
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
