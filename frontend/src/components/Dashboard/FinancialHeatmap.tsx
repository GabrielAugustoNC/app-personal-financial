// ============================================================
// FinancialHeatmap — Grade de células representando intensidade
// de gastos por dia (últimos 90 dias). Implementado com divs CSS.
// ============================================================

import { useMemo } from 'react';
import type { Transaction } from '@/types/index';
import styles from './FinancialHeatmap.module.scss';

interface FinancialHeatmapProps {
  transactions: Transaction[];
}

const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const DAYS_COUNT = 91; // ~13 semanas

export function FinancialHeatmap({ transactions }: FinancialHeatmapProps) {
  const { cells, monthLabels, maxAmount } = useMemo(() => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // Gerar os 91 dias (do mais antigo ao mais recente)
    const days: { date: Date; dateStr: string }[] = [];
    for (let i = DAYS_COUNT - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days.push({ date: d, dateStr: d.toISOString().substring(0, 10) });
    }

    // Calcular total de despesas por dia
    const totalByDay = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense') continue;
      const dayStr = t.date.substring(0, 10);
      totalByDay.set(dayStr, (totalByDay.get(dayStr) ?? 0) + t.amount);
    }

    const amounts = [...totalByDay.values()];
    const max = amounts.length > 0 ? Math.max(...amounts) : 1;

    // Rótulos de mês: pegar o primeiro dia de cada mês no range
    const seen = new Set<string>();
    const monthLbls: { label: string; index: number }[] = [];
    days.forEach((d, i) => {
      const key = `${d.date.getFullYear()}-${d.date.getMonth()}`;
      if (!seen.has(key)) {
        seen.add(key);
        monthLbls.push({ label: MONTHS[d.date.getMonth()], index: i });
      }
    });

    return { cells: days, monthLabels: monthLbls, maxAmount: max };
  }, [transactions]);

  // Nível de intensidade 0-4
  function getLevel(dateStr: string): number {
    const total = transactions
      .filter(t => t.type === 'expense' && t.date.startsWith(dateStr))
      .reduce((s, t) => s + t.amount, 0);
    if (total === 0) return 0;
    return Math.min(4, Math.ceil((total / maxAmount) * 4));
  }

  const OPACITIES = [0.04, 0.18, 0.36, 0.60, 1.0];

  return (
    <div className={styles.wrapper}>
      <span className={styles.title}>Heatmap Financeiro</span>

      {/* Rótulos de mês */}
      <div className={styles.monthRow}>
        {monthLabels.map((m, i) => (
          <span
            key={i}
            className={styles.monthLabel}
            style={{ gridColumn: `${m.index + 1}` }}
          >
            {m.label}
          </span>
        ))}
      </div>

      {/* Grade de células (13 colunas × 7 linhas) */}
      <div className={styles.grid}>
        {cells.map((d, i) => {
          const level = getLevel(d.dateStr);
          const amount = transactions
            .filter(t => t.type === 'expense' && t.date.startsWith(d.dateStr))
            .reduce((s, t) => s + t.amount, 0);
          return (
            <div
              key={i}
              className={styles.cell}
              title={`${d.dateStr}: ${amount > 0 ? `R$ ${amount.toFixed(2)}` : 'Sem gastos'}`}
              style={{
                background: level === 0
                  ? 'var(--color-bg-elevated)'
                  : `rgba(232, 77, 61, ${OPACITIES[level]})`,
              }}
            />
          );
        })}
      </div>

      <div className={styles.legend}>
        <span className={styles.legendLabel}>Menos</span>
        {OPACITIES.map((op, i) => (
          <div
            key={i}
            className={styles.legendCell}
            style={{ background: i === 0 ? 'var(--color-bg-elevated)' : `rgba(232,77,61,${op})` }}
          />
        ))}
        <span className={styles.legendLabel}>Mais</span>
      </div>
    </div>
  );
}
