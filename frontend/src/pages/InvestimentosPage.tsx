// ============================================================
// InvestimentosPage — patrimônio aportado com juros compostos.
//
// Melhorias incorporadas:
//  1. Rentabilidade acumulada total (%) nos KPIs e cards
//  2. Gráfico consolidado na lista (curva por investimento)
//  3. Simulador de aportes mensais com slider
//  4. Alerta de rendimento abaixo do esperado no card da lista
//  5. Tipos de investimento com tags coloridas e filtro
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type {
  Investment, CreateInvestmentInput, InvestmentType,
  DeleteHistoryInput, UpdateHistoryInput,
} from '@/types/investment';
import {
  INVESTMENT_TYPE_LABELS, INVESTMENT_TYPE_COLORS,
} from '@/types/investment';
import { investmentService } from '@/services/investmentService';
import { formatCurrency } from '@/utils/format';
import {
  Plus, TrendingUp, Pencil, Trash2, X, Check,
  AlertCircle, ArrowLeft, Target, Sparkles,
  BarChart2, Calculator,
} from 'lucide-react';
import styles from './InvestimentosPage.module.scss';

// ---- Constantes ----

const DAY_MS = 86_400_000;
const INVESTMENT_TYPES = Object.keys(INVESTMENT_TYPE_LABELS) as InvestmentType[];

// ---- Helpers ----

function todayInput(): string {
  return new Date().toISOString().substring(0, 10);
}

function addMonths(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + n, 1);
}

function monthLabel(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).slice(2)}`;
}

function formatRate(rate: number): string {
  return `${(rate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% a.m.`;
}

// ---- 1. Rentabilidade acumulada ----

interface AccumulatedReturn {
  totalDeposited: number;
  totalInterest : number;
  returnPct     : number; // (saldo - depositado) / depositado × 100
}

function calcAccumulatedReturn(inv: Investment): AccumulatedReturn {
  const totalDeposited = inv.history
    .filter(e => e.type === 'deposit')
    .reduce((s, e) => s + e.amount, 0);
  const totalInterest = inv.history
    .filter(e => e.type === 'interest')
    .reduce((s, e) => s + e.amount, 0);
  const returnPct = totalDeposited > 0
    ? Math.round(((inv.balance - totalDeposited) / totalDeposited) * 10000) / 100
    : 0;
  return { totalDeposited, totalInterest, returnPct };
}

// ---- 4. Alerta: rendimento dos últimos 30 dias ----

interface Yield30d {
  balance30d   : number;
  realGross    : number;
  deposits30d  : number;
  realYield    : number;
  expectedYield: number;
}

function yieldLast30d(inv: Investment): Yield30d {
  const cutoff = Date.now() - 30 * DAY_MS;

  const recent = inv.history.filter(
    e => new Date(e.date).getTime() > cutoff
  );

  const realYield = recent
    .filter(e => e.type === 'interest')
    .reduce((s, e) => s + e.amount, 0);

  const deposits30d = recent
    .filter(e => e.type === 'deposit')
    .reduce((s, e) => s + e.amount, 0);

  const sorted = [...inv.history].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  let balance30d = 0;
  for (const e of sorted) {
    if (new Date(e.date).getTime() <= cutoff) balance30d = e.balance;
  }
  if (balance30d === 0 && sorted.length > 0) {
    balance30d = sorted[0].balance - sorted[0].amount;
  }

  return {
    balance30d,
    realGross   : realYield + deposits30d,
    deposits30d,
    realYield,
    expectedYield: balance30d * inv.monthly_rate,
  };
}

function yieldStatus(y: Yield30d): 'good' | 'warn' | 'bad' {
  if (y.expectedYield <= 0) return 'good';
  if (y.realYield >= y.expectedYield) return 'good';
  if (y.realYield >= y.expectedYield * 0.8) return 'warn';
  return 'bad';
}

// ---- Série do gráfico: histórico real + projeção ----

interface ChartPoint {
  label        : string;
  actual      ?: number;
  projected   ?: number;
  projectedLow?: number;
}

function buildChartSeries(inv: Investment): ChartPoint[] {
  const sorted = [...inv.history].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  if (sorted.length === 0) return [];

  const firstDate = new Date(sorted[0].date);
  const firstBal  = sorted[0].balance;
  const today     = new Date();
  const monthsSpan =
    (today.getFullYear() - firstDate.getFullYear()) * 12 +
    (today.getMonth()    - firstDate.getMonth());
  const totalMonths = Math.max(monthsSpan, 0) + 12;
  const lowRate = Math.max(inv.rate_low, 0);

  const actualByLabel = new Map<string, number>();
  for (const e of sorted) actualByLabel.set(monthLabel(new Date(e.date)), e.balance);
  actualByLabel.set(monthLabel(today), inv.balance);

  return Array.from({ length: totalMonths + 1 }, (_, n) => {
    const date = addMonths(firstDate, n);
    const label = monthLabel(date);
    return {
      label,
      actual      : actualByLabel.get(label),
      projected   : firstBal * Math.pow(1 + inv.monthly_rate, n),
      projectedLow: firstBal * Math.pow(1 + lowRate, n),
    };
  });
}

// ---- 2. Gráfico consolidado (lista) ----

interface ConsolidatedPoint {
  label: string;
  [invName: string]: number | string;
}

function buildConsolidatedSeries(investments: Investment[]): ConsolidatedPoint[] {
  if (investments.length === 0) return [];

  const allDates = new Set<string>();
  for (const inv of investments) {
    for (const e of inv.history) allDates.add(monthLabel(new Date(e.date)));
    allDates.add(monthLabel(new Date()));
  }

  const sorted = [...allDates].sort((a, b) => {
    const [ma, ya] = a.split('/').map(Number);
    const [mb, yb] = b.split('/').map(Number);
    return (ya * 12 + ma) - (yb * 12 + mb);
  });

  return sorted.map(label => {
    const point: ConsolidatedPoint = { label };
    for (const inv of investments) {
      const entries = [...inv.history]
        .filter(e => monthLabel(new Date(e.date)) <= label)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      if (entries.length > 0) point[inv.name] = entries[0].balance;
    }
    return point;
  });
}

// ---- 3. Simulador ----

interface SimPoint { label: string; balance: number; }

function buildSimSeries(
  currentBalance: number,
  monthlyRate   : number,
  monthlyDeposit: number,
  months        : number
): SimPoint[] {
  const points: SimPoint[] = [];
  let bal = currentBalance;
  const start = new Date();
  for (let n = 0; n <= months; n++) {
    points.push({ label: monthLabel(addMonths(start, n)), balance: Math.round(bal * 100) / 100 });
    bal = (bal + monthlyDeposit) * (1 + monthlyRate);
  }
  return points;
}

// ---- Tooltip genérico ----

function ChartTooltip({ active, payload, label }: {
  active?: boolean; payload?: Array<{ value: number; name?: string; dataKey?: string; color?: string }>; label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{label}</p>
      {payload.filter(p => p.value != null).map((row, i) => (
        <div key={i} className={styles.tooltipRow}>
          <span style={{ color: row.color ?? 'inherit' }}>{row.name ?? row.dataKey}</span>
          <span className="mono">{formatCurrency(row.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ---- Tag de tipo ----

function TypeTag({ type }: { type: InvestmentType | '' }) {
  if (!type) return null;
  const label = INVESTMENT_TYPE_LABELS[type as InvestmentType] ?? type;
  const color = INVESTMENT_TYPE_COLORS[type as InvestmentType] ?? '#8888AA';
  return (
    <span
      className={styles.typeTag}
      style={{ background: `${color}22`, color, borderColor: `${color}44` }}
    >
      {label}
    </span>
  );
}

// ---- Modal de criação/edição ----

const EMPTY_FORM = { name: '', type: 'outro' as InvestmentType, ratePct: '', goal: '' };

function InvestmentModal({
  initial, onSave, onClose,
}: {
  initial?: Investment | null;
  onSave : (input: CreateInvestmentInput) => Promise<void>;
  onClose : () => void;
}) {
  const [form, setForm] = useState(initial
    ? {
        name   : initial.name,
        type   : (initial.investment_type || 'outro') as InvestmentType,
        ratePct: String(initial.monthly_rate * 100).replace('.', ','),
        goal   : initial.goal_custom ? String(initial.goal_amount) : '',
      }
    : { ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  }

  async function handleSubmit() {
    const ratePct = Number(form.ratePct.replace(',', '.'));
    const goal    = Number(form.goal.replace(/\./g, '').replace(',', '.'));
    if (!form.name.trim()) { setError('Informe o nome do investimento.'); return; }
    if (!Number.isFinite(ratePct) || ratePct <= 0) { setError('Informe uma taxa mensal válida.'); return; }
    if (form.goal.trim() !== '' && (!Number.isFinite(goal) || goal <= 0)) { setError('Meta inválida.'); return; }
    setSaving(true); setError(null);
    try {
      await onSave({
        name           : form.name.trim(),
        investment_type: form.type,
        monthly_rate   : ratePct / 100,
        goal_amount    : form.goal.trim() === '' ? undefined : goal,
      });
      onClose();
    } catch {
      setError('Erro ao salvar investimento.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{initial ? 'Editar investimento' : 'Novo investimento'}</h2>
          <button className={styles.modalClose} onClick={onClose}><X size={18} /></button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.field}>
            <label className={styles.label}>Nome *</label>
            <input className={styles.input} name="name" value={form.name} onChange={handleChange} placeholder="Ex: Tesouro Selic" />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Tipo</label>
            <select className={styles.select} name="type" value={form.type} onChange={handleChange}>
              {INVESTMENT_TYPES.map(t => (
                <option key={t} value={t}>{INVESTMENT_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label className={styles.label}>Taxa mensal (%) *</label>
              <input className={`${styles.input} mono`} name="ratePct" inputMode="decimal" value={form.ratePct} onChange={handleChange} placeholder="Ex: 1,2" />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Meta de valor total</label>
              <input className={`${styles.input} mono`} name="goal" inputMode="decimal" value={form.goal} onChange={handleChange} placeholder="Opcional — automática" />
            </div>
          </div>
          {error && <p className={styles.errorText}>{error}</p>}
        </div>
        <div className={styles.modalFooter}>
          <button className={styles.cancelBtn} onClick={onClose}><X size={14} /> Cancelar</button>
          <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
            <Check size={14} /> {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- 3. Modal Simulador ----

function SimulatorModal({ inv, onClose }: { inv: Investment; onClose: () => void }) {
  const [monthlyDeposit, setMonthlyDeposit] = useState(500);
  const [months, setMonths] = useState(24);

  const series = useMemo(
    () => buildSimSeries(inv.balance, inv.monthly_rate, monthlyDeposit, months),
    [inv.balance, inv.monthly_rate, monthlyDeposit, months]
  );
  const finalBalance = series[series.length - 1]?.balance ?? 0;
  const totalDeposited = inv.balance + monthlyDeposit * months;
  const totalInterest  = finalBalance - totalDeposited;

  return (
    <div className={styles.modalOverlay}>
      <div className={`${styles.modal} ${styles.simModal}`}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}><Calculator size={16} /> Simulador — {inv.name}</h2>
          <button className={styles.modalClose} onClick={onClose}><X size={18} /></button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.simControls}>
            <div className={styles.field}>
              <label className={styles.label}>Aporte mensal</label>
              <div className={styles.sliderRow}>
                <input
                  type="range" min={0} max={10000} step={100}
                  value={monthlyDeposit}
                  onChange={e => setMonthlyDeposit(Number(e.target.value))}
                  className={styles.slider}
                />
                <span className={`${styles.sliderValue} mono`}>{formatCurrency(monthlyDeposit)}</span>
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Horizonte</label>
              <div className={styles.sliderRow}>
                <input
                  type="range" min={1} max={120} step={1}
                  value={months}
                  onChange={e => setMonths(Number(e.target.value))}
                  className={styles.slider}
                />
                <span className={`${styles.sliderValue} mono`}>{months} meses</span>
              </div>
            </div>
          </div>

          <div className={styles.simKpis}>
            <div className={styles.simKpi}>
              <span className={styles.simKpiLabel}>Saldo projetado</span>
              <span className={`${styles.simKpiValue} mono`} style={{ color: 'var(--color-income)' }}>
                {formatCurrency(finalBalance)}
              </span>
            </div>
            <div className={styles.simKpi}>
              <span className={styles.simKpiLabel}>Total aportado</span>
              <span className={`${styles.simKpiValue} mono`}>{formatCurrency(totalDeposited)}</span>
            </div>
            <div className={styles.simKpi}>
              <span className={styles.simKpiLabel}>Juros acumulados</span>
              <span className={`${styles.simKpiValue} mono`} style={{ color: 'var(--color-income)' }}>
                {formatCurrency(totalInterest)}
              </span>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={series} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis tickFormatter={v => v >= 1000 ? `R$${(v/1000).toFixed(0)}k` : `R$${v}`} tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="balance" name="Saldo simulado" stroke="var(--color-income)" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ---- Card da lista ----

const CHART_COLORS = ['#A855F7','#10B981','#4D9EFF','#F59E0B','#EC4899','#FF5C4D'];

function InvestmentCard({
  item, colorIndex, onOpen, onEdit, onDelete, onSimulate,
}: {
  item       : Investment;
  colorIndex : number;
  onOpen     : () => void;
  onEdit     : () => void;
  onDelete   : () => void;
  onSimulate : () => void;
}) {
  const progress = item.goal_amount > 0
    ? Math.min(100, Math.round((item.balance / item.goal_amount) * 100))
    : 0;

  const y       = useMemo(() => yieldLast30d(item), [item]);
  const status  = yieldStatus(y);
  const ret     = useMemo(() => calcAccumulatedReturn(item), [item]);
  const color   = CHART_COLORS[colorIndex % CHART_COLORS.length];

  return (
    <div className={styles.card} style={{ '--card-accent': color } as React.CSSProperties}>
      <div className={styles.cardHeader}>
        <div className={styles.cardTitleGroup}>
          <h3 className={styles.cardName}>{item.name}</h3>
          <div className={styles.cardBadges}>
            <TypeTag type={item.investment_type} />
            {/* 4. Alerta rendimento abaixo */}
            {item.history.length > 0 && status === 'bad' && (
              <span className={styles.alertBadge} title="Rendimento abaixo do esperado nos últimos 30 dias">
                <AlertCircle size={11} /> Abaixo
              </span>
            )}
          </div>
          <span className={styles.rateBadge}>{formatRate(item.monthly_rate)}</span>
        </div>
        <div className={styles.cardActions}>
          <button onClick={onSimulate} title="Simulador" className={styles.actionBtn}><Calculator size={14} /></button>
          <button onClick={onEdit}     title="Editar"    className={styles.actionBtn}><Pencil size={14} /></button>
          <button onClick={onDelete}   title="Excluir"   className={styles.actionBtn}><Trash2 size={14} /></button>
        </div>
      </div>

      <div className={styles.balanceBlock}>
        <p className={styles.balanceLabel}>Saldo atual</p>
        <p className={`${styles.balanceValue} mono`} style={{ color: 'var(--color-income)' }}>
          {formatCurrency(item.balance)}
        </p>
        {/* 1. Rentabilidade acumulada */}
        {ret.totalDeposited > 0 && (
          <p className={styles.returnBadge}>
            <TrendingUp size={11} />
            {ret.returnPct >= 0 ? '+' : ''}{ret.returnPct}% acumulado
          </p>
        )}
      </div>

      <div className={styles.cardProgress}>
        <div className={styles.progressHeader}>
          <span className={styles.goalText}>
            <Target size={12} /> Meta: {formatCurrency(item.goal_amount)}
          </span>
          <span className={`${styles.progressPct} mono`}>{progress}%</span>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${progress}%`, background: color }} />
        </div>
      </div>

      <button className={styles.detailBtn} onClick={onOpen}>Ver detalhes</button>
    </div>
  );
}

// ---- Formulário inline de aporte ----

function DepositForm({ onSubmit, onCancel }: {
  onSubmit: (input: { amount: number; date: string; note: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date,   setDate]   = useState(todayInput());
  const [note,   setNote]   = useState('');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  async function handleSubmit() {
    const value = Number(amount.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) { setError('Informe um valor válido.'); return; }
    setSaving(true); setError(null);
    try { await onSubmit({ amount: value, date, note }); }
    catch { setError('Erro ao registrar aporte.'); }
    finally { setSaving(false); }
  }

  return (
    <div className={styles.inlineForm}>
      <div className={styles.fieldRow}>
        <div className={styles.field}>
          <label className={styles.label}>Valor (R$) *</label>
          <input className={`${styles.input} mono`} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Data</label>
          <input className={styles.input} type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>Nota (opcional)</label>
        <input className={styles.input} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex: 13º salário" />
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
      <div className={styles.formActions}>
        <button className={styles.cancelBtn} onClick={onCancel}><X size={14} /> Cancelar</button>
        <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
          <Check size={14} /> {saving ? 'Registrando...' : 'Registrar aporte'}
        </button>
      </div>
    </div>
  );
}

// ---- Formulário inline de rendimento ----

function InterestForm({ onSubmit, onCancel }: {
  onSubmit: (input: { amount: number; date: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date,   setDate]   = useState(todayInput());
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  async function handleSubmit() {
    const value = Number(amount.replace(',', '.'));
    if (!Number.isFinite(value) || value === 0) { setError('Informe o rendimento (positivo ou negativo).'); return; }
    setSaving(true); setError(null);
    try { await onSubmit({ amount: value, date }); }
    catch { setError('Erro ao registrar rendimento.'); }
    finally { setSaving(false); }
  }

  return (
    <div className={styles.inlineForm}>
      <div className={styles.fieldRow}>
        <div className={styles.field}>
          <label className={styles.label}>Rendimento do período (R$) *</label>
          <input className={`${styles.input} mono`} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Ex: 85,40 (ou -20 para perda)" />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Data</label>
          <input className={styles.input} type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
      <div className={styles.formActions}>
        <button className={styles.cancelBtn} onClick={onCancel}><X size={14} /> Cancelar</button>
        <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
          <Check size={14} /> {saving ? 'Registrando...' : 'Registrar rendimento'}
        </button>
      </div>
    </div>
  );
}

// ---- Modo detalhe ----

function InvestmentDetail({ item, onBack, onEdit, onDelete, onDeposit, onInterest, onSimulate, onDeleteHistoryEntry, onUpdateHistoryEntry }: {
  item                  : Investment;
  onBack                : () => void;
  onEdit                : () => void;
  onDelete              : () => void;
  onDeposit             : (input: { amount: number; date: string; note: string }) => Promise<void>;
  onInterest            : (input: { amount: number; date: string }) => Promise<void>;
  onSimulate            : () => void;
  onDeleteHistoryEntry  : (input: DeleteHistoryInput) => Promise<void>;
  onUpdateHistoryEntry  : (input: UpdateHistoryInput) => Promise<void>;
}) {
  const [showDeposit,  setShowDeposit]  = useState(false);
  const [showInterest, setShowInterest] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'deposit' | 'interest'>('all');
  const [historyPage, setHistoryPage] = useState(0);

  const HISTORY_PAGE_SIZE = 10;
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null); // key = date+type
  const [editingEntry,  setEditingEntry]  = useState<string | null>(null); // key = date+type
  const [editAmount,    setEditAmount]    = useState('');

  const y      = useMemo(() => yieldLast30d(item), [item]);
  const series = useMemo(() => buildChartSeries(item), [item]);
  const ret    = useMemo(() => calcAccumulatedReturn(item), [item]);
  const status = yieldStatus(y);
  const statusClass = status === 'good' ? styles.good : status === 'warn' ? styles.warn : styles.bad;
  const historyDesc = useMemo(
    () => [...item.history]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter(e => historyFilter === 'all' || e.type === historyFilter),
    [item.history, historyFilter]
  );

  const historyTotalPages  = Math.ceil(historyDesc.length / HISTORY_PAGE_SIZE);
  const historyCurrentPage = Math.min(historyPage, Math.max(0, historyTotalPages - 1));
  const historyPaged       = historyDesc.slice(
    historyCurrentPage * HISTORY_PAGE_SIZE,
    (historyCurrentPage + 1) * HISTORY_PAGE_SIZE
  );

  function fmtDate(s: string) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <button className={styles.backBtn} onClick={onBack}><ArrowLeft size={14} /> Voltar</button>
          <h1 className={styles.title}>
            <TrendingUp size={22} style={{ color: '#10B981', flexShrink: 0 }} />
            {item.name}
          </h1>
          <div className={styles.detailMeta}>
            <TypeTag type={item.investment_type} />
            <span className={styles.rateBadge}>{formatRate(item.monthly_rate)}</span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={onSimulate}><Calculator size={14} /> Simulador</button>
          <button className={styles.ghostBtn} onClick={onEdit}><Pencil size={14} /> Editar</button>
          <button className={styles.ghostBtnDanger} onClick={onDelete}><Trash2 size={14} /> Excluir</button>
        </div>
      </header>

      {/* KPIs em linha */}
      <div className={styles.kpiRow}>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Saldo atual</p>
          <p className={`${styles.kpiValue} mono`} style={{ color: 'var(--color-income)' }}>
            {formatCurrency(item.balance)}
          </p>
          {/* 1. Rentabilidade acumulada */}
          {ret.totalDeposited > 0 && (
            <p className={styles.kpiSub} style={{ color: ret.returnPct >= 0 ? 'var(--color-income)' : 'var(--color-expense)' }}>
              <TrendingUp size={11} /> {ret.returnPct >= 0 ? '+' : ''}{ret.returnPct}% acumulado
            </p>
          )}
        </div>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Total aportado</p>
          <p className={`${styles.kpiValue} mono`}>{formatCurrency(ret.totalDeposited)}</p>
          <p className={styles.kpiSub}>Juros: {formatCurrency(ret.totalInterest)}</p>
        </div>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Meta atual</p>
          <p className={`${styles.kpiValue} mono`}>{formatCurrency(item.goal_amount)}</p>
          <p className={styles.kpiSub}>
            {Math.min(100, Math.round((item.balance / item.goal_amount) * 100))}% concluído
          </p>
        </div>
        <div className={`${styles.kpiBox} ${styles.kpiYield} ${statusClass}`}>
          <p className={styles.kpiLabel}>Rendimento (30 dias)</p>
          <p className={`${styles.kpiValue} mono`}>{formatCurrency(y.realYield)}</p>
          <p className={styles.kpiSub}>
            <Sparkles size={11} /> esperado: {formatCurrency(y.expectedYield)}
          </p>
        </div>
      </div>

      {/* Gráfico de evolução */}
      <section className={styles.chartCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Evolução do saldo</h2>
          <div className={styles.chartLegend}>
            <span className={styles.legendItem}><i className={`${styles.dot} ${styles.dotActual}`} /> real</span>
            <span className={styles.legendItem}><i className={`${styles.dot} ${styles.dotProjected}`} /> projetado</span>
            <span className={styles.legendItem}><i className={`${styles.dot} ${styles.dotLow}`} /> taxa baixa</span>
          </div>
        </div>
        {series.length === 0
          ? <p className={styles.emptyMsg}>Registre o primeiro aporte para acompanhar a evolução.</p>
          : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
                <YAxis tickFormatter={v => v >= 1000 ? `R$${(v/1000).toFixed(0)}k` : `R$${v}`} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine y={item.goal_amount} stroke="var(--color-accent-light)" strokeDasharray="5 5"
                  label={{ value: 'meta', fill: 'var(--color-accent-light)', fontSize: 10, position: 'insideTopRight' }} />
                <Line type="monotone" dataKey="actual"       name="Saldo real"           stroke="var(--color-income)"    strokeWidth={2.5} dot={{ fill: 'var(--color-income)', r: 4, strokeWidth: 0 }} activeDot={{ r: 6 }} connectNulls />
                <Line type="monotone" dataKey="projected"    name="Projetado (nominal)"  stroke="var(--color-accent)"    strokeWidth={1.6} strokeDasharray="6 4" dot={false} />
                <Line type="monotone" dataKey="projectedLow" name="Projetado (taxa baixa)" stroke="var(--color-text-muted)" strokeWidth={1.4} strokeDasharray="3 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
      </section>

      {/* Painel de rendimento recente */}
      <section className={`${styles.yieldPanel} ${statusClass}`}>
        <div className={styles.yieldRow}>
          <div className={styles.yieldBox}>
            <p className={styles.kpiLabel}>Rendimento real (30 dias)</p>
            <p className={`${styles.kpiValue} mono`}>{formatCurrency(y.realYield)}</p>
            <p className={styles.kpiSub}>
              variação bruta {formatCurrency(y.realGross)}
              {y.deposits30d > 0 ? ` · aportes ${formatCurrency(y.deposits30d)}` : ''}
            </p>
          </div>
          <div className={styles.yieldBox}>
            <p className={styles.kpiLabel}>Rendimento esperado</p>
            <p className={`${styles.kpiValue} mono`}>{formatCurrency(y.expectedYield)}</p>
            <p className={styles.kpiSub}>saldo inicial {formatCurrency(y.balance30d)} × taxa</p>
          </div>
          <div className={styles.yieldStatusBox}>
            <p className={styles.kpiLabel}>Situação</p>
            <p className={styles.yieldStatusText}>
              {status === 'good' ? '✓ Acima do esperado' : status === 'warn' ? '~ Próximo do esperado' : '↓ Abaixo do esperado'}
            </p>
          </div>
        </div>
      </section>

      {/* Histórico */}
      <section className={styles.historyCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Aportes e histórico</h2>
          <div className={styles.headerActions}>
            <div className={styles.historyFilterRow}>
              <button
                className={`${styles.historyFilterBtn} ${historyFilter === 'all'      ? styles.historyFilterActive : ''}`}
                onClick={() => { setHistoryFilter('all');      setHistoryPage(0); }}
              >Todos</button>
              <button
                className={`${styles.historyFilterBtn} ${historyFilter === 'deposit'  ? styles.historyFilterActive : ''}`}
                onClick={() => { setHistoryFilter('deposit');  setHistoryPage(0); }}
              >Aportes</button>
              <button
                className={`${styles.historyFilterBtn} ${historyFilter === 'interest' ? styles.historyFilterActive : ''}`}
                onClick={() => { setHistoryFilter('interest'); setHistoryPage(0); }}
              >Rendimentos</button>
            </div>
            <button className={styles.ghostBtn} onClick={() => { setShowInterest(false); setShowDeposit(v => !v); }}>
              <Plus size={14} /> Registrar aporte
            </button>
            <button className={styles.ghostBtn} onClick={() => { setShowDeposit(false); setShowInterest(v => !v); }}>
              <Plus size={14} /> Registrar rendimento
            </button>
          </div>
        </div>

        {showDeposit  && <DepositForm  onSubmit={async i => { await onDeposit(i);  setShowDeposit(false);  }} onCancel={() => setShowDeposit(false)} />}
        {showInterest && <InterestForm onSubmit={async i => { await onInterest(i); setShowInterest(false); }} onCancel={() => setShowInterest(false)} />}

        {historyDesc.length === 0
          ? <p className={styles.emptyMsg}>Nenhum aporte registrado ainda.</p>
          : (
            <>
            <div className={styles.historyList}>
              {historyPaged.map((entry, i) => {
                const entryKey = `${entry.date}-${entry.type}`;
                const isEditing = editingEntry === entryKey;
                const isConfirming = confirmDelete === entryKey;
                const entryDateStr = entry.date.substring(0, 10);
                return (
                  <div key={i} className={styles.historyRow}>
                    <div className={styles.historyLeft}>
                      <span className={`${styles.typeBadge} ${entry.type === 'deposit' ? styles.typeDeposit : styles.typeInterest}`}>
                        {entry.type === 'deposit' ? 'Aporte' : 'Rendimento'}
                      </span>
                      {entry.note === 'rendimento automático' && (
                        <span className={styles.autoBadge}>Auto</span>
                      )}
                      <span className={styles.historyDate}>{fmtDate(entry.date)}</span>
                      {entry.note && entry.note !== 'rendimento automático' && (
                        <span className={styles.historyNote}>{entry.note}</span>
                      )}
                    </div>
                    <div className={styles.historyRight}>
                      {isEditing ? (
                        <>
                          <input
                            className={`${styles.input} mono`}
                            style={{ width: 100, padding: '2px 6px', fontSize: 13 }}
                            inputMode="decimal"
                            value={editAmount}
                            onChange={e => setEditAmount(e.target.value)}
                            autoFocus
                          />
                          <button
                            className={styles.actionBtn}
                            title="Confirmar"
                            onClick={async () => {
                              const v = Number(editAmount.replace(',', '.'));
                              if (!Number.isFinite(v) || v === 0) return;
                              await onUpdateHistoryEntry({ date: entryDateStr, amount: v });
                              setEditingEntry(null);
                              setEditAmount('');
                            }}
                          ><Check size={13} /></button>
                          <button
                            className={styles.actionBtn}
                            title="Cancelar"
                            onClick={() => { setEditingEntry(null); setEditAmount(''); }}
                          ><X size={13} /></button>
                        </>
                      ) : (
                        <>
                          <span className={`${styles.historyAmount} mono`} style={{ color: entry.amount >= 0 ? 'var(--color-income)' : 'var(--color-expense)' }}>
                            {entry.amount >= 0 ? '+' : ''}{formatCurrency(entry.amount)}
                          </span>
                          <span className={`${styles.historyBalance} mono`}>saldo {formatCurrency(entry.balance)}</span>
                          {entry.type === 'interest' && (
                            <button
                              className={styles.actionBtn}
                              title="Editar rendimento"
                              onClick={() => {
                                setEditingEntry(entryKey);
                                setEditAmount(String(entry.amount));
                                setConfirmDelete(null);
                              }}
                            ><Pencil size={12} /></button>
                          )}
                          {isConfirming ? (
                            <>
                              <button
                                className={styles.actionBtn}
                                style={{ color: 'var(--color-expense)' }}
                                title="Confirmar exclusão"
                                onClick={async () => {
                                  await onDeleteHistoryEntry({ date: entryDateStr, type: entry.type });
                                  setConfirmDelete(null);
                                }}
                              ><Check size={12} /></button>
                              <button
                                className={styles.actionBtn}
                                title="Cancelar exclusão"
                                onClick={() => setConfirmDelete(null)}
                              ><X size={12} /></button>
                            </>
                          ) : (
                            <button
                              className={styles.actionBtn}
                              title="Excluir entrada"
                              onClick={() => { setConfirmDelete(entryKey); setEditingEntry(null); }}
                            ><Trash2 size={12} /></button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {historyTotalPages > 1 && (
              <div className={styles.pagination}>
                <button
                  className={styles.pageBtn}
                  onClick={() => setHistoryPage(p => Math.max(0, p - 1))}
                  disabled={historyCurrentPage === 0}
                >← Anterior</button>
                <span className={styles.pageInfo}>
                  {historyCurrentPage + 1} / {historyTotalPages}
                  <span className={styles.pageCount}> · {historyDesc.length} lançamento{historyDesc.length !== 1 ? 's' : ''}</span>
                </span>
                <button
                  className={styles.pageBtn}
                  onClick={() => setHistoryPage(p => Math.min(historyTotalPages - 1, p + 1))}
                  disabled={historyCurrentPage >= historyTotalPages - 1}
                >Próxima →</button>
              </div>
            )}
            </>
          )}
      </section>
    </div>
  );
}

// ---- Página principal ----

export function InvestimentosPage() {
  const [items,      setItems]      = useState<Investment[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal,      setModal]      = useState<'create' | 'edit' | 'simulator' | null>(null);
  const [editing,    setEditing]    = useState<Investment | null>(null);
  const [simTarget,  setSimTarget]  = useState<Investment | null>(null);
  const [typeFilter, setTypeFilter] = useState<InvestmentType | 'todos'>('todos');
  const [page,       setPage]       = useState(0);

  const PAGE_SIZE = 6;

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const list = await investmentService.getAll();
      setItems(list);
      setSelectedId(prev => (prev && list.some(i => i.id === prev) ? prev : null));
      // Accrual automático em background — atualiza cada investimento elegível.
      const eligible = list.filter(i => i.balance > 0 && i.monthly_rate > 0 && i.history.length > 0);
      if (eligible.length > 0) {
        Promise.allSettled(eligible.map(inv => investmentService.accrue(inv.id))).then(results => {
          results.forEach((r, idx) => {
            if (r.status === 'fulfilled' && r.value.accrued > 0) {
              const id = eligible[idx].id;
              setItems(prev => prev.map(i => i.id === id ? r.value.data : i));
            }
          });
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(input: CreateInvestmentInput) {
    if (editing) await investmentService.update(editing.id, input);
    else await investmentService.create(input);
    await load();
  }

  async function handleDeposit(id: string, input: { amount: number; date: string; note: string }) {
    const updated = await investmentService.deposit(id, input);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
  }

  async function handleInterest(id: string, input: { amount: number; date: string }) {
    const updated = await investmentService.interest(id, input);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
  }

  async function handleDeleteHistoryEntry(id: string, input: DeleteHistoryInput) {
    const updated = await investmentService.deleteHistoryEntry(id, input);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
    // Re-run accrue so subsequent months stay consistent.
    investmentService.accrue(id).then(r => {
      if (r.accrued > 0) setItems(prev => prev.map(i => i.id === id ? r.data : i));
    }).catch(() => {});
  }

  async function handleUpdateHistoryEntry(id: string, input: UpdateHistoryInput) {
    const updated = await investmentService.updateHistoryEntry(id, input);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
    // Re-run accrue so subsequent months stay consistent.
    investmentService.accrue(id).then(r => {
      if (r.accrued > 0) setItems(prev => prev.map(i => i.id === id ? r.data : i));
    }).catch(() => {});
  }

  async function handleDelete(inv: Investment) {
    if (!window.confirm(`Excluir "${inv.name}"? Todo o histórico será perdido.`)) return;
    await investmentService.delete(inv.id);
    if (selectedId === inv.id) setSelectedId(null);
    setItems(prev => prev.filter(i => i.id !== inv.id));
  }

  const selected     = items.find(i => i.id === selectedId) ?? null;
  const totalBalance = items.reduce((s, i) => s + i.balance, 0);

  const filteredItems = typeFilter === 'todos'
    ? items
    : items.filter(i => i.investment_type === typeFilter);

  const totalPages  = Math.ceil(filteredItems.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const pagedItems  = filteredItems.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  // Tipos presentes para mostrar apenas filtros úteis
  const presentTypes = useMemo(
    () => INVESTMENT_TYPES.filter(t => items.some(i => i.investment_type === t)),
    [items]
  );

  // 2. Série consolidada
  const consolidatedSeries = useMemo(() => buildConsolidatedSeries(filteredItems), [filteredItems]);

  if (loading) {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <h1 className={styles.title}><TrendingUp size={22} style={{ color: '#10B981' }} /> Investimentos</h1>
            <p className={styles.subtitle}>Carregando...</p>
          </div>
        </header>
        <div className={styles.skeletonGrid}>
          {[0,1,2].map(i => <div key={i} className="skeleton" style={{ height: 260, borderRadius: 28, animationDelay: `${i * 0.1}s` }} />)}
        </div>
      </div>
    );
  }

  if (selected) {
    return (
      <>
        <InvestmentDetail
          item={selected}
          onBack={() => setSelectedId(null)}
          onEdit={() => { setEditing(selected); setModal('edit'); }}
          onDelete={() => handleDelete(selected)}
          onDeposit={input => handleDeposit(selected.id, input)}
          onInterest={input => handleInterest(selected.id, input)}
          onSimulate={() => { setSimTarget(selected); setModal('simulator'); }}
          onDeleteHistoryEntry={input => handleDeleteHistoryEntry(selected.id, input)}
          onUpdateHistoryEntry={input => handleUpdateHistoryEntry(selected.id, input)}
        />
        {modal === 'edit' && editing && (
          <InvestmentModal initial={editing} onSave={handleSave} onClose={() => { setModal(null); setEditing(null); }} />
        )}
        {modal === 'simulator' && simTarget && (
          <SimulatorModal inv={simTarget} onClose={() => { setModal(null); setSimTarget(null); }} />
        )}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}><TrendingUp size={22} style={{ color: '#10B981' }} /> Investimentos</h1>
          <p className={styles.subtitle}>
            Patrimônio total: <span className="mono">{formatCurrency(totalBalance)}</span>
            {items.length > 0 && ` · ${items.length} investimento${items.length > 1 ? 's' : ''}`}
          </p>
        </div>
        <button className={styles.newBtn} onClick={() => { setEditing(null); setModal('create'); }}>
          <Plus size={16} /> Novo investimento
        </button>
      </header>

      {/* 5. Filtro por tipo */}
      {presentTypes.length > 1 && (
        <div className={styles.typeFilterRow}>
          <button
            className={`${styles.typeFilterBtn} ${typeFilter === 'todos' ? styles.typeFilterActive : ''}`}
            onClick={() => setTypeFilter('todos')}
          >
            Todos
          </button>
          {presentTypes.map(t => (
            <button
              key={t}
              className={`${styles.typeFilterBtn} ${typeFilter === t ? styles.typeFilterActive : ''}`}
              style={typeFilter === t ? { '--filter-color': INVESTMENT_TYPE_COLORS[t] } as React.CSSProperties : undefined}
              onClick={() => { setTypeFilter(t); setPage(0); }}
            >
              <span className={styles.typeFilterDot} style={{ background: INVESTMENT_TYPE_COLORS[t] }} />
              {INVESTMENT_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className={styles.emptyState}>
          <AlertCircle size={40} style={{ opacity: 0.3 }} />
          <p className={styles.emptyText}>Nenhum investimento cadastrado ainda.</p>
          <button className={styles.emptyBtn} onClick={() => { setEditing(null); setModal('create'); }}>
            <Plus size={14} /> Criar primeiro investimento
          </button>
        </div>
      ) : (
        <>
          {/* 2. Gráfico consolidado */}
          {consolidatedSeries.length > 0 && filteredItems.some(i => i.history.length > 0) && (
            <section className={styles.consolidatedChart}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <BarChart2 size={14} /> Evolução consolidada
                </h2>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={consolidatedSeries} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={22} />
                  <YAxis tickFormatter={v => v >= 1000 ? `R$${(v/1000).toFixed(0)}k` : `R$${v}`} tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
                  <Tooltip content={<ChartTooltip />} />
                  {filteredItems.map((inv, idx) => (
                    <Line
                      key={inv.id}
                      type="monotone"
                      dataKey={inv.name}
                      stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </section>
          )}

          {/* Grid de cards */}
          <div className={styles.cardsGrid}>
            {pagedItems.map((item) => (
              <InvestmentCard
                key={item.id}
                item={item}
                colorIndex={items.indexOf(item)}
                onOpen={() => setSelectedId(item.id)}
                onEdit={() => { setEditing(item); setModal('edit'); }}
                onDelete={() => handleDelete(item)}
                onSimulate={() => { setSimTarget(item); setModal('simulator'); }}
              />
            ))}
          </div>

          {/* Paginação */}
          {totalPages > 1 && (
            <div className={styles.pagination}>
              <button
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={currentPage === 0}
              >
                ← Anterior
              </button>
              <span className={styles.pageInfo}>
                {currentPage + 1} / {totalPages}
                <span className={styles.pageCount}> · {filteredItems.length} investimento{filteredItems.length !== 1 ? 's' : ''}</span>
              </span>
              <button
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={currentPage >= totalPages - 1}
              >
                Próxima →
              </button>
            </div>
          )}
        </>
      )}

      {modal === 'create' && (
        <InvestmentModal initial={null} onSave={handleSave} onClose={() => setModal(null)} />
      )}
      {modal === 'edit' && editing && (
        <InvestmentModal initial={editing} onSave={handleSave} onClose={() => { setModal(null); setEditing(null); }} />
      )}
      {modal === 'simulator' && simTarget && (
        <SimulatorModal inv={simTarget} onClose={() => { setModal(null); setSimTarget(null); }} />
      )}
    </div>
  );
}
