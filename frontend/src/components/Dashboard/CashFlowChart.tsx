// ============================================================
// CashFlowChart — Gráfico principal de fluxo de caixa.
// ComposedChart com Areas (receitas/despesas) + Line (saldo acumulado).
// Toggle de período: 7d | 30d | 12m
// ============================================================

import { useState, useMemo } from 'react';
import {
  ComposedChart, Area, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import type { Transaction } from '@/types/index';
import styles from './CashFlowChart.module.scss';

type Period = '7d' | '30d' | '12m';

interface CashFlowPoint {
  label  : string;
  income : number;
  expense: number;
  balance: number;
}

function formatYAxis(v: number): string {
  if (Math.abs(v) >= 1000) return `R$${(v / 1000).toFixed(1)}k`;
  return `R$${v.toFixed(0)}`;
}

function buildDailyPoints(transactions: Transaction[], days: number): CashFlowPoint[] {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const points: CashFlowPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dayStr = d.toISOString().substring(0, 10);
    const label  = `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;

    const dayTxs = transactions.filter(t => t.date.startsWith(dayStr));
    const income  = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    points.push({ label, income, expense, balance: 0 });
  }

  // Calcular saldo acumulado
  let running = 0;
  for (const p of points) {
    running += p.income - p.expense;
    p.balance = running;
  }
  return points;
}

function buildMonthlyPoints(transactions: Transaction[]): CashFlowPoint[] {
  const MONTHS_MAP = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const map = new Map<string, { income: number; expense: number; sortKey: number }>();

  for (const t of transactions) {
    const d    = new Date(t.date);
    const key  = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    if (!map.has(key)) map.set(key, { income: 0, expense: 0, sortKey: d.getFullYear() * 100 + d.getMonth() });
    const entry = map.get(key)!;
    if (t.type === 'income')  entry.income  += t.amount;
    if (t.type === 'expense') entry.expense += t.amount;
  }

  const sorted = [...map.entries()]
    .sort((a, b) => a[1].sortKey - b[1].sortKey)
    .slice(-12); // últimos 12 meses

  const points: CashFlowPoint[] = sorted.map(([key, v]) => {
    const monthIdx = parseInt(key.split('-')[1]) - 1;
    return { label: MONTHS_MAP[monthIdx], income: v.income, expense: v.expense, balance: 0 };
  });

  let running = 0;
  for (const p of points) {
    running += p.income - p.expense;
    p.balance = running;
  }
  return points;
}

interface CashFlowChartProps {
  transactions: Transaction[];
}

const PERIOD_LABELS: Record<Period, string> = { '7d': '7 dias', '30d': '30 dias', '12m': '12 meses' };

export function CashFlowChart({ transactions }: CashFlowChartProps) {
  const [period, setPeriod] = useState<Period>('30d');

  const data = useMemo(() => {
    if (period === '7d')  return buildDailyPoints(transactions, 7);
    if (period === '30d') return buildDailyPoints(transactions, 30);
    return buildMonthlyPoints(transactions);
  }, [transactions, period]);

  const isEmpty = data.every(p => p.income === 0 && p.expense === 0);

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h2 className={styles.title}>Fluxo de Caixa</h2>
        <div className={styles.toggleRow}>
          {(['7d', '30d', '12m'] as Period[]).map(p => (
            <button
              key={p}
              className={`${styles.toggleBtn} ${period === p ? styles.active : ''}`}
              onClick={() => setPeriod(p)}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {isEmpty ? (
        <div className={styles.empty}>Sem dados para o período selecionado.</div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#00C2AA" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#00C2AA" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#E84D3D" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#E84D3D" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#8888AA', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatYAxis}
              tick={{ fill: '#8888AA', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip
              contentStyle={{
                background : 'var(--color-bg-modal)',
                border     : '1px solid var(--color-border-medium)',
                borderRadius: 10,
                fontSize   : 12,
                color      : 'var(--color-text-primary)',
              }}
              formatter={(v: number, name: string) => {
                const labels: Record<string, string> = { income: 'Receitas', expense: 'Despesas', balance: 'Saldo Acumulado' };
                return [`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, labels[name] ?? name];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, color: '#8888AA', paddingTop: 8 }}
              formatter={(v: string) => {
                const labels: Record<string, string> = { income: 'Receitas', expense: 'Despesas', balance: 'Saldo Acumulado' };
                return labels[v] ?? v;
              }}
            />
            <Area
              type="monotone"
              dataKey="income"
              stroke="#00C2AA"
              strokeWidth={2}
              fill="url(#gradIncome)"
              dot={false}
              activeDot={{ r: 4, fill: '#00C2AA' }}
            />
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#E84D3D"
              strokeWidth={2}
              fill="url(#gradExpense)"
              dot={false}
              activeDot={{ r: 4, fill: '#E84D3D' }}
            />
            <Line
              type="monotone"
              dataKey="balance"
              stroke="#3B82F6"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4, fill: '#3B82F6' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
