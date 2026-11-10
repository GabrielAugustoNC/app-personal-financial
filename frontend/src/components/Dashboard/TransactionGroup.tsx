// ============================================================
// TransactionGroup — Lista de transações agrupadas por período
// temporal (Hoje / Ontem / Esta Semana / Este Mês / Mmm YYYY).
// ============================================================

import {
  ArrowRight, Receipt,
} from 'lucide-react';
import type { Transaction } from '@/types/index';
import { groupTransactions } from '@/utils/financialCalculations';
import { formatCurrency }    from '@/utils/format';
import styles from './TransactionGroup.module.scss';
import { getCategoryIcon } from '@/utils/categoryIcons';

// Categorias que suportam detalhamento de fatura — usa startsWith para cobrir
// variações como "Cartão de Crédito - Nubank", "Cartão de Crédito - Bradesco", etc.
const isCardCategory = (category: string) =>
  category.toLowerCase().startsWith('cartão de crédito') ||
  category.toLowerCase().startsWith('cartao de credito');

function CategoryIcon({ category, type }: { category: string; type: 'income' | 'expense' }) {
  return (
    <span
      className={styles.categoryIcon}
      style={{
        display        : 'flex',
        alignItems     : 'center',
        justifyContent : 'center',
        width          : 30,
        height         : 30,
        borderRadius   : 8,
        flexShrink     : 0,
        background     : type === 'expense' ? 'var(--color-expense-bg)' : 'var(--color-income-bg)',
        color          : type === 'expense' ? 'var(--color-expense)'    : 'var(--color-income)',
      }}
    >
      {getCategoryIcon(category, type, 14)}
    </span>
  );
}

interface TransactionGroupProps {
  transactions       : Transaction[];
  maxItems          ?: number;
  onEdit            ?: (t: Transaction) => void;
  onOpenCardDetails ?: (t: Transaction) => void;
  onViewAll         ?: () => void;
}

export function TransactionGroup({
  transactions,
  maxItems = 20,
  onEdit,
  onOpenCardDetails,
  onViewAll,
}: TransactionGroupProps) {
  const limited = transactions.slice(0, maxItems);
  const groups  = groupTransactions(limited);

  if (limited.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>Nenhuma transação encontrada.</p>
      </div>
    );
  }

  function formatDate(dateStr: string): string {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }

  return (
    <div className={styles.container}>
      {groups.map(group => (
        <div key={group.group} className={styles.group}>

          {/* Cabeçalho do grupo */}
          <div className={styles.groupHeader}>
            <span className={styles.groupLabel}>{group.group}</span>
            <div className={styles.groupTotals}>
              {group.totalIncome > 0 && (
                <span className={styles.groupIncome}>+{formatCurrency(group.totalIncome)}</span>
              )}
              {group.totalExpense > 0 && (
                <span className={styles.groupExpense}>-{formatCurrency(group.totalExpense)}</span>
              )}
            </div>
          </div>

          {/* Lista de transações do grupo */}
          <div className={styles.groupItems}>
            {group.transactions.map(tx => (
              <div key={tx.id} className={styles.item} onClick={() => onEdit?.(tx)}>

                {/* Ícone da categoria */}
                <CategoryIcon category={tx.category} type={tx.type} />

                {/* Info principal */}
                <div className={styles.itemMeta}>
                  <span className={styles.itemTitle}>{tx.title}</span>
                  <span className={styles.itemSub}>{tx.category}</span>
                </div>

                {/* Lado direito: valor + data + botão detalhar fatura */}
                <div className={styles.itemRight}>
                  <span
                    className={`${styles.itemAmount} mono`}
                    style={{ color: tx.type === 'income' ? 'var(--color-income)' : 'var(--color-expense)' }}
                  >
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                  <span className={styles.itemDate}>{formatDate(tx.date)}</span>

                  {/* Botão de detalhar fatura — visível apenas para Cartão de Crédito */}
                  {onOpenCardDetails && isCardCategory(tx.category) && (
                    <button
                      className={styles.cardDetailBtn}
                      title="Detalhar fatura do cartão"
                      onClick={e => { e.stopPropagation(); onOpenCardDetails(tx); }}
                    >
                      <Receipt size={11} />
                      Ver fatura
                    </button>
                  )}
                </div>

              </div>
            ))}
          </div>

        </div>
      ))}

      {/* Link "Ver todas" */}
      {onViewAll && transactions.length >= maxItems && (
        <button className={styles.viewAll} onClick={onViewAll}>
          Ver todas as transações <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
}
