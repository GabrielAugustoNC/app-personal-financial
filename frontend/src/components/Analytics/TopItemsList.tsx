// ============================================================
// TopItemsList — Lista de top 5 despesas ou receitas com variação.
// Indicador ↑/↓ colorido e barra de progresso proporcional.
// ============================================================

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatCurrency } from '@/utils/format';
import styles from './TopItemsList.module.scss';

export interface TopItem {
  title   : string;
  category: string;
  amount  : number;
  change  : number;    // diff_pct — 0 se sem histórico
  trend   : 'up' | 'down' | 'stable';
  type    : 'income' | 'expense';
}

interface TopItemsListProps {
  items    : TopItem[];
  title    : string;
  isLoading?: boolean;
}

function TrendBadge({ change, trend, type }: Pick<TopItem, 'change' | 'trend' | 'type'>) {
  if (trend === 'stable' || change === 0) {
    return <span className={styles.trendStable}><Minus size={11} /> Estável</span>;
  }

  // Para despesas: subida é ruim (vermelho), queda é boa (verde)
  // Para receitas: subida é boa (verde), queda é ruim (vermelho)
  const isGood =
    (type === 'expense' && trend === 'down') ||
    (type === 'income'  && trend === 'up');

  const Icon = trend === 'up' ? TrendingUp : TrendingDown;
  const absChange = Math.abs(change);

  return (
    <span className={isGood ? styles.trendGood : styles.trendBad}>
      <Icon size={11} />
      {change > 0 ? '+' : ''}{absChange}%
    </span>
  );
}

export function TopItemsList({ items, title, isLoading }: TopItemsListProps) {
  if (isLoading) {
    return (
      <div className={styles.card}>
        <span className={styles.cardTitle}>{title}</span>
        <div className={styles.list}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 44, borderRadius: 8, animationDelay: `${i * 0.07}s` }} />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.card}>
        <span className={styles.cardTitle}>{title}</span>
        <p className={styles.empty}>Sem dados no período.</p>
      </div>
    );
  }

  const maxAmount = Math.max(...items.map(i => i.amount));

  return (
    <div className={styles.card}>
      <span className={styles.cardTitle}>{title}</span>
      <div className={styles.list}>
        {items.map((item, i) => {
          const barWidth = maxAmount > 0 ? Math.round((item.amount / maxAmount) * 100) : 0;
          const barColor = item.type === 'income' ? 'var(--color-income)' : 'var(--color-expense)';

          return (
            <div key={i} className={styles.item}>
              <div className={styles.itemHeader}>
                <div className={styles.itemMeta}>
                  <span className={styles.itemTitle}>{item.title}</span>
                  <span className={styles.itemCategory}>{item.category}</span>
                </div>
                <div className={styles.itemRight}>
                  <span className={`${styles.itemAmount} mono`}>{formatCurrency(item.amount)}</span>
                  <TrendBadge change={item.change} trend={item.trend} type={item.type} />
                </div>
              </div>
              {/* Barra de progresso proporcional ao maior valor da lista */}
              <div className={styles.barTrack}>
                <div className={styles.barFill} style={{ width: `${barWidth}%`, background: barColor }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
