// ============================================================
// KpiCard — Card de KPI premium com sparkline, variação vs mês
// anterior e texto de insight. Seção 1 do Dashboard redesenhado.
// ============================================================

import { LineChart, Line } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import styles from './KpiCard.module.scss';

interface KpiCardProps {
  label      : string;
  value      : string;           // Já formatado (ex: "R$ 4.230,00" ou "18%")
  change     : number;           // Variação % vs mês anterior
  changeType : 'income' | 'expense' | 'neutral';
  sparkline  : number[];         // 7 pontos para o mini-gráfico
  insight    : string;           // Texto até 60 chars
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

function getSparklineColor(changeType: KpiCardProps['changeType']): string {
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
        <div className="skeleton" style={{ height: 14, width: '60%', borderRadius: 6, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 32, width: '80%', borderRadius: 8, marginBottom: 8 }} />
        <div className="skeleton" style={{ height: 10, width: '50%', borderRadius: 6 }} />
      </div>
    );
  }

  const changeColor = getChangeColor(change, changeType);
  const sparkColor  = getSparklineColor(changeType);
  const sparkData   = sparkline.map(v => ({ v }));

  const absChange = Math.abs(change);
  const TrendIcon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;

  return (
    <div className={styles.card}>
      {/* Header: label + ícone */}
      <div className={styles.header}>
        <div className={styles.iconWrap}>{icon}</div>
        <span className={styles.label}>{label}</span>
        {change !== 0 && (
          <span className={styles.badge} style={{ color: changeColor }}>
            <TrendIcon size={11} />
            {absChange}%
          </span>
        )}
      </div>

      {/* Valor principal */}
      <div className={styles.valueRow}>
        <span className={`${styles.value} mono`}>{value}</span>
        {/* Sparkline fixo 64×24 — sem ResponsiveContainer para evitar reflow */}
        <LineChart width={64} height={24} data={sparkData} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={sparkColor}
            strokeWidth={1.5}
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
