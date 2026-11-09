// ============================================================
// FinancialCalendar — Grade mensal 7×6 redesenhada.
// Células com altura mínima, valor total do dia visível,
// indicador colorido por tipo (receita / despesa / vencimento).
// Cabeçalho mostra totais do mês para receitas e despesas.
// ============================================================

import type { Transaction } from '@/types/index';
import type { Commitment }  from '@/types/commitment';
import { calcNextDue } from '@/utils/financialCalculations';
import { formatCurrency } from '@/utils/format';
import styles from './FinancialCalendar.module.scss';

const DAY_NAMES   = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MONTHS      = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                     'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

interface FinancialCalendarProps {
  transactions: Transaction[];
  commitments : Commitment[];
  month?      : number;   // 0-11
  year?       : number;
}

interface DayData {
  income     : number;
  expenses   : number;
  commitments: number;   // quantidade de vencimentos
}

export function FinancialCalendar({ transactions, commitments, month, year }: FinancialCalendarProps) {
  const now   = new Date();
  const m     = month ?? now.getMonth();
  const y     = year  ?? now.getFullYear();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const firstDay    = new Date(y, m, 1);
  const lastDay     = new Date(y, m + 1, 0);
  const startDow    = firstDay.getDay();
  const daysInMonth = lastDay.getDate();

  // Agregar dados por dia
  const dayMap = new Map<number, DayData>();

  const ensure = (d: number): DayData => {
    if (!dayMap.has(d)) dayMap.set(d, { income: 0, expenses: 0, commitments: 0 });
    return dayMap.get(d)!;
  };

  for (const t of transactions) {
    const date = new Date(t.date);
    if (date.getMonth() !== m || date.getFullYear() !== y) continue;
    const dd = ensure(date.getDate());
    if (t.type === 'income')  dd.income   += t.amount;
    if (t.type === 'expense') dd.expenses += t.amount;
  }

  for (const c of commitments.filter(c => c.status === 'active')) {
    const due = calcNextDue(c);
    if (due.getMonth() !== m || due.getFullYear() !== y) continue;
    ensure(due.getDate()).commitments++;
  }

  // Totais do mês (para o cabeçalho)
  let monthIncome = 0, monthExpenses = 0, activeDays = 0;
  for (const [, d] of dayMap) {
    monthIncome   += d.income;
    monthExpenses += d.expenses;
    if (d.income > 0 || d.expenses > 0) activeDays++;
  }

  // Construir células
  const cells: Array<{ day: number | null; isToday: boolean; data?: DayData }> = [];
  for (let i = 0; i < startDow; i++) cells.push({ day: null, isToday: false });
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    cells.push({ day: d, isToday, data: dayMap.get(d) });
  }

  return (
    <div className={styles.wrapper}>

      {/* ── Cabeçalho ─────────────────────────────── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.calTitle}>Calendário Financeiro</span>
          <span className={styles.monthLabel}>{MONTHS[m]} {y}</span>
        </div>
        <div className={styles.headerStats}>
          <span className={styles.statItem}>
            <span className={styles.statDot} style={{ background: 'var(--color-income)' }} />
            <span className={styles.statLabel}>Receitas</span>
            <span className={`${styles.statValue} ${styles.incomeVal}`}>
              {formatCurrency(monthIncome)}
            </span>
          </span>
          <span className={styles.statSep} />
          <span className={styles.statItem}>
            <span className={styles.statDot} style={{ background: 'var(--color-expense)' }} />
            <span className={styles.statLabel}>Despesas</span>
            <span className={`${styles.statValue} ${styles.expenseVal}`}>
              {formatCurrency(monthExpenses)}
            </span>
          </span>
          <span className={styles.statSep} />
          <span className={styles.statItem}>
            <span className={styles.statValue}>{activeDays}</span>
            <span className={styles.statLabel}>dias ativos</span>
          </span>
        </div>
      </div>

      {/* ── Nomes dos dias ────────────────────────── */}
      <div className={styles.dayNames}>
        {DAY_NAMES.map(d => (
          <span key={d} className={styles.dayName}>{d}</span>
        ))}
      </div>

      {/* ── Grade ────────────────────────────────── */}
      <div className={styles.grid}>
        {cells.map((cell, i) => {
          const hasIncome  = (cell.data?.income   ?? 0) > 0;
          const hasExpense = (cell.data?.expenses ?? 0) > 0;
          const hasDue     = (cell.data?.commitments ?? 0) > 0;
          const netDay     = (cell.data?.income ?? 0) - (cell.data?.expenses ?? 0);

          return (
            <div
              key={i}
              className={[
                styles.cell,
                cell.day === null ? styles.cellEmpty : '',
                cell.isToday     ? styles.cellToday  : '',
                hasIncome && !hasExpense ? styles.cellIncome  : '',
                hasExpense && !hasIncome ? styles.cellExpense : '',
                hasIncome && hasExpense  ? styles.cellMixed   : '',
              ].filter(Boolean).join(' ')}
            >
              {cell.day !== null && (
                <>
                  <span className={styles.dayNum}>{cell.day}</span>

                  {/* Valor líquido do dia — só se houver movimentação */}
                  {(hasIncome || hasExpense) && (
                    <span className={`${styles.dayValue} ${netDay >= 0 ? styles.incomeVal : styles.expenseVal}`}>
                      {netDay >= 0 ? '+' : ''}{formatCurrency(Math.abs(netDay))}
                    </span>
                  )}

                  {/* Indicadores de vencimento */}
                  {hasDue && (
                    <span className={styles.dueBadge}>
                      {cell.data!.commitments}v
                    </span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Legenda ──────────────────────────────── */}
      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchIncome}`} />
          Receita
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchExpense}`} />
          Despesa
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchMixed}`} />
          Ambos
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchDue}`} />
          Vencimento
        </span>
      </div>
    </div>
  );
}
