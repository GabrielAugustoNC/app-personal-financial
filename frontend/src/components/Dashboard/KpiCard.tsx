// ============================================================
// KpiCard — Card de KPI com sparkline, variação vs mês anterior
// e texto de insight contextual.
// ============================================================

import { LineChart, Line } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import styles from './KpiCard.module.scss';

interface KpiCardProps {
  label      : string;
  value      : string;           // Já formatado
  change     : number;           // Variação % vs mês anterior
  changeType : 'income' | 'expense' | 'neutral';
  sparkline  : number[];         // 7 pontos para o mini-gráfico
  insight    : string;
  icon       : React.ReactNode;
  isLoading ?: boolean;
}

function getChangeColor(change: number, changeType: KpiCardProps['changeType']): string {
  if (changeType === 'neutral') return 'var(--color-text-muted)';
  if (change === 0)             return 'var(--color-text-muted)';
  const positive =
    (changeType === 'income'  && change > 0) ||
    (changeType === 'expense' && change < 0);
  return positive ? 'var(--color-income)' : 'var(--color-expense)';
}

function getAccentColor(changeType: KpiCardProps['changeType']): string {
  if (changeType === 'income')  return 'var(--color-income)';
  if (changeType === 'expense') return 'var(--color-expense)';
  return 'var(--color-balance)';
}

export function KpiCard({
  label, value, change, changeType, sparkline, insight, icon, isLoading,
}: KpiCardProps) {
  if (isLoading) {
    return (
      <div className={styles.card}>
        <div className="skeleton" style={{ height: 14, width: '55%', borderRadius: 6 }} />
        <div className="skeleton" style={{ height: 36, width: '75%', borderRadius: 8 }} />
        <div className="skeleton" style={{ height: 10, width: '45%', borderRadius: 6 }} />
      </div>
    );
  }

  const changeColor = getChangeColor(change, changeType);
  const accentColor = getAccentColor(changeType);
  const sparkColor  = accentColor;
  const sparkData   = sparkline.map(v => ({ v }));
  const absChange   = Math.abs(change);
  const TrendIcon   = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;

  return (
    <div className={styles.card}>

      {/* Rótulo + ícone colorido + badge de variação */}
      <div className={styles.header}>
        <div
          className={styles.iconWrap}
          style={{ color: accentColor, background: accentColor === 'var(--color-income)'
            ? 'var(--color-income-bg)'
            : accentColor === 'var(--color-expense)'
            ? 'var(--color-expense-bg)'
            : 'var(--color-balance-bg)'
          }}
        >
          {icon}
        </div>
        <span className={styles.label}>{label}</span>
        {change !== 0 && (
          <span className={styles.badge} style={{ color: changeColor }}>
            <TrendIcon size={11} />
            {absChange}%
          </span>
        )}
      </div>

      {/* Valor principal + sparkline */}
      <div className={styles.valueRow}>
        <span className={`${styles.value} mono`}>{value}</span>
        <LineChart width={68} height={28} data={sparkData} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={sparkColor}
            strokeWidth={1.8}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </div>

      {/* Insight */}
      {insight && <p className={styles.insight}>{insight}</p>}
    </div>
  );
}
