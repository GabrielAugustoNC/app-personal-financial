// ============================================================
// InvestimentosPage — patrimônio aportado com juros compostos.
// Dois modos: lista de cards (com metas progressivas) e detalhe
// (KPIs, gráfico de evolução com projeções e histórico de aportes).
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type { Investment, CreateInvestmentInput } from '@/types/investment';
import { investmentService } from '@/services/investmentService';
import { formatCurrency, formatDate } from '@/utils/format';
import {
  Plus, TrendingUp, Pencil, Trash2, X, Check,
  AlertCircle, ArrowLeft, Target, Percent, Sparkles,
} from 'lucide-react';
import styles from './InvestimentosPage.module.scss';

// ---- Helpers de formatação/tempo ----

const DAY_MS = 86_400_000;

function todayInput(): string {
  return new Date().toISOString().substring(0, 10);
}

// Formata a taxa mensal como percentual legível: 0.012 → "1,2% a.m. ± 2%".
function formatRate(rate: number): string {
  const pct = (rate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return `${pct}% a.m. ± 2%`;
}

function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function monthLabel(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = String(date.getFullYear()).slice(2);
  return `${m}/${y}`;
}

// ---- Cálculos de rendimento dos últimos 30 dias ----
interface Yield30d {
  balance30d   : number;
  realGross    : number; // variação total do saldo no período
  deposits30d  : number; // aportes registrados no período
  realYield    : number; // rendimento líquido (variação menos aportes)
  expectedYield: number; // taxa declarada × saldo no início do período
}

function yieldLast30d(inv: Investment): Yield30d {
  const cutoff = Date.now() - 30 * DAY_MS;
  const sorted = [...inv.history].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Último snapshot anterior (ou igual) ao corte; sem histórico usa o saldo atual.
  let balance30d = inv.balance;
  for (const entry of sorted) {
    if (new Date(entry.date).getTime() <= cutoff) {
      balance30d = entry.balance;
    }
  }

  const deposits30d = sorted
    .filter(e => e.type === 'deposit' && new Date(e.date).getTime() > cutoff)
    .reduce((s, e) => s + e.amount, 0);

  const realGross = inv.balance - balance30d;
  return {
    balance30d,
    realGross,
    deposits30d,
    realYield    : realGross - deposits30d,
    expectedYield: balance30d * inv.monthly_rate,
  };
}

// Indicador visual do rendimento: verde ≥ esperado, amarelo dentro de 20%, vermelho abaixo.
function yieldStatus(y: Yield30d): 'good' | 'warn' | 'bad' {
  if (y.expectedYield <= 0) return 'good';
  if (y.realYield >= y.expectedYield) return 'good';
  if (y.realYield >= y.expectedYield * 0.8) return 'warn';
  return 'bad';
}

// ---- Série do gráfico: histórico real + projeções compostas ----
interface ChartPoint {
  label       : string;
  actual?     : number;
  projected?  : number;
  projectedLow?: number;
}

function buildChartSeries(inv: Investment): ChartPoint[] {
  const sorted = [...inv.history].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  if (sorted.length === 0) return [];

  const firstDate  = new Date(sorted[0].date);
  const firstBal   = sorted[0].balance;
  const today      = new Date();
  const monthsSpan =
    (today.getFullYear() - firstDate.getFullYear()) * 12 +
    (today.getMonth() - firstDate.getMonth());

  // Horizonte: do primeiro registro até 12 meses no futuro.
  const totalMonths = Math.max(monthsSpan, 0) + 12;

  const lowRate = Math.max(inv.rate_low, 0);
  const points: ChartPoint[] = [];
  const actualByLabel = new Map<string, number>();

  // Último snapshot de cada mês compõe a série real.
  for (const entry of sorted) {
    actualByLabel.set(monthLabel(new Date(entry.date)), entry.balance);
  }
  actualByLabel.set(monthLabel(today), inv.balance);

  for (let n = 0; n <= totalMonths; n++) {
    const date = addMonths(firstDate, n);
    const label = monthLabel(date);
    points.push({
      label,
      actual     : actualByLabel.get(label),
      projected  : firstBal * Math.pow(1 + inv.monthly_rate, n),
      projectedLow: firstBal * Math.pow(1 + lowRate, n),
    });
  }
  return points;
}

// ---- Tooltip customizado do gráfico ----
function ChartTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey?: string; name?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter(p => p.value != null);
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{label}</p>
      {rows.map((row, i) => (
        <div key={i} className={styles.tooltipRow}>
          <span>{row.name ?? row.dataKey}</span>
          <span className="mono">{formatCurrency(row.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ---- Modal de criação/edição ----
const EMPTY_FORM = { name: '', ratePct: '', goal: '' };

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
        ratePct: initial.monthly_rate != null
          ? String(initial.monthly_rate * 100).replace('.', ',')
          : '',
        goal: initial.goal_custom ? String(initial.goal_amount) : '',
      }
    : { ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  }

  async function handleSubmit() {
    const ratePct = Number(form.ratePct.replace(',', '.'));
    // Meta aceita "10.000" ou "10000" ou "10,50" (pt-BR): remove pontos de milhar, vírgula vira decimal.
    const goal = Number(form.goal.replace(/\./g, '').replace(',', '.'));

    if (!form.name.trim()) { setError('Informe o nome do investimento.'); return; }
    if (!Number.isFinite(ratePct) || ratePct <= 0) { setError('Informe uma taxa mensal válida.'); return; }
    if (form.goal.trim() !== '' && (!Number.isFinite(goal) || goal <= 0)) {
      setError('Meta inválida.'); return;
    }

    setSaving(true); setError(null);
    try {
      await onSave({
        name        : form.name.trim(),
        monthly_rate: ratePct / 100,
        goal_amount : form.goal.trim() === '' ? undefined : goal,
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
          <h2 className={styles.modalTitle}>
            {initial ? 'Editar investimento' : 'Novo investimento'}
          </h2>
          <button className={styles.modalClose} onClick={onClose} title="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.field}>
            <label className={styles.label}>Nome *</label>
            <input
              className={styles.input}
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Ex: Tesouro Selic"
            />
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label className={styles.label}>Taxa mensal (%) *</label>
              <input
                className={`${styles.input} mono`}
                name="ratePct"
                inputMode="decimal"
                value={form.ratePct}
                onChange={handleChange}
                placeholder="Ex: 1,2"
              />
              <p className={styles.fieldHint}>
                Margem automática: {(ratePreview(form.ratePct) - 2).toFixed(1).replace('.', ',')}% a {(ratePreview(form.ratePct) + 2).toFixed(1).replace('.', ',')}% a.m.
              </p>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Meta de valor total</label>
              <input
                className={`${styles.input} mono`}
                name="goal"
                inputMode="decimal"
                value={form.goal}
                onChange={handleChange}
                placeholder="Opcional — automática"
              />
              <p className={styles.fieldHint}>
                Em branco: metas progressivas (1k → 5k → 10k → 50k → 100k → 1M → dobra)
              </p>
            </div>
          </div>

          {error && <p className={styles.errorText}>{error}</p>}
        </div>

        <div className={styles.modalFooter}>
          <button className={styles.cancelBtn} onClick={onClose}>
            <X size={14} /> Cancelar
          </button>
          <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
            <Check size={14} /> {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Converte o texto da taxa para número percentual (0 quando inválido).
function ratePreview(value: string): number {
  const n = Number(value.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

// ---- Card da lista ----
function InvestmentCard({
  item, onOpen, onEdit, onDelete,
}: {
  item   : Investment;
  onOpen : () => void;
  onEdit : () => void;
  onDelete: () => void;
}) {
  const progress = item.goal_amount > 0
    ? Math.min(100, Math.round((item.balance / item.goal_amount) * 100))
    : 0;

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardTitleGroup}>
          <h3 className={styles.cardName}>{item.name}</h3>
          <span className={styles.rateBadge}>{formatRate(item.monthly_rate)}</span>
        </div>
        <div className={styles.cardActions}>
          <button onClick={onEdit} title="Editar" className={styles.actionBtn}>
            <Pencil size={14} />
          </button>
          <button onClick={onDelete} title="Excluir" className={styles.actionBtn}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className={styles.balanceBlock}>
        <p className={styles.balanceLabel}>Saldo atual</p>
        <p className={`${styles.balanceValue} mono`}>{formatCurrency(item.balance)}</p>
      </div>

      <div className={styles.cardProgress}>
        <div className={styles.progressHeader}>
          <span className={styles.goalText}>
            <Target size={12} /> Meta: {formatCurrency(item.goal_amount)}
            {item.goal_custom ? ' (manual)' : ''}
          </span>
          <span className={`${styles.progressPct} mono`}>{progress}%</span>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      </div>

      <button className={styles.detailBtn} onClick={onOpen}>
        Ver detalhes
      </button>
    </div>
  );
}

// ---- Formulário inline de aporte ----
function DepositForm({
  onSubmit, onCancel,
}: {
  onSubmit: (input: { amount: number; date: string; note: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          <input
            className={`${styles.input} mono`}
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0,00"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Data</label>
          <input
            className={styles.input}
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>Nota (opcional)</label>
        <input
          className={styles.input}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Ex: 13º salário"
        />
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
      <div className={styles.formActions}>
        <button className={styles.cancelBtn} onClick={onCancel}>
          <X size={14} /> Cancelar
        </button>
        <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
          <Check size={14} /> {saving ? 'Registrando...' : 'Registrar aporte'}
        </button>
      </div>
    </div>
  );
}

// ---- Formulário inline de rendimento ----
function InterestForm({
  onSubmit, onCancel,
}: {
  onSubmit: (input: { amount: number; date: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayInput());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          <input
            className={`${styles.input} mono`}
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="Ex: 85,40 (ou -20 para perda)"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Data</label>
          <input
            className={styles.input}
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
      <div className={styles.formActions}>
        <button className={styles.cancelBtn} onClick={onCancel}>
          <X size={14} /> Cancelar
        </button>
        <button className={styles.saveBtn} onClick={handleSubmit} disabled={saving}>
          <Check size={14} /> {saving ? 'Registrando...' : 'Registrar rendimento'}
        </button>
      </div>
    </div>
  );
}

// ---- Modo detalhe ----
function InvestmentDetail({
  item, onBack, onEdit, onDelete, onDeposit, onInterest,
}: {
  item        : Investment;
  onBack      : () => void;
  onEdit      : () => void;
  onDelete    : () => void;
  onDeposit   : (input: { amount: number; date: string; note: string }) => Promise<void>;
  onInterest  : (input: { amount: number; date: string }) => Promise<void>;
}) {
  const [showDeposit, setShowDeposit] = useState(false);
  const [showInterest, setShowInterest] = useState(false);

  const y = useMemo(() => yieldLast30d(item), [item]);
  const series = useMemo(() => buildChartSeries(item), [item]);
  const status = yieldStatus(y);
  // Classes de status resolvidas explicitamente — segue o padrão de acesso do projeto.
  const statusClass =
    status === 'good' ? styles.good :
    status === 'warn' ? styles.warn :
                        styles.bad;
  const historyDesc = useMemo(
    () => [...item.history].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    ),
    [item.history]
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <button className={styles.backBtn} onClick={onBack}>
            <ArrowLeft size={14} /> Voltar
          </button>
          <h1 className={styles.title}>
            <TrendingUp size={22} style={{ color: '#10B981', flexShrink: 0 }} />
            {item.name}
          </h1>
          <p className={styles.subtitle}>
            {formatRate(item.monthly_rate)} · juros compostos aplicados mensalmente
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={onEdit}>
            <Pencil size={14} /> Editar
          </button>
          <button className={styles.ghostBtnDanger} onClick={onDelete}>
            <Trash2 size={14} /> Excluir
          </button>
        </div>
      </header>

      {/* KPIs em linha */}
      <div className={styles.kpiRow}>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Saldo atual</p>
          <p className={`${styles.kpiValue} mono`} style={{ color: 'var(--color-income)' }}>
            {formatCurrency(item.balance)}
          </p>
        </div>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Meta atual</p>
          <p className={`${styles.kpiValue} mono`}>
            {formatCurrency(item.goal_amount)}
          </p>
          <p className={styles.kpiSub}>
            <Target size={11} /> {item.goal_custom ? 'definida manualmente' : 'progressiva automática'}
          </p>
        </div>
        <div className={styles.kpiBox}>
          <p className={styles.kpiLabel}>Taxa mensal</p>
          <p className={`${styles.kpiValue} mono`}>
            {(item.monthly_rate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%
          </p>
          <p className={styles.kpiSub}>
            <Percent size={11} /> faixa {(item.rate_low * 100).toFixed(0)}% a {(item.rate_high * 100).toFixed(0)}%
          </p>
        </div>
        <div className={`${styles.kpiBox} ${styles.kpiYield} ${statusClass}`}>
          <p className={styles.kpiLabel}>Rendimento (30 dias)</p>
          <p className={`${styles.kpiValue} mono`}>
            {formatCurrency(y.realYield)}
          </p>
          <p className={styles.kpiSub}>
            <Sparkles size={11} /> esperado: {formatCurrency(y.expectedYield)}
            {y.deposits30d > 0 ? ` · aportes: ${formatCurrency(y.deposits30d)}` : ''}
          </p>
        </div>
      </div>

      {/* Gráfico de evolução com projeções */}
      <section className={styles.chartCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Evolução do saldo</h2>
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <i className={`${styles.dot} ${styles.dotActual}`} /> real
            </span>
            <span className={styles.legendItem}>
              <i className={`${styles.dot} ${styles.dotProjected}`} /> projetado (nominal)
            </span>
            <span className={styles.legendItem}>
              <i className={`${styles.dot} ${styles.dotLow}`} /> projetado (taxa baixa)
            </span>
          </div>
        </div>
        {series.length === 0 ? (
          <p className={styles.emptyMsg}>
            Registre o primeiro aporte para acompanhar a evolução do saldo.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={18}
              />
              <YAxis
                tickFormatter={(v: number) =>
                  v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`
                }
                tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine
                y={item.goal_amount}
                stroke="var(--color-accent-light)"
                strokeDasharray="5 5"
                label={{
                  value: 'meta',
                  fill: 'var(--color-accent-light)',
                  fontSize: 10,
                  position: 'insideTopRight',
                }}
              />
              <Line
                type="monotone"
                dataKey="actual"
                name="Saldo real"
                stroke="var(--color-income)"
                strokeWidth={2.5}
                dot={{ fill: 'var(--color-income)', r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 0 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="projected"
                name="Projetado (nominal)"
                stroke="var(--color-accent)"
                strokeWidth={1.6}
                strokeDasharray="6 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="projectedLow"
                name="Projetado (taxa baixa)"
                stroke="var(--color-text-muted)"
                strokeWidth={1.4}
                strokeDasharray="3 4"
                dot={false}
              />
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
              variação total {formatCurrency(y.realGross)}
              {y.deposits30d > 0 ? ` · aportes ${formatCurrency(y.deposits30d)}` : ''}
            </p>
          </div>
          <div className={styles.yieldBox}>
            <p className={styles.kpiLabel}>Rendimento esperado</p>
            <p className={`${styles.kpiValue} mono`}>{formatCurrency(y.expectedYield)}</p>
            <p className={styles.kpiSub}>
              saldo inicial {formatCurrency(y.balance30d)} × taxa declarada
            </p>
          </div>
          <div className={styles.yieldStatusBox}>
            <p className={styles.kpiLabel}>Situação</p>
            <p className={styles.yieldStatusText}>
              {status === 'good'
                ? 'Acima do esperado'
                : status === 'warn'
                  ? 'Próximo do esperado'
                  : 'Abaixo do esperado'}
            </p>
          </div>
        </div>
      </section>

      {/* Seção de aportes e histórico */}
      <section className={styles.historyCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Aportes e histórico</h2>
          <div className={styles.headerActions}>
            <button className={styles.ghostBtn} onClick={() => { setShowInterest(false); setShowDeposit(v => !v); }}>
              <Plus size={14} /> Registrar aporte
            </button>
            <button className={styles.ghostBtn} onClick={() => { setShowDeposit(false); setShowInterest(v => !v); }}>
              <Plus size={14} /> Registrar rendimento
            </button>
          </div>
        </div>

        {showDeposit && (
          <DepositForm
            onSubmit={async input => { await onDeposit(input); setShowDeposit(false); }}
            onCancel={() => setShowDeposit(false)}
          />
        )}
        {showInterest && (
          <InterestForm
            onSubmit={async input => { await onInterest(input); setShowInterest(false); }}
            onCancel={() => setShowInterest(false)}
          />
        )}

        {historyDesc.length === 0 ? (
          <p className={styles.emptyMsg}>Nenhum aporte registrado ainda.</p>
        ) : (
          <div className={styles.historyList}>
            {historyDesc.map((entry, i) => (
              <div key={i} className={styles.historyRow}>
                <div className={styles.historyLeft}>
                  <span className={`${styles.typeBadge} ${entry.type === 'deposit' ? styles.typeDeposit : styles.typeInterest}`}>
                    {entry.type === 'deposit' ? 'Aporte' : 'Rendimento'}
                  </span>
                  <span className={styles.historyDate}>{formatDate(entry.date)}</span>
                  {entry.note && <span className={styles.historyNote}>{entry.note}</span>}
                </div>
                <div className={styles.historyRight}>
                  <span
                    className={`${styles.historyAmount} mono`}
                    style={{ color: entry.amount >= 0 ? 'var(--color-income)' : 'var(--color-expense)' }}
                  >
                    {entry.amount >= 0 ? '+' : ''}{formatCurrency(entry.amount)}
                  </span>
                  <span className={`${styles.historyBalance} mono`}>
                    saldo {formatCurrency(entry.balance)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---- Página principal ----
export function InvestimentosPage() {
  const [items, setItems] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Investment | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const list = await investmentService.getAll();
      setItems(list);
      // Mantém o detalhe aberto sincronizado após aportes/rendimentos.
      setSelectedId(prev => (prev && list.some(i => i.id === prev) ? prev : null));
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
    setItems(prev => prev.map(i => (i.id === id ? updated : i)));
  }

  async function handleInterest(id: string, input: { amount: number; date: string }) {
    const updated = await investmentService.interest(id, input);
    setItems(prev => prev.map(i => (i.id === id ? updated : i)));
  }

  async function handleDelete(inv: Investment) {
    if (!window.confirm(`Excluir "${inv.name}"? Todo o histórico será perdido.`)) return;
    await investmentService.delete(inv.id);
    if (selectedId === inv.id) setSelectedId(null);
    setItems(prev => prev.filter(i => i.id !== inv.id));
  }

  const selected = items.find(i => i.id === selectedId) ?? null;
  const totalBalance = items.reduce((s, i) => s + i.balance, 0);

  if (loading) {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <h1 className={styles.title}>
              <TrendingUp size={22} style={{ color: '#10B981', flexShrink: 0 }} />
              Investimentos
            </h1>
            <p className={styles.subtitle}>Carregando...</p>
          </div>
        </header>
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 260, borderRadius: 28, animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      </div>
    );
  }

  if (selected) {
    return (
      <InvestmentDetail
        item={selected}
        onBack={() => setSelectedId(null)}
        onEdit={() => { setEditing(selected); setModal('edit'); }}
        onDelete={() => handleDelete(selected)}
        onDeposit={input => handleDeposit(selected.id, input)}
        onInterest={input => handleInterest(selected.id, input)}
      />
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>
            <TrendingUp size={22} style={{ color: '#10B981', flexShrink: 0 }} />
            Investimentos
          </h1>
          <p className={styles.subtitle}>
            Patrimônio total: <span className="mono">{formatCurrency(totalBalance)}</span>
          </p>
        </div>
        <button className={styles.newBtn} onClick={() => { setEditing(null); setModal('create'); }}>
          <Plus size={16} /> Novo investimento
        </button>
      </header>

      {items.length === 0 ? (
        <div className={styles.emptyState}>
          <AlertCircle size={40} style={{ opacity: 0.3 }} />
          <p className={styles.emptyText}>Nenhum investimento cadastrado ainda.</p>
          <button className={styles.emptyBtn} onClick={() => { setEditing(null); setModal('create'); }}>
            <Plus size={14} /> Criar primeiro investimento
          </button>
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {items.map(item => (
            <InvestmentCard
              key={item.id}
              item={item}
              onOpen={() => setSelectedId(item.id)}
              onEdit={() => { setEditing(item); setModal('edit'); }}
              onDelete={() => handleDelete(item)}
            />
          ))}
        </div>
      )}

      {modal && (
        <InvestmentModal
          initial={modal === 'edit' ? editing : null}
          onSave={handleSave}
          onClose={() => { setModal(null); setEditing(null); }}
        />
      )}
    </div>
  );
}
