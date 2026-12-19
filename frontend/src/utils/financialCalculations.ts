// ============================================================
// financialCalculations.ts — Funções utilitárias puras para
// cálculos financeiros do redesign premium.
// Sem dependências externas — apenas Date nativo.
// ============================================================

import type { Transaction } from '@/types/index';
import type { Commitment }  from '@/types/commitment';
import type { AnalyticsOverview } from '@/types/analytics';
import type { MonthSelection } from '@/types/wallet';

// ---- Tipos auxiliares ----

export interface TransactionGroupItem {
  group        : string;
  transactions : Transaction[];
  totalIncome  : number;
  totalExpense : number;
}

// ---- Agrupamento temporal ----

/**
 * Classifica uma data ISO em um rótulo temporal:
 * 'Hoje' | 'Ontem' | 'Esta Semana' | 'Este Mês' | 'Mmm YYYY'
 */
export function getTemporalLabel(dateStr: string): string {
  const txDate  = new Date(dateStr);
  const now     = new Date();

  const toDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const todayD  = toDay(now);
  const txDay   = toDay(txDate);
  const diffMs  = todayD.getTime() - txDay.getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';

  // Início da semana corrente (domingo = 0)
  const weekStart = new Date(todayD);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  if (txDay >= weekStart) return 'Esta Semana';

  // Início do mês corrente
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  if (txDay >= monthStart) return 'Este Mês';

  // Meses anteriores
  const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return `${MONTHS[txDate.getMonth()]} ${txDate.getFullYear()}`;
}

/**
 * Agrupa um array de transações por rótulo temporal, calculando
 * totais de receita e despesa por grupo.
 */
export function groupTransactions(transactions: Transaction[]): TransactionGroupItem[] {
  const map = new Map<string, Transaction[]>();

  // Ordena por data decrescente antes de agrupar
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  for (const tx of sorted) {
    const label = getTemporalLabel(tx.date);
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(tx);
  }

  // Ordem de exibição preferida
  const ORDER = ['Hoje', 'Ontem', 'Esta Semana', 'Este Mês'];

  const result: TransactionGroupItem[] = [];

  // Primeiro os grupos ordenados
  for (const label of ORDER) {
    if (map.has(label)) {
      const txs = map.get(label)!;
      result.push({
        group       : label,
        transactions: txs,
        totalIncome : txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        totalExpense: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      });
      map.delete(label);
    }
  }

  // Depois os grupos de meses anteriores (já em ordem por ser sorted acima)
  for (const [label, txs] of map) {
    result.push({
      group       : label,
      transactions: txs,
      totalIncome : txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      totalExpense: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    });
  }

  return result;
}

// ---- Sparklines ----

/**
 * Retorna array de 7 valores para sparkline.
 * Se `referenceTxs` e `referenceMonth` forem fornecidos (mês único selecionado),
 * distribui os 7 pontos uniformemente ao longo dos dias do mês de referência.
 * Caso contrário, usa os últimos 7 dias a partir de hoje.
 */
export function calcSparkline(
  transactions: Transaction[],
  type: 'income' | 'expense' | 'balance',
  referenceTxs?: Transaction[],
  referenceMonth?: { year: number; month: number }
): number[] {
  // Modo mês único: 7 fatias uniformes do mês selecionado
  if (referenceTxs && referenceMonth) {
    const { year, month } = referenceMonth;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const sliceSize   = Math.floor(daysInMonth / 7);

    return Array.from({ length: 7 }, (_, i) => {
      const dayStart = i * sliceSize + 1;
      const dayEnd   = i === 6 ? daysInMonth : (i + 1) * sliceSize;
      const sliceTxs = referenceTxs.filter(t => {
        const d = new Date(t.date).getDate();
        return d >= dayStart && d <= dayEnd;
      });
      if (type === 'income')  return sliceTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      if (type === 'expense') return sliceTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const inc = sliceTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = sliceTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return inc - exp;
    });
  }

  // Modo padrão: últimos 7 dias a partir de hoje
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(day.getDate() - (6 - i));
    const dayStr = day.toISOString().substring(0, 10);

    const dayTxs = transactions.filter(t => t.date.startsWith(dayStr));

    if (type === 'income') {
      return dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    }
    if (type === 'expense') {
      return dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    }
    const inc = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return inc - exp;
  });
}

// ---- Variação vs mês anterior ----

export interface PeriodVariation {
  change   : number;          // Variação percentual (pode ser negativo)
  direction: 'up' | 'down' | 'stable';
}

/**
 * Calcula a variação percentual agregada de receitas ou despesas
 * comparando o mês atual com o mês anterior, usando month_comparison.
 */
export function calcPeriodVariation(
  overview: AnalyticsOverview | null,
  type: 'income' | 'expense'
): PeriodVariation {
  if (!overview) return { change: 0, direction: 'stable' };

  const items = overview.month_comparison.filter(c => c.type === type);
  if (items.length === 0) return { change: 0, direction: 'stable' };

  const currentTotal  = items.reduce((s, i) => s + i.current_month, 0);
  const previousTotal = items.reduce((s, i) => s + i.last_month, 0);

  if (previousTotal === 0) return { change: 0, direction: 'stable' };

  const change = Math.round(((currentTotal - previousTotal) / previousTotal) * 100);
  return {
    change,
    direction: change > 5 ? 'up' : change < -5 ? 'down' : 'stable',
  };
}

// ---- Compromissos ----

/**
 * Calcula a data do próximo vencimento de um compromisso.
 * Fórmula: start_date + (paid_installments * 30 dias)
 */
export function calcNextDue(c: Commitment): Date {
  const start     = new Date(c.start_date);
  const daysAdded = c.paid_installments * 30;
  return new Date(start.getTime() + daysAdded * 86400000);
}

/**
 * Retorna o número de dias até o próximo vencimento.
 * Negativo = já vencido. Zero = vence hoje.
 */
export function daysUntilDue(c: Commitment): number {
  const due   = calcNextDue(c);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
}

// ---- Taxa de poupança ----

/**
 * Calcula a taxa de poupança percentual: (receita - despesa) / receita * 100
 * Retorna 0 se receita for 0 para evitar divisão por zero.
 */
export function calcSavingsRate(income: number, expenses: number): number {
  if (income <= 0) return 0;
  return Math.round(((income - expenses) / income) * 100);
}

// ---- Month selection helpers ----

/**
 * Returns distinct years present in transactions, sorted descending (most recent first).
 */
export function getAvailableYears(transactions: Transaction[]): number[] {
  const set = new Set<number>();
  for (const t of transactions) set.add(new Date(t.date).getFullYear());
  return [...set].sort((a, b) => b - a);
}

/**
 * Returns distinct month indices (0-11) for the given year that have at least one transaction,
 * sorted ascending (Jan first).
 */
export function getAvailableMonths(transactions: Transaction[], year: number): number[] {
  const set = new Set<number>();
  for (const t of transactions) {
    const d = new Date(t.date);
    if (d.getFullYear() === year) set.add(d.getMonth());
  }
  return [...set].sort((a, b) => a - b);
}

/**
 * Returns a MonthSelection defaulting to ALL months of the most recent year with data.
 * Falls back to all months of the current year if no transactions exist.
 */
export function getDefaultMonthSelection(transactions: Transaction[]): MonthSelection {
  if (transactions.length === 0) {
    const now = new Date();
    // Retorna todos os meses do ano atual como padrão
    return { year: now.getFullYear(), months: Array.from({ length: 12 }, (_, i) => i) };
  }
  // Encontra o ano mais recente com dados
  const years = getAvailableYears(transactions); // já ordenado decrescente
  const latestYear = years[0];
  const months = getAvailableMonths(transactions, latestYear);
  return { year: latestYear, months };
}

/**
 * Filters transactions to only those matching the selected year AND one of the selected months.
 * Returns an empty array if selection.months is empty.
 */
export function filterByMonthSelection(
  transactions: Transaction[],
  selection: MonthSelection
): Transaction[] {
  if (selection.months.length === 0) return [];
  return transactions.filter(t => {
    const d = new Date(t.date);
    return d.getFullYear() === selection.year && selection.months.includes(d.getMonth());
  });
}

/**
 * Calculates the variation between the most recent month with data (reference)
 * and its immediate predecessor (comparison), working purely from raw transactions.
 *
 * When `fixedRef` is provided (single month selected), uses that month as the
 * reference and compares against the month immediately before it.
 */
export function calcVariationFromTransactions(
  transactions: Transaction[],
  type: 'income' | 'expense',
  fixedRef?: { year: number; month: number }
): PeriodVariation & { referenceMonthLabel: string } {
  const MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  const monthTotals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== type) continue;
    const d   = new Date(t.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
    monthTotals.set(key, (monthTotals.get(key) ?? 0) + t.amount);
  }

  let refKey: string;
  let refLabel: string;

  if (fixedRef) {
    refKey   = `${fixedRef.year}-${String(fixedRef.month).padStart(2, '0')}`;
    refLabel = MONTH_LABELS[fixedRef.month];
  } else {
    if (monthTotals.size === 0) return { change: 0, direction: 'stable', referenceMonthLabel: '' };
    const keys = [...monthTotals.keys()].sort();
    refKey   = keys[keys.length - 1];
    const [, monthStr] = refKey.split('-');
    refLabel = MONTH_LABELS[parseInt(monthStr)];
  }

  const refTotal = monthTotals.get(refKey) ?? 0;

  const refYear2  = parseInt(refKey.split('-')[0]);
  const refMonth2 = parseInt(refKey.split('-')[1]);

  const prevDate  = new Date(refYear2, refMonth2 - 1, 1);
  const prevKey   = `${prevDate.getFullYear()}-${String(prevDate.getMonth()).padStart(2, '0')}`;

  if (!monthTotals.has(prevKey)) {
    return { change: 0, direction: 'stable', referenceMonthLabel: refLabel };
  }

  const prevTotal = monthTotals.get(prevKey)!;
  if (prevTotal === 0) {
    return { change: 0, direction: 'stable', referenceMonthLabel: refLabel };
  }

  const change = Math.round(((refTotal - prevTotal) / prevTotal) * 100);
  return {
    change,
    direction: change > 5 ? 'up' : change < -5 ? 'down' : 'stable',
    referenceMonthLabel: refLabel,
  };
}
