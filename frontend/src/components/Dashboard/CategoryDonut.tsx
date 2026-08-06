// ============================================================
// CategoryDonut — PieChart donut de distribuição de despesas.
// Top 6 categorias + "Outros". Label central com total.
// Legenda customizada à direita.
// ============================================================

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { CategoryBreakdown } from '@/types/analytics';
import { formatCurrency } from '@/utils/format';
import styles from './CategoryDonut.module.scss';

const COLORS = ['#7C6AF7','#00D9A3','#FF5B7F','#60A5FA','#F59E0B','#EC4899','#8888AA'];

interface CategoryDonutProps {
  breakdown : CategoryBreakdown[];
  isLoading?: boolean;
}

export function CategoryDonut({ breakdown, isLoading }: CategoryDonutProps) {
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
          amount    : rest.reduce((s, c) => s + c.amount, 0),
          percentage: 0,
          count     : rest.reduce((s, c) => s + c.count, 0),
        },
      ]
    : top;

  const total = data.reduce((s, c) => s + c.amount, 0);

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

            {/* Label central — textos SVG direto no PieChart, fora do <Pie> */}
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

            <Tooltip
              formatter={(v: number, name: string) => [formatCurrency(v), name]}
              contentStyle={{
                background  : 'var(--color-bg-modal)',
                border      : '1px solid var(--color-border-medium)',
                borderRadius: 10,
                fontSize    : 12,
                color       : 'var(--color-text-primary)',
              }}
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
