// ============================================================
// WalletEvolutionChart — gráfico de linha mostrando a evolução
// anual do saldo da carteira (valores cadastrados manualmente).
// Filtra pelo ano selecionado no MonthSelector do analytics.
// ============================================================

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { useWalletHistory } from '@/hooks/useWalletHistory';
import { formatCurrency } from '@/utils/format';
import styles from './AnalyticsDashboard.module.scss';

interface WalletEvolutionChartProps {
  year: number; // Ano selecionado no MonthSelector
}

// Tooltip customizado para exibir o saldo formatado como moeda.
function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipRow}>
        <span>{label}</span>
      </div>
      <div className={styles.tooltipRow}>
        <span>Carteira</span>
        <span className="mono">{formatCurrency(payload[0].value)}</span>
      </div>
    </div>
  );
}

export function WalletEvolutionChart({ year }: WalletEvolutionChartProps) {
  const { points, isLoading } = useWalletHistory(year);

  if (isLoading) {
    return <div className={`skeleton ${styles.skeletonBlock}`} style={{ height: 180 }} />;
  }

  if (points.length === 0) {
    return (
      <p className={styles.emptyMsg}>
        Nenhum registro de carteira em {year}.
        <br />
        <span style={{ fontSize: '0.75rem' }}>
          Atualize o saldo na sidebar para começar a rastrear.
        </span>
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid
          stroke="var(--color-border)"
          strokeDasharray="4 4"
          vertical={false}
        />
        <XAxis
          dataKey="month"
          tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v: number) =>
            v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`
          }
          tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip content={<CustomTooltip />} />
        {/* Linha de referência em zero para evidenciar carteira negativa */}
        <ReferenceLine y={0} stroke="var(--color-border-medium)" strokeDasharray="3 3" />
        <Line
          type="monotone"
          dataKey="balance"
          name="Carteira"
          stroke="var(--color-accent)"
          strokeWidth={2.5}
          dot={{ fill: 'var(--color-accent)', r: 5, strokeWidth: 0 }}
          activeDot={{ r: 7, strokeWidth: 0 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
