// ============================================================
// InsightCard — Bloco de 4 insights financeiros computados
// localmente. Estrutura visual para futura integração com IA.
// ============================================================

import {
  TrendingDown, TrendingUp, Calendar, Tag, Sparkles, Minus,
} from 'lucide-react';
import type { AnalyticsOverview } from '@/types/analytics';
import type { Transaction }       from '@/types/index';
import type { Commitment }        from '@/types/commitment';
import { daysUntilDue }           from '@/utils/financialCalculations';
import styles from './InsightCard.module.scss';

interface InsightCardProps {
  overview    : AnalyticsOverview | null;
  transactions: Transaction[];
  commitments : Commitment[];
}

interface InsightItem {
  icon    : React.ReactNode;
  label   : string;
  value   : string;
  text    : string;
  positive: boolean | null;
}

function computeInsights(
  overview: AnalyticsOverview | null,
  commitments: Commitment[],
): InsightItem[] {
  const insights: InsightItem[] = [];

  // 1 — Maior categoria do mês
  const topCat = overview?.category_breakdown?.[0];
  insights.push({
    icon    : <Tag size={15} />,
    label   : 'Maior categoria',
    value   : topCat ? topCat.category : '—',
    text    : topCat
      ? `${topCat.percentage}% das despesas em ${topCat.category}`
      : 'Sem dados de categoria',
    positive: null,
  });

  // 2 — Economia vs mês anterior
  const monthComp = overview?.month_comparison ?? [];
  const incItems  = monthComp.filter(c => c.type === 'income');
  const expItems  = monthComp.filter(c => c.type === 'expense');
  const curBal    = incItems.reduce((s, i) => s + i.current_month, 0)
                  - expItems.reduce((s, i) => s + i.current_month, 0);
  const prevBal   = incItems.reduce((s, i) => s + i.last_month, 0)
                  - expItems.reduce((s, i) => s + i.last_month, 0);
  const savingsDiff = prevBal !== 0
    ? Math.round(((curBal - prevBal) / Math.abs(prevBal)) * 100)
    : 0;
  insights.push({
    icon    : savingsDiff >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />,
    label   : 'Economia vs mês anterior',
    value   : savingsDiff !== 0 ? `${savingsDiff > 0 ? '+' : ''}${savingsDiff}%` : '—',
    text    : savingsDiff > 0
      ? 'Saldo melhor que o mês anterior'
      : savingsDiff < 0
      ? 'Saldo pior que o mês anterior'
      : 'Sem dados comparativos',
    positive: savingsDiff > 0 ? true : savingsDiff < 0 ? false : null,
  });

  // 3 — Próximo compromisso
  const nextDue = commitments
    .filter(c => c.status === 'active')
    .map(c => ({ commitment: c, days: daysUntilDue(c) }))
    .sort((a, b) => a.days - b.days)[0];
  insights.push({
    icon    : <Calendar size={15} />,
    label   : 'Próximo compromisso',
    value   : nextDue ? `${nextDue.days}d` : '—',
    text    : nextDue
      ? `${nextDue.commitment.name} vence em ${nextDue.days} dias`
      : 'Sem compromissos ativos',
    positive: nextDue ? (nextDue.days > 7 ? true : false) : null,
  });

  // 4 — Categoria com maior crescimento
  const growingCat = [...monthComp]
    .filter(c => c.type === 'expense' && c.diff_pct > 0)
    .sort((a, b) => b.diff_pct - a.diff_pct)[0];
  insights.push({
    icon    : <Minus size={15} />,
    label   : 'Maior crescimento',
    value   : growingCat ? `+${growingCat.diff_pct}%` : '—',
    text    : growingCat
      ? `${growingCat.category} cresceu ${growingCat.diff_pct}% vs mês anterior`
      : 'Sem variações detectadas',
    positive: growingCat ? false : null,
  });

  return insights;
}

export function InsightCard({ overview, transactions: _transactions, commitments }: InsightCardProps) {
  const insights = computeInsights(overview, commitments);

  return (
    <div className={styles.card}>
      {/* Header com badge IA */}
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <Sparkles size={14} className={styles.sparkIcon} />
          <span className={styles.title}>Insights Financeiros</span>
        </div>
        <span className={styles.aiBadge}>IA</span>
      </div>

      {/* Grid 2×2 de mini-cards */}
      <div className={styles.grid}>
        {insights.map((ins, i) => (
          <div key={i} className={styles.miniCard}>
            <div className={styles.miniHeader}>
              <span
                className={styles.miniIcon}
                style={{
                  color: ins.positive === true
                    ? 'var(--color-income)'
                    : ins.positive === false
                    ? 'var(--color-expense)'
                    : 'var(--color-text-muted)',
                }}
              >
                {ins.icon}
              </span>
              <span className={styles.miniLabel}>{ins.label}</span>
            </div>
            <span
              className={`${styles.miniValue} mono`}
              style={{
                color: ins.positive === true
                  ? 'var(--color-income)'
                  : ins.positive === false
                  ? 'var(--color-expense)'
                  : 'var(--color-text-primary)',
              }}
            >
              {ins.value}
            </span>
            <p className={styles.miniText}>{ins.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
