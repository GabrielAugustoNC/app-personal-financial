// ============================================================
// CategoryDonut — PieChart donut de distribuição de despesas.
// Calcula o breakdown localmente a partir das transações filtradas,
// respeitando o MonthSelector. Top 6 categorias + "Outros".
// ============================================================

import { useMemo } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { Transaction } from '@/types/index';
import { formatCurrency } from '@/utils/format';
import styles from './CategoryDonut.module.scss';

const COLORS = ['#7C6AF7','#00D9A3','#FF5B7F','#60A5FA','#F59E0B','#EC4899','#8888AA'];

interface CategoryDonutProps {
  transactions: Transaction[];   // filtered transactions (respects MonthSelector)
  isLoading?  : boolean;
}

interface LocalBreakdown {
  category  : string;
  amount    : number;
  percentage: number;
  count     : number;
}

function computeBreakdown(transactions: Transaction[]): LocalBreakdown[] {
  const expenses = transactions.filter(t => t.type === 'expense');
  if (expenses.length === 0) return [];

  // Group by category
  const map = new Map<string, { amount: number; count: number }>();
  for (const t of expenses) {
    const cat = t.category || 'Sem categoria';
    const cur = map.get(cat) ?? { amount: 0, count: 0 };
    map.set(cat, { amount: cur.amount + t.amount, count: cur.count + 1 });
  }

  const total = [...map.values()].reduce((s, v) => s + v.amount, 0);

  // Convert to array and sort by amount descending
  const sorted: LocalBreakdown[] = [...map.entries()]
    .map(([category, v]) => ({
      category,
      amount    : Math.round(v.amount * 100) / 100,
      percentage: total > 0 ? Math.round((v.amount / total) * 1000) / 10 : 0,
      count     : v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  return sorted;
}

export function CategoryDonut({ transactions, isLoading }: CategoryDonutProps) {
  const breakdown = useMemo(() => computeBreakdown(transactions), [transactions]);

  if (isLoading) {
    return (
      <div className={styles.card}>
        <span className={styles.title}>Despesas por Categoria</span>
        <div className="skeleton" style={{ height: 180, borderRadius: 12 }} />
      </div>
    );
  }

  if (breakdown.length === 0) {
    return (
      <div className={styles.card}>
        <span className={styles.title}>Despesas por Categoria</span>
        <p className={styles.empty}>Sem despesas no período.</p>
      </div>
    );
  }

  // Top 6 + "Outros"
  const top  = breakdown.slice(0, 6);
  const rest = breakdown.slice(6);
  const data = rest.length > 0
    ? [
        ...top,
        {
          category  : 'Outros',
          amount    : Math.round(rest.reduce((s, c) => s + c.amount, 0) * 100) / 100,
          percentage: Math.round(rest.reduce((s, c) => s + c.percentage, 0) * 10) / 10,
          count     : rest.reduce((s, c) => s + c.count, 0),
        },
      ]
    : top;

  const total = breakdown.reduce((s, c) => s + c.amount, 0);

  return (
    <div className={styles.card}>
      <span className={styles.title}>Despesas por Categoria</span>
      <div className={styles.body}>
        <ResponsiveContainer width={180} height={180}>
          <PieChart>
            <Pie
              data={data}
              dataKey="amount"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>

            {/* Label central */}
            <text
              x="50%"
              y="50%"
              dy="-4"
              textAnchor="middle"
              fill="var(--color-text-primary)"
              fontSize={13}
              fontWeight={800}
            >
              {formatCurrency(total)}
            </text>
            <text
              x="50%"
              y="50%"
              dy="12"
              textAnchor="middle"
              fill="var(--color-text-muted)"
              fontSize={10}
            >
              total
            </text>

            {/* Tooltip — explicit dark mode compatible styles */}
            <Tooltip
              formatter={(v: number, name: string) => [formatCurrency(v), name]}
              contentStyle={{
                background  : 'var(--color-bg-modal)',
                border      : '1px solid var(--color-border-medium)',
                borderRadius: 10,
                fontSize    : 12,
                color       : 'var(--color-text-primary)',
              }}
              itemStyle={{ color: 'var(--color-text-secondary)' }}
              labelStyle={{ color: 'var(--color-text-primary)' }}
              wrapperStyle={{ zIndex: 1000 }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Legenda customizada */}
        <div className={styles.legend}>
          {data.map((c, i) => (
            <div key={i} className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: COLORS[i % COLORS.length] }} />
              <span className={styles.legendName}>{c.category}</span>
              <span className={`${styles.legendPct} mono`}>{c.percentage}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
