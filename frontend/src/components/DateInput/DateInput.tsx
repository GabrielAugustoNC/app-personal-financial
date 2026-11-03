// ============================================================
// DateInput — substituto completo do <input type="date"> nativo.
// API idêntica: value em "yyyy-mm-dd", onChange com evento sintético
// compatível com ChangeEvent<HTMLInputElement>.
// Sem dependências externas — calendário 100% customizado.
// ============================================================

import { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Calendar, X } from 'lucide-react';
import styles from './DateInput.module.scss';

// ---- Helpers ----------------------------------------------------------------

const MONTHS_PT = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];
const DAYS_SHORT = ['D','S','T','Q','Q','S','S'];

/** Converte "yyyy-mm-dd" → { year, month (0-11), day } ou null */
function parseISO(value: string): { year: number; month: number; day: number } | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m - 1, day: d };
}

/** Converte { year, month (0-11), day } → "yyyy-mm-dd" */
function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Formata para exibição "dd/mm/aaaa" */
function formatDisplay(value: string): string {
  const p = parseISO(value);
  if (!p) return '';
  return `${String(p.day).padStart(2, '0')}/${String(p.month + 1).padStart(2, '0')}/${p.year}`;
}

/** Retorna os dias do mês, com offset inicial para começar no dia certo */
function buildCalendar(year: number, month: number): (number | null)[] {
  const firstDow = new Date(year, month, 1).getDay(); // 0=Dom
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array(firstDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

function isToday(year: number, month: number, day: number): boolean {
  const t = new Date();
  return t.getFullYear() === year && t.getMonth() === month && t.getDate() === day;
}

// ---- Props ------------------------------------------------------------------

interface DateInputProps {
  /** Valor no formato "yyyy-mm-dd" (controlado) */
  value: string;
  /** Igual a ChangeEvent<HTMLInputElement> para ser drop-in */
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  /** "yyyy-mm-dd" — não permite selecionar antes desta data */
  min?: string;
  /** "yyyy-mm-dd" — não permite selecionar após esta data */
  max?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

// ---- Componente -------------------------------------------------------------

export function DateInput({
  value,
  onChange,
  name,
  id,
  placeholder = 'dd/mm/aaaa',
  min,
  max,
  required: _required,
  disabled,
  className,
}: DateInputProps) {
  const today = new Date();

  // Mês/Ano que o calendário está a mostrar
  const [viewYear,  setViewYear]  = useState(() => parseISO(value)?.year  ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => parseISO(value)?.month ?? today.getMonth());
  const [open, setOpen] = useState(false);

  // Quando o value externo muda (ex: limpar filtros), sincronizar a vista
  useEffect(() => {
    const p = parseISO(value);
    if (p) { setViewYear(p.year); setViewMonth(p.month); }
  }, [value]);

  const wrapperRef = useRef<HTMLDivElement>(null);

  // Fechar ao clicar fora
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Fechar com Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  // Emite evento sintético compatível com ChangeEvent<HTMLInputElement>
  const emit = useCallback((isoValue: string) => {
    const nativeInput = document.createElement('input');
    nativeInput.name  = name ?? '';
    Object.defineProperty(nativeInput, 'value', { value: isoValue });
    const event = { target: nativeInput, currentTarget: nativeInput } as unknown as React.ChangeEvent<HTMLInputElement>;
    onChange(event);
  }, [onChange, name]);

  // Selecionar um dia
  const selectDay = useCallback((day: number) => {
    const iso = toISO(viewYear, viewMonth, day);
    // Respeitar min/max
    if (min && iso < min) return;
    if (max && iso > max) return;
    emit(iso);
    setOpen(false);
  }, [viewYear, viewMonth, min, max, emit]);

  // Limpar
  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    emit('');
  };

  // Navegar mês
  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  // Navegar ano diretamente
  const prevYear = () => setViewYear(y => y - 1);
  const nextYear = () => setViewYear(y => y + 1);

  // Ir para hoje
  const goToday = () => {
    const iso = toISO(today.getFullYear(), today.getMonth(), today.getDate());
    if (min && iso < min) return;
    if (max && iso > max) return;
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    emit(iso);
    setOpen(false);
  };

  const parsed    = parseISO(value);
  const cells     = buildCalendar(viewYear, viewMonth);
  const displayed = formatDisplay(value);

  const isDayDisabled = (day: number): boolean => {
    const iso = toISO(viewYear, viewMonth, day);
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const isDaySelected = (day: number): boolean =>
    !!parsed && parsed.year === viewYear && parsed.month === viewMonth && parsed.day === day;

  return (
    <div
      ref={wrapperRef}
      className={[styles.wrapper, className, disabled ? styles.wrapperDisabled : ''].filter(Boolean).join(' ')}
    >
      {/* Trigger */}
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={[styles.trigger, open ? styles.triggerOpen : '', displayed ? styles.triggerFilled : ''].filter(Boolean).join(' ')}
        onClick={() => !disabled && setOpen(o => !o)}
      >
        <Calendar size={14} className={styles.triggerIcon} />
        <span className={styles.triggerText}>
          {displayed || <span className={styles.triggerPlaceholder}>{placeholder}</span>}
        </span>
        {displayed && !disabled && (
          <span
            role="button"
            aria-label="Limpar data"
            className={styles.clearBtn}
            onClick={clear}
            onMouseDown={e => e.stopPropagation()}
          >
            <X size={12} />
          </span>
        )}
      </button>

      {/* Popup do calendário */}
      {open && (
        <div className={styles.popup} role="dialog" aria-label="Selecionar data">

          {/* Cabeçalho: navegação de mês */}
          <div className={styles.header}>
            <button type="button" className={styles.navBtn} onClick={prevMonth} aria-label="Mês anterior">
              <ChevronLeft size={14} />
            </button>

            {/* Mês + Ano com navegação de ano inline */}
            <div className={styles.monthYear}>
              <button type="button" className={styles.yearNavBtn} onClick={prevYear} aria-label="Ano anterior">
                <ChevronLeft size={11} />
              </button>
              <span className={styles.monthYearLabel}>
                {MONTHS_PT[viewMonth]} {viewYear}
              </span>
              <button type="button" className={styles.yearNavBtn} onClick={nextYear} aria-label="Próximo ano">
                <ChevronRight size={11} />
              </button>
            </div>

            <button type="button" className={styles.navBtn} onClick={nextMonth} aria-label="Próximo mês">
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Nomes dos dias */}
          <div className={styles.dayNames}>
            {DAYS_SHORT.map((d, i) => (
              <span key={i} className={styles.dayName}>{d}</span>
            ))}
          </div>

          {/* Grelha de dias */}
          <div className={styles.grid}>
            {cells.map((day, i) => {
              if (day === null) return <span key={`e-${i}`} className={styles.cellEmpty} />;
              const selected  = isDaySelected(day);
              const todayFlag = isToday(viewYear, viewMonth, day);
              const disabled  = isDayDisabled(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  aria-label={`${day} de ${MONTHS_PT[viewMonth]} de ${viewYear}`}
                  aria-pressed={selected}
                  onClick={() => selectDay(day)}
                  className={[
                    styles.cell,
                    selected  ? styles.cellSelected  : '',
                    todayFlag ? styles.cellToday     : '',
                    disabled  ? styles.cellDisabled  : '',
                  ].filter(Boolean).join(' ')}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Rodapé */}
          <div className={styles.footer}>
            <button type="button" className={styles.footerBtn} onClick={clear}>
              Limpar
            </button>
            <button type="button" className={styles.footerBtnPrimary} onClick={goToday}>
              Hoje
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
