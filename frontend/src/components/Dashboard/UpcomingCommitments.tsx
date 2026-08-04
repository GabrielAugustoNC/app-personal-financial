// ============================================================
// UpcomingCommitments — Card lateral com os 3 próximos
// compromissos a vencer. Botão de pagar parcela.
// ============================================================

import { useState } from 'react';
import { AlertTriangle, Clock, CreditCard } from 'lucide-react';
import type { Commitment } from '@/types/commitment';
import { calcNextDue, daysUntilDue } from '@/utils/financialCalculations';
import { formatCurrency } from '@/utils/format';
import styles from './UpcomingCommitments.module.scss';

interface UpcomingCommitmentsProps {
  commitments: Commitment[];
  onPay      : (id: string) => Promise<void>;
  isLoading ?: boolean;
}

export function UpcomingCommitments({ commitments, onPay, isLoading }: UpcomingCommitmentsProps) {
  const [paying, setPaying] = useState<string | null>(null);

  // Filtrar ativos, ordenar pelo vencimento mais próximo, pegar top 3
  const sorted = commitments
    .filter(c => c.status === 'active')
    .map(c => ({ ...c, days: daysUntilDue(c), nextDue: calcNextDue(c) }))
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);

  // Ocultar completamente se não houver compromissos ativos
  if (!isLoading && sorted.length === 0) return null;

  async function handlePay(id: string) {
    setPaying(id);
    try { await onPay(id); }
    finally { setPaying(null); }
  }

  const progressPct = (c: Commitment) =>
    c.total_installments > 0
      ? Math.round((c.paid_installments / c.total_installments) * 100)
      : 0;

  return (
    <div className={styles.card}>
      <span className={styles.title}>Próximos Compromissos</span>

      {isLoading ? (
        <div className={styles.skeletonList}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 72, borderRadius: 10, animationDelay: `${i * 0.08}s` }} />
          ))}
        </div>
      ) : (
        <div className={styles.list}>
          {sorted.map(item => {
            const isUrgent = item.days <= 3;
            const pct      = progressPct(item);

            return (
              <div key={item.id} className={styles.item}>
                {/* Nome + badge de urgência */}
                <div className={styles.itemHeader}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span
                    className={styles.daysLabel}
                    style={{ color: isUrgent ? 'var(--color-expense)' : 'var(--color-text-muted)' }}
                  >
                    {isUrgent
                      ? <><AlertTriangle size={11} /> {item.days}d</>
                      : <><Clock size={11} /> {item.days}d</>
                    }
                  </span>
                </div>

                {/* Valor da parcela */}
                <span className={`${styles.installment} mono`}>
                  {formatCurrency(item.installment_amount)} / parcela
                </span>

                {/* Mini barra de progresso */}
                <div className={styles.progressTrack}>
                  <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                </div>
                <span className={styles.progressLabel}>
                  {item.paid_installments}/{item.total_installments} parcelas pagas
                </span>

                {/* Botão pagar */}
                <button
                  className={styles.payBtn}
                  onClick={() => handlePay(item.id)}
                  disabled={paying === item.id}
                >
                  <CreditCard size={13} />
                  {paying === item.id ? 'Pagando...' : 'Pagar parcela'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
