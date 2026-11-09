// ============================================================
// CashFlowChart — Gráfico principal de fluxo de caixa.
// ComposedChart com Areas (receitas/despesas) + Line (saldo acumulado).
// Recebe MonthSelection do Dashboard — sem toggle interno de período.
// 1 mês selecionado → breakdown diário do mês.
// 2+ meses selecionados → um ponto agregado por mês.
// ============================================================

import { useMemo } from 'react';
import {
  ComposedChart, Area, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import type { Transaction }    from '@/types/index';
import type { MonthSelection } from '@/types/wallet';
import { filterByMonthSelection } from '@/utils/financialCalculations';
import styles from './CashFlowChart.module.scss';

const MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

interface CashFlowPoint {
  label  : string;
  income : number;
  expense: number;
  balance: number;
}

interface CashFlowChartProps {
  transactions: Transaction[];
  selection   : MonthSelection;
}

function formatYAxis(v: number): string {
  if (Math.abs(v) >= 1000) return `R$${(v / 1000).toFixed(1)}k`;
  return `R$${v.toFixed(0)}`;
}

/**
 * Builds daily breakdown points for a single selected month.
 * One data point per calendar day.
 */
function buildDailyPoints(
  transactions: Transaction[],
  year: number,
  month: number
): CashFlowPoint[] {
  // Get last day of the selected month
  const lastDay = new Date(year, month + 1, 0).getDate();
  const points: CashFlowPoint[] = [];

  for (let day = 1; day <= lastDay; day++) {
    const dayStr = `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const dayTxs = transactions.filter(t => t.date.startsWith(dayStr));
    const income  = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const label   = `${String(day).padStart(2,'0')}/${String(month + 1).padStart(2,'0')}`;
    points.push({ label, income, expense, balance: 0 });
  }

  let running = 0;
  for (const p of points) {
    running += p.income - p.expense;
    p.balance = running;
  }
  return points;
}

/**
 * Builds one aggregated data point per selected month.
 */
function buildMonthlyPoints(
  transactions: Transaction[],
  year: number,
  months: number[]
): CashFlowPoint[] {
  const sorted = [...months].sort((a, b) => a - b);
  const points: CashFlowPoint[] = sorted.map(month => {
    const prefix = `${year}-${String(month + 1).padStart(2,'0')}`;
    const monthTxs = transactions.filter(t => t.date.startsWith(prefix));
    const income   = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense  = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { label: MONTH_LABELS[month], income, expense, balance: 0 };
  });

  let running = 0;
  for (const p of points) {
    running += p.income - p.expense;
    p.balance = running;
  }
  return points;
}

export function CashFlowChart({ transactions, selection }: CashFlowChartProps) {
  const data = useMemo(() => {
    if (selection.months.length === 0) return [];

    // Filter to selected period first
    const filtered = filterByMonthSelection(transactions, selection);

    if (selection.months.length === 1) {
      // Single month → daily breakdown
      return buildDailyPoints(filtered, selection.year, selection.months[0]);
    }
    // Multiple months → one point per month
    return buildMonthlyPoints(filtered, selection.year, selection.months);
  }, [transactions, selection]);

  const isEmpty = data.length === 0 || data.every(p => p.income === 0 && p.expense === 0);

  // Build a readable period label for the card title
  const periodLabel = useMemo(() => {
    if (selection.months.length === 0) return 'Nenhum período selecionado';
    if (selection.months.length === 1) {
      return `${MONTH_LABELS[selection.months[0]]} ${selection.year}`;
    }
    const first = MONTH_LABELS[selection.months[0]];
    const last  = MONTH_LABELS[selection.months[selection.months.length - 1]];
    return `${first} – ${last} ${selection.year}`;
  }, [selection]);

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h2 className={styles.title}>Fluxo de Caixa</h2>
        <span className={styles.periodLabel}>{periodLabel}</span>
      </div>

      {isEmpty ? (
        <div className={styles.empty}>Sem dados para o período selecionado.</div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#10B981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#FF5C4D" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#FF5C4D" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatYAxis}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip
              contentStyle={{
                background  : 'var(--color-bg-modal)',
                border      : '1px solid var(--color-border-medium)',
                borderRadius: 10,
                fontSize    : 12,
                color       : 'var(--color-text-primary)',
              }}
              itemStyle={{ color: 'var(--color-text-secondary)' }}
              formatter={(v: number, name: string) => {
                const labels: Record<string, string> = {
                  income : 'Receitas',
                  expense: 'Despesas',
                  balance: 'Saldo Acumulado',
                };
                return [`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, labels[name] ?? name];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, color: 'var(--color-text-muted)', paddingTop: 8 }}
              formatter={(v: string) => {
                const labels: Record<string, string> = {
                  income : 'Receitas',
                  expense: 'Despesas',
                  balance: 'Saldo Acumulado',
                };
                return labels[v] ?? v;
              }}
            />
            <Area
              type="monotone"
              dataKey="income"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#gradIncome)"
              dot={false}
              activeDot={{ r: 4, fill: '#10B981' }}
            />
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#FF5C4D"
              strokeWidth={2}
              fill="url(#gradExpense)"
              dot={false}
              activeDot={{ r: 4, fill: '#FF5C4D' }}
            />
            <Line
              type="monotone"
              dataKey="balance"
              stroke="#4D9EFF"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4, fill: '#4D9EFF' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
