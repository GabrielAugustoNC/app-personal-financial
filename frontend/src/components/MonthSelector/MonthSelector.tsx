// ============================================================
// MonthSelector — Seletor de período baseado em meses reais.
// Substitui o PeriodSelector (7d/30d/12m) em todas as telas.
// Exibe apenas os meses que possuem transações cadastradas.
// Suporta seleção múltipla e navegação por ano.
// ============================================================

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MonthSelection } from '@/types/wallet';
import type { Transaction }    from '@/types/index';
import {
  getAvailableYears,
  getAvailableMonths,
} from '@/utils/financialCalculations';
import styles from './MonthSelector.module.scss';

const MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

interface MonthSelectorProps {
  selection   : MonthSelection;
  onChange    : (s: MonthSelection) => void;
  transactions: Transaction[];
}

export function MonthSelector({ selection, onChange, transactions }: MonthSelectorProps) {
  // displayYear controls which year's months are shown in the UI
  const [displayYear, setDisplayYear] = useState<number>(selection.year);

  // Sync displayYear when selection.year changes externally
  useEffect(() => {
    setDisplayYear(selection.year);
  }, [selection.year]);

  const availableYears  = getAvailableYears(transactions);
  const availableMonths = getAvailableMonths(transactions, displayYear);

  // Whether all available months for the displayed year are currently selected
  const allSelected =
    availableMonths.length > 0 &&
    availableMonths.every(m => selection.year === displayYear && selection.months.includes(m));

  // Navigate to previous year (only if there's data there)
  function handlePrevYear() {
    const prevYear = displayYear - 1;
    if (availableYears.includes(prevYear)) {
      const months = getAvailableMonths(transactions, prevYear);
      setDisplayYear(prevYear);
      onChange({ year: prevYear, months });
    }
  }

  // Navigate to next year (only if there's data there)
  function handleNextYear() {
    const nextYear = displayYear + 1;
    if (availableYears.includes(nextYear)) {
      const months = getAvailableMonths(transactions, nextYear);
      setDisplayYear(nextYear);
      onChange({ year: nextYear, months });
    }
  }

  // Toggle a single month chip
  function handleToggleMonth(monthIndex: number) {
    if (selection.year !== displayYear) {
      // Switching year — start fresh with just this month
      onChange({ year: displayYear, months: [monthIndex] });
      return;
    }
    const current = selection.months;
    const already = current.includes(monthIndex);
    const updated = already
      ? current.filter(m => m !== monthIndex)
      : [...current, monthIndex].sort((a, b) => a - b);
    onChange({ year: displayYear, months: updated });
  }

  // "Todos" / "Limpar" toggle
  function handleToggleAll() {
    if (allSelected) {
      onChange({ year: displayYear, months: [] });
    } else {
      onChange({ year: displayYear, months: availableMonths });
    }
  }

  const prevYearExists = availableYears.includes(displayYear - 1);
  const nextYearExists = availableYears.includes(displayYear + 1);

  return (
    <div className={styles.wrapper}>
      {/* Year navigation */}
      <div className={styles.yearNav}>
        <button
          className={styles.yearBtn}
          onClick={handlePrevYear}
          disabled={!prevYearExists}
          title="Ano anterior"
        >
          <ChevronLeft size={14} />
        </button>
        <span className={styles.yearLabel}>{displayYear}</span>
        <button
          className={styles.yearBtn}
          onClick={handleNextYear}
          disabled={!nextYearExists}
          title="Próximo ano"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Month chips */}
      <div className={styles.chipsRow}>
        {availableMonths.length === 0 ? (
          <span className={styles.noData}>Sem dados</span>
        ) : (
          <>
            {MONTH_LABELS.map((label, idx) => {
              if (!availableMonths.includes(idx)) return null;
              const isSelected = selection.year === displayYear && selection.months.includes(idx);
              return (
                <button
                  key={idx}
                  className={`${styles.chip} ${isSelected ? styles.chipActive : ''}`}
                  onClick={() => handleToggleMonth(idx)}
                  title={`${label} ${displayYear}`}
                >
                  {label}
                </button>
              );
            })}
            <button
              className={`${styles.chip} ${styles.chipTodos} ${allSelected ? styles.chipActive : ''}`}
              onClick={handleToggleAll}
            >
              {allSelected ? 'Limpar' : 'Todos'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
