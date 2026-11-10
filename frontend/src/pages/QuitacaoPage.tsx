// ============================================================
// QuitacaoPage — Simulação de Quitação Antecipada
//
// Fluxo:
//  1. Usuário seleciona um compromisso cadastrado
//  2. Informa o valor de quitação antecipada (cotação do banco)
//     e a data da última parcela
//  3. O sistema calcula a taxa mensal implícita via Newton-Raphson
//  4. Com a taxa + sobra mensal projetada, gera uma linha do tempo
//     mostrando em qual mês o saldo cobre a quitação
// ============================================================

import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Zap, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp,
  DollarSign, Target, Award, Settings2, RefreshCw,
  TrendingDown, Info, PlusCircle, Trash2, Save, Clock, X,
} from 'lucide-react';
import { commitmentService } from '@/services/commitmentService';
import { formatCurrency }    from '@/utils/format';
import type { Commitment }   from '@/types/commitment';
import type {
  SettlementConfig, ProjectionRow, ProjectionPremises,
} from '@/types/settlement';
import {
  settlementSimulationService,
  toBackendConfig, toFrontendConfig,
} from '@/services/settlementSimulationService';
import type { SavedSimulation, SaveSimulationInput } from '@/services/settlementSimulationService';
import styles from './QuitacaoPage.module.scss';

// ─── Matemática financeira ────────────────────────────────────────────────────

/**
 * Calcula a taxa mensal implícita (i) dado:
 *  - pmt : valor da parcela
 *  - n   : número de parcelas restantes
 *  - pv  : valor presente (cotação de quitação)
 *
 * Resolve PV = PMT × (1 − (1+i)^−n) / i  via Newton-Raphson.
 * Retorna 0 se não convergir (ex: pv ≈ n×pmt, taxa ≈ 0).
 */
function calcImplicitRate(pmt: number, n: number, pv: number): number {
  if (pmt <= 0 || n <= 0 || pv <= 0) return 0;
  // Se pv >= n*pmt, não há juros (ou desconto é negativo)
  if (pv >= n * pmt) return 0;

  let rate = 0.02; // chute inicial: 2% a.m.
  for (let iter = 0; iter < 200; iter++) {
    const pow   = Math.pow(1 + rate, n);
    const f     = pmt * (1 - 1 / pow) / rate - pv;
    const df    = pmt * (
      (rate * n / (pow * (1 + rate)) - (1 - 1 / pow)) / (rate * rate)
    );
    if (Math.abs(df) < 1e-12) break;
    const next = rate - f / df;
    if (next <= 0) { rate /= 2; continue; }
    if (Math.abs(next - rate) < 1e-9) { rate = next; break; }
    rate = next;
  }
  return rate;
}

/**
 * Calcula o valor de quitação estimado daqui a `monthsAhead` meses.
 * Aplica desconto à taxa implícita: PV = PMT × (1−(1+r)^−n) / r
 */
function calcSettlementInMonth(
  pmt         : number,
  remainingNow: number,
  rate        : number,
  monthsAhead : number,
): number {
  const remaining = remainingNow - monthsAhead;
  if (remaining <= 0) return 0;
  if (rate <= 0) return remaining * pmt; // sem desconto
  const pv = pmt * (1 - Math.pow(1 + rate, -remaining)) / rate;
  return Math.round(pv * 100) / 100;
}

/**
 * Número de meses entre hoje e a data da última parcela.
 */
function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12
    + (to.getMonth() - from.getMonth());
}

/**
 * Label de mês: "Nov/26"
 */
function fmtMonth(date: Date): string {
  return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
    .replace('.', '')
    .replace(/^\w/, c => c.toUpperCase());
}

// ─── Engine de projeção ───────────────────────────────────────────────────────

const MAX_PROJ_MONTHS = 48;

function buildProjection(
  premises : ProjectionPremises,
  config   : SettlementConfig,
  commitment: Commitment,
): ProjectionRow[] {
  const today  = new Date();
  today.setDate(1); // normalizar para o 1º do mês atual
  today.setHours(0, 0, 0, 0);

  const { monthlyNetIncome, monthlyExpenses, cushion, currentCash, extraIncome } = premises;
  const monthlySurplus = (monthlyNetIncome + extraIncome) - monthlyExpenses;

  const remainingInstallments =
    commitment.total_installments - commitment.paid_installments;

  const rows: ProjectionRow[] = [];
  let cash = currentCash;

  for (let i = 0; i < Math.min(MAX_PROJ_MONTHS, remainingInstallments + 3); i++) {
    const monthDate = new Date(today.getFullYear(), today.getMonth() + i, 1);

    // Parcela mensal do compromisso (ainda é paga normalmente até quitar)
    const installmentThisMonth = commitment.installment_amount;

    // Sobra real = renda − despesas − parcela (a parcela já está nas despesas
    // se o usuário contabilizou, mas mantemos explícito para clareza)
    const surplus = monthlySurplus;

    const cashEnd = cash + surplus;

    // Valor de quitação estimado neste mês (decresce com o tempo)
    const settlementVal = calcSettlementInMonth(
      commitment.installment_amount,
      remainingInstallments,
      config.monthlyRate,
      i,
    );

    // Pode quitar: caixa ao final do mês ≥ quitação + colchão
    const canSettle = settlementVal > 0 && cashEnd >= settlementVal + cushion;

    // Economia = parcelas restantes × pmt − valor de quitação
    const remainingAfter = remainingInstallments - i;
    const normalTotal    = remainingAfter * commitment.installment_amount;
    const savings        = normalTotal - settlementVal;

    rows.push({
      monthIndex   : i,
      monthLabel   : fmtMonth(monthDate),
      monthDate,
      cashStart    : cash,
      surplus,
      installments : installmentThisMonth,
      cashEnd,
      canSettle,
      settlementVal,
      savings      : Math.max(0, savings),
    });

    cash = cashEnd;

    // Parar se já pode quitar (mostramos mais 2 meses de contexto)
    if (canSettle && i >= 1) break;
  }

  return rows;
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

const DEFAULT_PREMISES: ProjectionPremises = {
  monthlyNetIncome : 18500,
  monthlyExpenses  : 16500,
  cushion          : 4500,
  currentCash      : 5000,
  extraIncome      : 0,
};

// ─── Helpers de UI ───────────────────────────────────────────────────────────

const inp: React.CSSProperties = {
  width: '100%', padding: '10px 14px',
  background: 'var(--color-bg-input)',
  border: '1.5px solid var(--color-border-medium)',
  borderRadius: 10, color: 'var(--color-text-primary)',
  fontSize: '0.875rem', outline: 'none',
  fontFamily: 'inherit',
};
const lbl: React.CSSProperties = {
  fontSize: '0.68rem', fontWeight: 700,
  textTransform: 'uppercase', letterSpacing: '0.08em',
  color: 'var(--color-text-muted)', marginBottom: 4, display: 'block',
};

function Field({
  label, children,
}: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={lbl}>{label}</span>
      {children}
    </label>
  );
}

function NumInput({
  value, onChange, prefix, suffix, step = 1, min = 0, placeholder,
}: {
  value: number; onChange: (v: number) => void;
  prefix?: string; suffix?: string;
  step?: number; min?: number; placeholder?: string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center',
      background: 'var(--color-bg-input)', border: '1.5px solid var(--color-border-medium)',
      borderRadius: 10, overflow: 'hidden' }}>
      {prefix && <span style={{ padding: '0 6px 0 12px', color: 'var(--color-text-muted)',
        fontSize: '0.82rem', userSelect: 'none' }}>{prefix}</span>}
      <input
        type="number" value={value || ''} min={min} step={step}
        placeholder={placeholder}
        onChange={e => onChange(Number(e.target.value))}
        style={{ flex: 1, padding: '10px 8px', background: 'transparent',
          border: 'none', color: 'var(--color-text-primary)', fontSize: '0.875rem',
          outline: 'none', fontFamily: 'var(--font-mono, monospace)' }}
      />
      {suffix && <span style={{ padding: '0 12px 0 4px', color: 'var(--color-text-muted)',
        fontSize: '0.82rem', userSelect: 'none' }}>{suffix}</span>}
    </div>
  );
}

// ─── Card de resumo KPI ───────────────────────────────────────────────────────

function KpiCard({ label, value, sub, color, bg, border, icon }: {
  label: string; value: string; sub: string;
  color: string; bg: string; border: string; icon: React.ReactNode;
}) {
  return (
    <div style={{ background: bg, border: `1px solid ${border}`,
      borderRadius: 16, padding: '18px 20px', display: 'flex',
      flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.08em', color: 'var(--color-text-muted)' }}>{label}</span>
        <span style={{ color, opacity: 0.7 }}>{icon}</span>
      </div>
      <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '1.3rem',
        fontWeight: 800, color, lineHeight: 1.2 }}>{value}</span>
      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>{sub}</span>
    </div>
  );
}

// ─── Painel de seleção + configuração de um compromisso ───────────────────────

function CommitmentConfigurator({
  commitments,
  config,
  onUpdate,
  onRemove,
}: {
  commitments: Commitment[];
  config     : SettlementConfig;
  onUpdate   : (updated: SettlementConfig) => void;
  onRemove   : () => void;
}) {
  const commitment = commitments.find(c => c.id === config.commitmentId);
  const [open, setOpen] = useState(true);

  const remaining = commitment
    ? commitment.total_installments - commitment.paid_installments
    : 0;

  // Recalcular taxa quando valor ou data mudar
  function handleSettlementChange(value: number) {
    const updated = { ...config, settlementValue: value };
    if (updated.lastInstallmentDate && commitment) {
      updated.monthlyRate = recalcRate(commitment, updated.settlementValue, updated.lastInstallmentDate);
      updated.rateAutoCalculated = true;
    }
    onUpdate(updated);
  }

  function handleDateChange(date: string) {
    const updated = { ...config, lastInstallmentDate: date };
    if (commitment && updated.settlementValue > 0) {
      updated.monthlyRate = recalcRate(commitment, updated.settlementValue, date);
      updated.rateAutoCalculated = true;
    }
    onUpdate(updated);
  }

  function recalcRate(c: Commitment, sv: number, lastDate: string): number {
    const rem   = c.total_installments - c.paid_installments;
    const today = new Date();
    const last  = new Date(lastDate);
    const n     = monthsBetween(today, last);
    // Usa o mínimo entre parcelas restantes e meses até o fim
    const nEff  = Math.min(rem, Math.max(n, rem));
    return calcImplicitRate(c.installment_amount, nEff, sv);
  }

  function handleRateChange(rate: number) {
    onUpdate({ ...config, monthlyRate: rate / 100, rateAutoCalculated: false });
  }

  const rateDisplay = config.monthlyRate > 0
    ? (config.monthlyRate * 100).toFixed(4)
    : '';

  const normalRemaining = commitment
    ? remaining * commitment.installment_amount
    : 0;
  const savings = config.settlementValue > 0
    ? Math.max(0, normalRemaining - config.settlementValue)
    : 0;

  return (
    <div style={{
      background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
      borderRadius: 16, overflow: 'hidden',
    }}>
      {/* Header clicável */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '14px 18px', cursor: 'pointer',
        borderBottom: open ? '1px solid var(--color-border)' : 'none',
      }}
        onClick={() => setOpen(o => !o)}
      >
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0,
          background: 'var(--color-accent-dim)', border: '1px solid var(--color-border-active)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--color-accent-light)', fontWeight: 800, fontSize: '0.8rem',
        }}>
          <Zap size={16} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem',
            color: 'var(--color-text-primary)' }}>
            {commitment?.name ?? 'Compromisso'}
          </p>
          {commitment && (
            <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--color-text-muted)' }}>
              {remaining} parcelas restantes · {formatCurrency(commitment.installment_amount)}/mês
              {config.monthlyRate > 0 && ` · ${(config.monthlyRate * 100).toFixed(2)}% a.m.`}
            </p>
          )}
        </div>
        {savings > 0 && (
          <span style={{
            fontFamily: 'var(--font-mono, monospace)', fontWeight: 800,
            fontSize: '0.9rem', color: 'var(--color-income)', flexShrink: 0,
          }}>
            economia: {formatCurrency(savings)}
          </span>
        )}
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button
            onClick={e => { e.stopPropagation(); onRemove(); }}
            style={{ padding: 6, background: 'transparent', border: 'none',
              color: 'var(--color-text-muted)', cursor: 'pointer', borderRadius: 8,
              display: 'flex', alignItems: 'center' }}
            title="Remover"
          >
            <Trash2 size={15} />
          </button>
          <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </div>
      </div>

      {/* Corpo */}
      {open && (
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Seletor de compromisso */}
          <Field label="Compromisso">
            <select
              value={config.commitmentId}
              onChange={e => onUpdate({ ...config, commitmentId: e.target.value })}
              style={{ ...inp, appearance: 'none', cursor: 'pointer' }}
            >
              <option value="">— Selecione —</option>
              {commitments
                .filter(c => c.status === 'active')
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.total_installments - c.paid_installments} parcelas restantes)
                  </option>
                ))}
            </select>
          </Field>

          {commitment && (
            <>
              {/* Info do compromisso selecionado */}
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8,
                background: 'var(--color-bg-elevated)', borderRadius: 10, padding: '12px',
              }}>
                {[
                  { label: 'Parcela',          value: formatCurrency(commitment.installment_amount) },
                  { label: 'Pagas',            value: `${commitment.paid_installments} / ${commitment.total_installments}` },
                  { label: 'Restantes',        value: `${remaining} parcelas` },
                  { label: 'Total sem desconto', value: formatCurrency(normalRemaining) },
                ].map(m => (
                  <div key={m.label}>
                    <p style={{ margin: 0, fontSize: '0.62rem', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>
                      {m.label}
                    </p>
                    <p style={{ margin: '3px 0 0', fontSize: '0.875rem', fontWeight: 700,
                      color: 'var(--color-text-primary)', fontFamily: 'var(--font-mono, monospace)' }}>
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Cotação de quitação + data da última parcela */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Field label="Valor de quitação antecipada (cotação do banco) *">
                  <NumInput
                    value={config.settlementValue}
                    onChange={handleSettlementChange}
                    prefix="R$" step={0.01} min={0}
                    placeholder="Ex: 12.152,53"
                  />
                </Field>
                <Field label="Data da última parcela *">
                  <input
                    type="date"
                    value={config.lastInstallmentDate}
                    onChange={e => handleDateChange(e.target.value)}
                    style={inp}
                  />
                </Field>
              </div>

              {/* Taxa calculada */}
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'end',
              }}>
                <Field label={`Taxa mensal implícita${config.rateAutoCalculated ? ' (calculada automaticamente)' : ' (ajuste manual)'}`}>
                  <NumInput
                    value={Number(rateDisplay) || 0}
                    onChange={handleRateChange}
                    suffix="% a.m." step={0.001} min={0}
                    placeholder="Ex: 3.95"
                  />
                </Field>
                {config.settlementValue > 0 && savings > 0 && (
                  <div style={{
                    background: 'var(--color-income-bg)', border: '1px solid var(--color-income-border)',
                    borderRadius: 10, padding: '10px 14px',
                  }}>
                    <p style={{ margin: 0, fontSize: '0.62rem', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-income)' }}>
                      Economia imediata
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: '1.1rem', fontWeight: 800,
                      color: 'var(--color-income)', fontFamily: 'var(--font-mono, monospace)' }}>
                      {formatCurrency(savings)}
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      vs pagar todas as {remaining} parcelas
                    </p>
                  </div>
                )}
              </div>

              {/* Aviso taxa */}
              {config.rateAutoCalculated && config.monthlyRate > 0 && (
                <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start',
                  background: 'var(--color-accent-dim)', border: '1px solid var(--color-border-active)',
                  borderRadius: 8, padding: '8px 12px' }}>
                  <Info size={13} style={{ color: 'var(--color-accent-light)', marginTop: 1, flexShrink: 0 }} />
                  <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    Taxa calculada via Newton-Raphson a partir do valor de quitação e das parcelas restantes.
                    Você pode ajustá-la manualmente se o banco informar a taxa real.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Projeção de saldo ────────────────────────────────────────────────────────

function ProjectionTimeline({
  rows,
  cushion,
}: {
  rows   : ProjectionRow[];
  cushion: number;
}) {
  if (rows.length === 0) return null;

  const settleRow = rows.find(r => r.canSettle);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {rows.map((row, i) => {
        const isSettle = row.canSettle;
        const isCurrent = i === 0;
        const barMax = Math.max(...rows.map(r => r.cashEnd), 1);
        const barPct = Math.min(100, Math.max(0, (row.cashEnd / barMax) * 100));
        const needPct= Math.min(100, (row.settlementVal + cushion) / barMax * 100);

        return (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '10px 14px',
            background: isSettle
              ? 'rgba(16,185,129,0.06)'
              : isCurrent
              ? 'var(--color-bg-elevated)'
              : 'transparent',
            border: `1px solid ${isSettle ? 'var(--color-income-border)' : 'var(--color-border)'}`,
            borderRadius: 12,
            transition: 'background 0.2s',
          }}>
            {/* Mês */}
            <div style={{ width: 52, flexShrink: 0 }}>
              <p style={{ margin: 0, fontWeight: isSettle || isCurrent ? 800 : 600,
                fontSize: '0.8rem',
                color: isSettle ? 'var(--color-income)' : isCurrent ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>
                {row.monthLabel}
              </p>
              {isCurrent && (
                <p style={{ margin: 0, fontSize: '0.6rem', color: 'var(--color-text-muted)' }}>hoje</p>
              )}
            </div>

            {/* Barra de saldo */}
            <div style={{ flex: 1, position: 'relative' }}>
              <div style={{ height: 20, background: 'var(--color-bg-elevated)',
                borderRadius: 4, overflow: 'visible', position: 'relative' }}>
                {/* Barra de saldo */}
                <div style={{
                  position: 'absolute', left: 0, top: 0, bottom: 0,
                  width: `${barPct}%`,
                  background: isSettle
                    ? 'var(--color-income)'
                    : row.cashEnd >= row.settlementVal + cushion
                    ? 'var(--color-income)'
                    : 'var(--color-accent)',
                  borderRadius: 4,
                  opacity: 0.7,
                  transition: 'width 0.4s ease',
                }} />
                {/* Linha de meta (quitação + colchão) */}
                {row.settlementVal > 0 && (
                  <div style={{
                    position: 'absolute', left: `${needPct}%`, top: -2, bottom: -2,
                    width: 2, background: 'var(--color-expense)',
                    borderRadius: 1, zIndex: 1,
                  }} />
                )}
              </div>
            </div>

            {/* Saldo */}
            <div style={{ width: 100, textAlign: 'right', flexShrink: 0 }}>
              <p style={{ margin: 0, fontFamily: 'var(--font-mono, monospace)', fontWeight: 700,
                fontSize: '0.82rem',
                color: isSettle ? 'var(--color-income)'
                  : row.cashEnd < cushion ? 'var(--color-expense)'
                  : 'var(--color-text-primary)' }}>
                {formatCurrency(row.cashEnd)}
              </p>
              <p style={{ margin: 0, fontSize: '0.62rem', color: 'var(--color-text-muted)' }}>
                sobra: {formatCurrency(row.surplus)}
              </p>
            </div>

            {/* Status */}
            <div style={{ width: 90, textAlign: 'right', flexShrink: 0 }}>
              {isSettle ? (
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  background: 'var(--color-income-bg)', color: 'var(--color-income)',
                  border: '1px solid var(--color-income-border)',
                  borderRadius: 99, padding: '3px 8px', fontSize: '0.68rem', fontWeight: 800,
                }}>
                  <Zap size={10} /> QUITAR
                </span>
              ) : row.settlementVal > 0 ? (
                <span style={{ fontSize: '0.68rem', color: 'var(--color-expense)',
                  fontFamily: 'var(--font-mono, monospace)' }}>
                  falta {formatCurrency(Math.max(0, row.settlementVal + cushion - row.cashEnd))}
                </span>
              ) : (
                <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>—</span>
              )}
            </div>
          </div>
        );
      })}

      {/* Resultado final */}
      {settleRow && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px', marginTop: 4,
          background: 'var(--color-income-bg)', border: '1px solid var(--color-income-border)',
          borderRadius: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={20} style={{ color: 'var(--color-income)' }} />
            <div>
              <p style={{ margin: 0, fontWeight: 800, color: 'var(--color-income)' }}>
                Quitação possível em {settleRow.monthLabel}
              </p>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                Saldo projetado {formatCurrency(settleRow.cashEnd)} · Meta {formatCurrency(settleRow.settlementVal + cushion)}
              </p>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, fontFamily: 'var(--font-mono, monospace)', fontWeight: 900,
              fontSize: '1.2rem', color: 'var(--color-income)' }}>
              {formatCurrency(settleRow.settlementVal)}
            </p>
            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-income)' }}>
              economia {formatCurrency(settleRow.savings)}
            </p>
          </div>
        </div>
      )}

      {!settleRow && rows.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '14px 18px', marginTop: 4,
          background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)',
          borderRadius: 12,
        }}>
          <AlertTriangle size={18} style={{ color: '#F59E0B', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
            O saldo projetado não cobre a quitação dentro do horizonte simulado.
            Tente aumentar a renda, reduzir despesas ou o colchão mínimo.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Painel de premissas ──────────────────────────────────────────────────────

function PremisesPanel({
  premises, onChange, onReset,
}: {
  premises: ProjectionPremises;
  onChange : (p: ProjectionPremises) => void;
  onReset  : () => void;
}) {
  const [open, setOpen] = useState(false);

  function set(key: keyof ProjectionPremises, value: number) {
    onChange({ ...premises, [key]: value });
  }

  const surplus = premises.monthlyNetIncome + premises.extraIncome - premises.monthlyExpenses;

  return (
    <div style={{
      background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
      borderRadius: 16, overflow: 'hidden',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '14px 18px',
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: 'var(--color-text-primary)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Settings2 size={15} style={{ color: 'var(--color-accent-light)' }} />
          <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>Premissas financeiras</span>
          <span style={{
            padding: '2px 8px', borderRadius: 99,
            background: surplus >= 0 ? 'var(--color-income-bg)' : 'var(--color-expense-bg)',
            color: surplus >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
            fontSize: '0.72rem', fontWeight: 700,
            fontFamily: 'var(--font-mono, monospace)',
          }}>
            sobra {formatCurrency(surplus)}/mês
          </span>
        </div>
        <span style={{ color: 'var(--color-text-muted)' }}>
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {open && (
        <div style={{ borderTop: '1px solid var(--color-border)', padding: 20,
          display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 12 }}>
            <Field label="Renda líquida/mês">
              <NumInput value={premises.monthlyNetIncome} onChange={v => set('monthlyNetIncome', v)}
                prefix="R$" step={100} />
            </Field>
            <Field label="Despesas médias/mês">
              <NumInput value={premises.monthlyExpenses} onChange={v => set('monthlyExpenses', v)}
                prefix="R$" step={100} />
            </Field>
            <Field label="Colchão mínimo">
              <NumInput value={premises.cushion} onChange={v => set('cushion', v)}
                prefix="R$" step={500} />
            </Field>
            <Field label="Saldo atual em conta">
              <NumInput value={premises.currentCash} onChange={v => set('currentCash', v)}
                prefix="R$" step={500} />
            </Field>
            <Field label="Renda extra/mês">
              <NumInput value={premises.extraIncome} onChange={v => set('extraIncome', v)}
                prefix="R$" step={100} />
            </Field>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              As despesas já devem incluir as parcelas mensais dos compromissos selecionados
              se você quiser que a projeção reflita o cenário atual.
            </p>
            <button onClick={onReset} style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '8px 14px',
              background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-medium)',
              borderRadius: 99, color: 'var(--color-text-secondary)', fontSize: '0.78rem',
              cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap', marginLeft: 16,
            }}>
              <RefreshCw size={12} /> Restaurar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

const EMPTY_CONFIG = (id = ''): SettlementConfig => ({
  commitmentId         : id,
  settlementValue      : 0,
  lastInstallmentDate  : '',
  monthlyRate          : 0,
  rateAutoCalculated   : false,
});

// ─── Modal de salvar ─────────────────────────────────────────────────────────

function SaveModal({
  initialName,
  onConfirm,
  onClose,
}: {
  initialName: string;
  onConfirm  : (name: string) => void;
  onClose    : () => void;
}) {
  const [name, setName] = useState(initialName);

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      backdropFilter: 'blur(4px)', zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        width: 'min(95vw, 420px)', background: 'var(--color-bg-modal)',
        border: '1px solid var(--color-border-medium)', borderRadius: 20,
        boxShadow: 'var(--shadow-modal)', padding: 24,
        display: 'flex', flexDirection: 'column', gap: 16,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Salvar simulação</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none',
            color: 'var(--color-text-muted)', cursor: 'pointer', padding: 4 }}>
            <X size={18} />
          </button>
        </div>
        <div>
          <label style={lbl}>Nome da simulação</label>
          <input
            autoFocus
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && name.trim() && onConfirm(name.trim())}
            placeholder="Ex: Nubank #2 — cenário otimista"
            style={{ ...inp, width: '100%', boxSizing: 'border-box' }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{
            padding: '9px 18px', background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border-medium)', borderRadius: 99,
            color: 'var(--color-text-secondary)', fontSize: '0.82rem',
            cursor: 'pointer', fontWeight: 600,
          }}>
            Cancelar
          </button>
          <button
            onClick={() => name.trim() && onConfirm(name.trim())}
            disabled={!name.trim()}
            style={{
              padding: '9px 20px', background: 'var(--color-accent)', border: 'none',
              borderRadius: 99, color: '#fff', fontSize: '0.82rem',
              cursor: name.trim() ? 'pointer' : 'not-allowed',
              fontWeight: 700, opacity: name.trim() ? 1 : 0.5,
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            <Save size={14} /> Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Painel de simulações salvas ─────────────────────────────────────────────

function SavedSimulationsPanel({
  simulations,
  onLoad,
  onDelete,
}: {
  simulations: SavedSimulation[];
  onLoad     : (sim: SavedSimulation) => void;
  onDelete   : (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  if (simulations.length === 0) return null;

  return (
    <div style={{
      background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
      borderRadius: 16, overflow: 'hidden',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '14px 18px',
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: 'var(--color-text-primary)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={15} style={{ color: 'var(--color-accent-light)' }} />
          <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>Simulações salvas</span>
          <span style={{
            padding: '1px 7px', borderRadius: 99,
            background: 'var(--color-accent-dim)',
            color: 'var(--color-accent-light)',
            fontSize: '0.7rem', fontWeight: 700,
          }}>
            {simulations.length}
          </span>
        </div>
        <span style={{ color: 'var(--color-text-muted)' }}>
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {open && (
        <div style={{ borderTop: '1px solid var(--color-border)', padding: '12px 16px',
          display: 'flex', flexDirection: 'column', gap: 6 }}>
          {simulations.map(sim => {
            const date = new Date(sim.updated_at);
            const dateStr = date.toLocaleDateString('pt-BR', {
              day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit',
            });
            const surplus = sim.premises.monthly_net_income + sim.premises.extra_income - sim.premises.monthly_expenses;

            return (
              <div key={sim.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 12px',
                background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)',
                borderRadius: 10,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: '0.875rem',
                    color: 'var(--color-text-primary)', overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {sim.name}
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
                    {sim.configs.length} compromisso{sim.configs.length !== 1 ? 's' : ''}
                    {' · '}sobra {formatCurrency(surplus)}/mês
                    {' · '}{dateStr}
                  </p>
                </div>
                <button
                  onClick={() => onLoad(sim)}
                  style={{
                    padding: '6px 14px', background: 'var(--color-accent-dim)',
                    border: '1px solid var(--color-border-active)', borderRadius: 99,
                    color: 'var(--color-accent-light)', fontSize: '0.75rem',
                    cursor: 'pointer', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0,
                  }}
                >
                  Carregar
                </button>
                <button
                  onClick={() => onDelete(sim.id)}
                  style={{ padding: 6, background: 'none', border: 'none',
                    color: 'var(--color-text-muted)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', flexShrink: 0 }}
                  title="Excluir"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Componente principal ────────────────────────────────────────────────────

export function QuitacaoPage() {
  const [commitments, setCommitments]       = useState<Commitment[]>([]);
  const [loading, setLoading]               = useState(true);
  const [premises, setPremises]             = useState<ProjectionPremises>(DEFAULT_PREMISES);
  const [configs, setConfigs]               = useState<SettlementConfig[]>([EMPTY_CONFIG()]);
  const [savedSims, setSavedSims]           = useState<SavedSimulation[]>([]);
  const [currentSimId, setCurrentSimId]     = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal]   = useState(false);
  const [saveError, setSaveError]           = useState<string | null>(null);
  const [saving, setSaving]                 = useState(false);

  useEffect(() => {
    Promise.all([
      commitmentService.getAll(),
      settlementSimulationService.getAll(),
    ]).then(([comms, sims]) => {
      setCommitments(comms.filter(c => c.status === 'active'));
      setSavedSims(sims);
    }).finally(() => setLoading(false));
  }, []);

  const handleAddConfig = useCallback(() => {
    setConfigs(prev => [...prev, EMPTY_CONFIG()]);
  }, []);

  const handleUpdateConfig = useCallback((index: number, updated: SettlementConfig) => {
    setConfigs(prev => prev.map((c, i) => i === index ? updated : c));
  }, []);

  const handleRemoveConfig = useCallback((index: number) => {
    setConfigs(prev => prev.length > 1 ? prev.filter((_, i) => i !== index) : prev);
  }, []);

  // Carrega uma simulação salva na tela
  function handleLoadSim(sim: SavedSimulation) {
    setPremises({
      monthlyNetIncome : sim.premises.monthly_net_income,
      monthlyExpenses  : sim.premises.monthly_expenses,
      cushion          : sim.premises.cushion,
      currentCash      : sim.premises.current_cash,
      extraIncome      : sim.premises.extra_income,
    });
    setConfigs(sim.configs.map(toFrontendConfig));
    setCurrentSimId(sim.id);
    setSaveError(null);
  }

  // Salva ou atualiza a simulação
  async function handleSave(name: string) {
    setSaving(true);
    setSaveError(null);
    try {
      const backendConfigs = configs.map(cfg => {
        const c = commitments.find(c => c.id === cfg.commitmentId);
        return toBackendConfig(cfg, c?.name ?? '');
      });
      const input: SaveSimulationInput = {
        name,
        premises: {
          monthly_net_income: premises.monthlyNetIncome,
          monthly_expenses  : premises.monthlyExpenses,
          cushion           : premises.cushion,
          current_cash      : premises.currentCash,
          extra_income      : premises.extraIncome,
        },
        configs: backendConfigs,
      };

      if (currentSimId) {
        const updated = await settlementSimulationService.update(currentSimId, input);
        setSavedSims(prev => prev.map(s => s.id === currentSimId ? updated : s));
      } else {
        const created = await settlementSimulationService.create(input);
        setSavedSims(prev => [created, ...prev]);
        setCurrentSimId(created.id);
      }
      setShowSaveModal(false);
    } catch {
      setSaveError('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSim(id: string) {
    if (!window.confirm('Excluir esta simulação?')) return;
    await settlementSimulationService.delete(id);
    setSavedSims(prev => prev.filter(s => s.id !== id));
    if (currentSimId === id) setCurrentSimId(null);
  }

  // Projetos por config
  const projections = useMemo(() =>
    configs.map(cfg => {
      const c = commitments.find(c => c.id === cfg.commitmentId);
      if (!c || cfg.settlementValue <= 0 || cfg.monthlyRate <= 0) return [];
      return buildProjection(premises, cfg, c);
    }),
  [configs, commitments, premises]);

  // KPIs
  const totalSettlement = configs.reduce((s, c) => s + (c.settlementValue || 0), 0);
  const totalNormal     = configs.reduce((s, cfg) => {
    const c = commitments.find(c => c.id === cfg.commitmentId);
    if (!c) return s;
    return s + (c.total_installments - c.paid_installments) * c.installment_amount;
  }, 0);
  const totalSavings    = Math.max(0, totalNormal - totalSettlement);
  const readyCount      = projections.filter(p => p.some(r => r.canSettle)).length;
  const configuredCount = configs.filter(c => c.commitmentId && c.settlementValue > 0).length;
  const currentSimName  = savedSims.find(s => s.id === currentSimId)?.name ?? null;

  return (
    <div className={styles.page}>
      {/* ── Modal de salvar ── */}
      {showSaveModal && (
        <SaveModal
          initialName={currentSimName ?? ''}
          onConfirm={handleSave}
          onClose={() => setShowSaveModal(false)}
        />
      )}

      {/* ── Header ── */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Zap size={22} style={{ color: '#FB923C', flexShrink: 0 }} />
            Quitação Antecipada
          </h1>
          <p className={styles.subtitle}>
            Selecione um compromisso, informe a cotação de quitação do banco e
            veja em qual mês seu saldo projetado cobre o valor.
          </p>
        </div>
        {/* Botão salvar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {currentSimName && (
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)',
              background: 'var(--color-bg-elevated)', padding: '4px 10px',
              borderRadius: 99, border: '1px solid var(--color-border)' }}>
              {currentSimName}
            </span>
          )}
          <button
            onClick={() => { setSaveError(null); setShowSaveModal(true); }}
            disabled={configuredCount === 0 || saving}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '10px 20px', background: 'var(--color-accent)',
              border: 'none', borderRadius: 99, color: '#fff',
              fontWeight: 700, fontSize: '0.82rem',
              cursor: configuredCount > 0 ? 'pointer' : 'not-allowed',
              opacity: configuredCount > 0 ? 1 : 0.4,
            }}
          >
            <Save size={14} /> {currentSimId ? 'Atualizar' : 'Salvar'}
          </button>
        </div>
      </header>

      {saveError && (
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--color-expense)',
          background: 'var(--color-expense-bg)', border: '1px solid var(--color-expense-border)',
          borderRadius: 8, padding: '8px 14px' }}>
          {saveError}
        </p>
      )}

      {/* ── Simulações salvas ── */}
      {!loading && (
        <SavedSimulationsPanel
          simulations={savedSims}
          onLoad={handleLoadSim}
          onDelete={handleDeleteSim}
        />
      )}

      {/* ── KPIs ── */}
      {configuredCount > 0 && (
        <div className={styles.kpiGrid}>
          <KpiCard
            label="Total a quitar"
            value={formatCurrency(totalSettlement)}
            sub={`${configuredCount} compromisso${configuredCount !== 1 ? 's' : ''} configurado${configuredCount !== 1 ? 's' : ''}`}
            color="var(--color-expense)"
            bg="var(--color-expense-bg)"
            border="var(--color-expense-border)"
            icon={<DollarSign size={16} />}
          />
          <KpiCard
            label="Economia estimada"
            value={formatCurrency(totalSavings)}
            sub="vs pagar normalmente"
            color="var(--color-income)"
            bg="var(--color-income-bg)"
            border="var(--color-income-border)"
            icon={<Award size={16} />}
          />
          <KpiCard
            label="Sobra mensal"
            value={formatCurrency(premises.monthlyNetIncome + premises.extraIncome - premises.monthlyExpenses)}
            sub="renda − despesas"
            color={premises.monthlyNetIncome - premises.monthlyExpenses >= 0 ? 'var(--color-income)' : 'var(--color-expense)'}
            bg={premises.monthlyNetIncome - premises.monthlyExpenses >= 0 ? 'var(--color-income-bg)' : 'var(--color-expense-bg)'}
            border={premises.monthlyNetIncome - premises.monthlyExpenses >= 0 ? 'var(--color-income-border)' : 'var(--color-expense-border)'}
            icon={<TrendingDown size={16} />}
          />
          <KpiCard
            label="Prontos para quitar"
            value={`${readyCount} / ${configuredCount}`}
            sub={readyCount > 0 ? 'dentro do horizonte simulado' : 'aumente a sobra mensal'}
            color="var(--color-accent-light)"
            bg="var(--color-accent-dim)"
            border="var(--color-border-active)"
            icon={<Target size={16} />}
          />
        </div>
      )}

      {/* ── Premissas ── */}
      <PremisesPanel
        premises={premises}
        onChange={p => { setPremises(p); setCurrentSimId(null); }}
        onReset={() => { setPremises(DEFAULT_PREMISES); setCurrentSimId(null); }}
      />

      {/* ── Configuradores + Projeções ── */}
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
          Carregando...
        </div>
      ) : commitments.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', display: 'flex', flexDirection: 'column',
          alignItems: 'center', gap: 12, color: 'var(--color-text-muted)' }}>
          <AlertTriangle size={32} />
          <p style={{ margin: 0 }}>Nenhum compromisso ativo encontrado.</p>
          <p style={{ margin: 0, fontSize: '0.8rem' }}>Cadastre compromissos na tela de Compromissos primeiro.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {configs.map((cfg, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <CommitmentConfigurator
                commitments={commitments}
                config={cfg}
                onUpdate={updated => { handleUpdateConfig(i, updated); setCurrentSimId(null); }}
                onRemove={() => handleRemoveConfig(i)}
              />
              {cfg.commitmentId && cfg.settlementValue > 0 && cfg.monthlyRate > 0 && (
                <div style={{
                  background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
                  borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 12,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h3 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: '0.07em',
                      color: 'var(--color-text-secondary)' }}>
                      Projeção de saldo — {commitments.find(c => c.id === cfg.commitmentId)?.name}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10,
                      fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                      <div style={{ width: 10, height: 3, borderRadius: 2, background: 'var(--color-expense)' }} />
                      meta
                      <div style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--color-income)', opacity: 0.7 }} />
                      saldo
                    </div>
                  </div>
                  <ProjectionTimeline rows={projections[i]} cushion={premises.cushion} />
                </div>
              )}
              {cfg.commitmentId && (cfg.settlementValue <= 0 || cfg.monthlyRate <= 0) && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center',
                  padding: '10px 14px',
                  background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)',
                  borderRadius: 10 }}>
                  <Info size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    Informe o valor de quitação e a data da última parcela para ver a projeção.
                  </p>
                </div>
              )}
            </div>
          ))}

          <button
            onClick={handleAddConfig}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '12px', borderRadius: 12, cursor: 'pointer', fontWeight: 600,
              fontSize: '0.875rem', color: 'var(--color-accent-light)',
              background: 'var(--color-accent-dim)', border: '1px dashed var(--color-border-active)',
            }}
          >
            <PlusCircle size={16} /> Adicionar outro compromisso à simulação
          </button>
        </div>
      )}

      {/* ── Aviso global ── */}
      <div style={{
        display: 'flex', gap: 10, alignItems: 'flex-start',
        background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.18)',
        borderRadius: 12, padding: '12px 16px',
      }}>
        <AlertTriangle size={14} style={{ color: '#F59E0B', marginTop: 1, flexShrink: 0 }} />
        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
          Os valores de quitação e a taxa calculada são <strong>estimativas</strong>.
          Antes de confirmar, simule no app do banco e use o valor real da cotação de antecipação.
          A projeção não considera variações de renda, despesas extras ou reajustes de parcela.
        </p>
      </div>
    </div>
  );
}
