// ============================================================
// TransactionGroup — Lista de transações agrupadas por período
// temporal (Hoje / Ontem / Esta Semana / Este Mês / Mmm YYYY).
// ============================================================

import {
  ShoppingCart, Car, Home, Heart, BookOpen, Gamepad2,
  Shirt, Tv, CreditCard, Landmark, DollarSign, Briefcase,
  Gift, TrendingUp, HelpCircle, ArrowRight, Receipt,
} from 'lucide-react';
import type { Transaction } from '@/types/index';
import { groupTransactions } from '@/utils/financialCalculations';
import { formatCurrency }    from '@/utils/format';
import styles from './TransactionGroup.module.scss';

// Mapeamento categoria → ícone Lucide
const CATEGORY_ICON: Record<string, React.ReactNode> = {
  'Alimentação'       : <ShoppingCart size={15} />,
  'Transporte'        : <Car size={15} />,
  'Moradia'           : <Home size={15} />,
  'Saúde'             : <Heart size={15} />,
  'Educação'          : <BookOpen size={15} />,
  'Lazer'             : <Gamepad2 size={15} />,
  'Vestuário'         : <Shirt size={15} />,
  'Assinaturas'       : <Tv size={15} />,
  'Cartão de Crédito' : <CreditCard size={15} />,
  'Empréstimos'       : <Landmark size={15} />,
  'Salário'           : <DollarSign size={15} />,
  'Freelance'         : <Briefcase size={15} />,
  'Presente'          : <Gift size={15} />,
  'Investimentos'     : <TrendingUp size={15} />,
};

// Categorias que suportam detalhamento de fatura — usa startsWith para cobrir
// variações como "Cartão de Crédito - Nubank", "Cartão de Crédito - Bradesco", etc.
const isCardCategory = (category: string) =>
  category.toLowerCase().startsWith('cartão de crédito') ||
  category.toLowerCase().startsWith('cartao de credito');

function CategoryIcon({ category }: { category: string }) {
  return (
    <span className={styles.categoryIcon}>
      {CATEGORY_ICON[category] ?? <HelpCircle size={15} />}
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
                <CategoryIcon category={tx.category} />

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
