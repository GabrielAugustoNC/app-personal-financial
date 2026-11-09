// ============================================================
// AnalyticsKpiStrip — Faixa de 6 KPIs compactos no topo do Analytics.
// Exibe: Receita Total, Despesa Total, Saldo Líquido, Taxa de Poupança,
// Maior Categoria, Média Mensal de Despesas.
//
// Os valores recebidos já vêm filtrados pelo MonthSelector do AnalyticsDashboard,
// garantindo que os cards reflitam exatamente o período/meses selecionados.
// ============================================================

import { formatCurrency } from '@/utils/format';
import styles from './AnalyticsKpiStrip.module.scss';

interface AnalyticsKpiStripProps {
  totalIncome      : number;
  totalExpenses    : number;
  netBalance       : number;
  categoryBreakdown: { category: string; amount: number }[];
  monthCount       : number;   // Número de meses no período — para calcular a média mensal
  isLoading        : boolean;
}

interface MiniKpi {
  label  : string;
  value  : string;
  color ?: string;
}

export function AnalyticsKpiStrip({
  totalIncome,
  totalExpenses,
  netBalance,
  categoryBreakdown,
  monthCount,
  isLoading,
}: AnalyticsKpiStripProps) {
  if (isLoading) {
    return (
      <div className={styles.strip}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className={`skeleton ${styles.miniCard}`}
            style={{ animationDelay: `${i * 0.06}s`, minHeight: 60 }}
          />
        ))}
      </div>
    );
  }

  const savingsRate   = totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : 0;
  const topCategory   = categoryBreakdown[0]?.category ?? '—';
  const avgMonthlyExp = monthCount > 0 ? totalExpenses / monthCount : totalExpenses;

  const kpis: MiniKpi[] = [
    {
      label: 'Receita Total',
      value: formatCurrency(totalIncome),
      color: 'var(--color-income)',
    },
    {
      label: 'Despesa Total',
      value: formatCurrency(totalExpenses),
      color: 'var(--color-expense)',
    },
    {
      label: 'Saldo Líquido',
      value: formatCurrency(netBalance),
      color: netBalance >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
    },
    {
      label: 'Taxa de Poupança',
      value: `${savingsRate}%`,
      color: savingsRate > 0 ? 'var(--color-income)' : 'var(--color-expense)',
    },
    {
      label: 'Maior Categoria',
      value: topCategory,
    },
    {
      label: 'Média Mensal Desp.',
      value: formatCurrency(avgMonthlyExp),
      color: 'var(--color-expense)',
    },
  ];

  return (
    <div className={styles.strip}>
      {kpis.map((kpi, i) => (
        <div key={i} className={styles.miniCard}>
          <span className={styles.miniLabel}>{kpi.label}</span>
          <span
            className={`${styles.miniValue} mono`}
            style={kpi.color ? { color: kpi.color } : undefined}
          >
            {kpi.value}
          </span>
        </div>
      ))}
    </div>
  );
}
