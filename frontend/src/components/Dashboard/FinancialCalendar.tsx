// ============================================================
// FinancialCalendar — Grade mensal 7×6 com marcadores de eventos.
// Mostra: dias com receitas (verde), despesas (vermelho) e
// vencimentos de compromissos (accent).
// ============================================================

import type { Transaction } from '@/types/index';
import type { Commitment }  from '@/types/commitment';
import { calcNextDue } from '@/utils/financialCalculations';
import styles from './FinancialCalendar.module.scss';

const DAY_NAMES = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MONTHS    = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

interface FinancialCalendarProps {
  transactions: Transaction[];
  commitments : Commitment[];
  month?      : number;  // 0-11, default: mês atual
  year?       : number;  // default: ano atual
}

interface DayEvents {
  hasIncome    : boolean;
  hasExpense   : boolean;
  hasCommitment: boolean;
  total        : number;
}

export function FinancialCalendar({ transactions, commitments, month, year }: FinancialCalendarProps) {
  const now      = new Date();
  const m        = month  ?? now.getMonth();
  const y        = year   ?? now.getFullYear();
  const today    = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Primeiro e último dia do mês
  const firstDay  = new Date(y, m, 1);
  const lastDay   = new Date(y, m + 1, 0);
  const startDow  = firstDay.getDay(); // 0=Dom
  const daysInMonth = lastDay.getDate();

  // Calcular eventos por dia
  const eventsByDay = new Map<number, DayEvents>();

  for (const t of transactions) {
    const d = new Date(t.date);
    if (d.getMonth() !== m || d.getFullYear() !== y) continue;
    const day = d.getDate();
    const ev  = eventsByDay.get(day) ?? { hasIncome: false, hasExpense: false, hasCommitment: false, total: 0 };
    if (t.type === 'income')  ev.hasIncome  = true;
    if (t.type === 'expense') ev.hasExpense = true;
    ev.total++;
    eventsByDay.set(day, ev);
  }

  for (const c of commitments.filter(c => c.status === 'active')) {
    const due = calcNextDue(c);
    if (due.getMonth() !== m || due.getFullYear() !== y) continue;
    const day = due.getDate();
    const ev  = eventsByDay.get(day) ?? { hasIncome: false, hasExpense: false, hasCommitment: false, total: 0 };
    ev.hasCommitment = true;
    ev.total++;
    eventsByDay.set(day, ev);
  }

  // Construir células da grade
  const cells: Array<{ day: number | null; isToday: boolean; events?: DayEvents }> = [];

  // Células em branco antes do primeiro dia
  for (let i = 0; i < startDow; i++) cells.push({ day: null, isToday: false });

  // Dias do mês
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    cells.push({ day: d, isToday, events: eventsByDay.get(d) });
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <span className={styles.title}>Calendário Financeiro</span>
        <span className={styles.monthLabel}>{MONTHS[m]} {y}</span>
      </div>

      {/* Cabeçalho dos dias da semana */}
      <div className={styles.dayNames}>
        {DAY_NAMES.map(d => (
          <span key={d} className={styles.dayName}>{d}</span>
        ))}
      </div>

      {/* Grade de dias */}
      <div className={styles.grid}>
        {cells.map((cell, i) => (
          <div
            key={i}
            className={`${styles.cell} ${cell.day === null ? styles.cellEmpty : ''} ${cell.isToday ? styles.cellToday : ''}`}
          >
            {cell.day !== null && (
              <>
                <span className={styles.dayNum}>{cell.day}</span>
                {cell.events && (
                  <div className={styles.dots}>
                    {cell.events.hasIncome     && <span className={styles.dotIncome} />}
                    {cell.events.hasExpense    && <span className={styles.dotExpense} />}
                    {cell.events.hasCommitment && <span className={styles.dotCommitment} />}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Legenda */}
      <div className={styles.legend}>
        <span className={styles.legendItem}><span className={`${styles.legendDot} ${styles.dotIncome}`} />Receita</span>
        <span className={styles.legendItem}><span className={`${styles.legendDot} ${styles.dotExpense}`} />Despesa</span>
        <span className={styles.legendItem}><span className={`${styles.legendDot} ${styles.dotCommitment}`} />Vencimento</span>
      </div>
    </div>
  );
}
