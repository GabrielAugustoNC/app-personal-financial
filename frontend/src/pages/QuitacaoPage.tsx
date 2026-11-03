// ============================================================
// QuitacaoPage — Simulação de Quitação Antecipada de Empréstimos
// Baseada na planilha Plano_Quitacao_Emprestimos.xlsx (02/11/2026).
// Engine de cálculo 100% client-side; usuário ajusta premissas e
// vê o plano recalculado em tempo real.
// ============================================================
import { useState, useMemo, useCallback } from 'react';
import {
  Zap, CheckCircle2, Car, AlertTriangle,
  ChevronDown, ChevronUp, Info, RefreshCw, DollarSign,
  Target, Award, Settings2, ChevronsRight,
} from 'lucide-react';
import { formatCurrency } from '@/utils/format';
import type { SimulationInput, PlanRow, LoanContract } from '@/types/settlement';
import styles from './QuitacaoPage.module.scss';

// ─── Contratos fixos (dados da planilha + prints) ───────────────────────────
const LOAN_CONTRACTS: LoanContract[] = [
  {
    id               : 'bradesco',
    name             : 'Bradesco',
    bank             : 'Bradesco',
    order            : 1,
    installmentAmount: 649.23,
    remainingInstallments: 31,
    monthlyRate      : 0.058099,
    settlementToday  : 9234.02,
    calibrationFactor: 0.94509,
    source           : 'Tela do Bradesco: 17/48 pagas, parcela R$649,23. Taxa estimada via RATE.',
    category         : 'Empréstimos',
  },
  {
    id               : 'nubank2',
    name             : 'Nubank #2',
    bank             : 'Nubank',
    order            : 2,
    installmentAmount: 680.43,
    remainingInstallments: 30,
    monthlyRate      : 0.0395,
    settlementToday  : 12152.53,
    calibrationFactor: 0.98758,
    source           : 'Tela Quitar empréstimo: parcelas 19ª a 48ª.',
    category         : 'Empréstimos',
  },
  {
    id               : 'nubank1',
    name             : 'Nubank #1',
    bank             : 'Nubank',
    order            : 3,
    installmentAmount: 1216.42,
    remainingInstallments: 23,
    monthlyRate      : 0.0295,
    settlementToday  : 20525.87,
    calibrationFactor: 0.99159,
    source           : 'Tela Quitar empréstimo: parcelas 26ª a 48ª.',
    category         : 'Empréstimos',
  },
];

// ─── Mês de referência do plano ─────────────────────────────────────────────
// Índice 0 = Nov/2026
const PLAN_START_YEAR  = 2026;
const PLAN_START_MONTH = 10; // 0-indexed (outubro = 10 → novembro)

function monthLabel(index: number): string {
  const date = new Date(PLAN_START_YEAR, PLAN_START_MONTH + index, 1);
  return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
    .replace('.', '')
    .replace(/^\w/, c => c.toUpperCase());
}

// ─── Engine de cálculo do plano ─────────────────────────────────────────────
/**
 * Calcula o valor presente de quitação de um empréstimo no mês `monthIndex`.
 * Usa a fórmula do valor presente de anuidade com desconto (PV),
 * aplicando o fator de calibração da planilha.
 */
function calcSettlementValue(
  loan      : LoanContract,
  monthIndex: number,         // meses decorridos desde o início (0 = Nov/26)
): number {
  const remaining = loan.remainingInstallments - monthIndex;
  if (remaining <= 0) return 0;
  const r = loan.monthlyRate;
  // PV de anuidade: PMT × (1 - (1+r)^-n) / r
  const pv = loan.installmentAmount * (1 - Math.pow(1 + r, -remaining)) / r;
  return Math.round(pv * loan.calibrationFactor * 100) / 100;
}

/**
 * Calcula a parcela PMT de um financiamento.
 */
function calcPMT(pv: number, rate: number, nper: number): number {
  if (rate === 0) return pv / nper;
  return (pv * rate * Math.pow(1 + rate, nper)) / (Math.pow(1 + rate, nper) - 1);
}

/**
 * Calcula o valor normal restante (sem desconto) de um empréstimo.
 */
function calcRemainingNormal(loan: LoanContract, monthIndex: number): number {
  const remaining = Math.max(0, loan.remainingInstallments - monthIndex);
  return remaining * loan.installmentAmount;
}

const MAX_MONTHS = 30; // Limite de simulação

function runSimulation(input: SimulationInput): PlanRow[] {
  const {
    monthlyNetIncome, monthlyAvgExpense, cushion, currentCash,
    extraIncome, carValue, carMinDownPaymentPct,
    carFinancingRate, carFinancingMonths, minMonthToBuyCar,
  } = input;

  // Despesa Unidas (cobrada na fatura Nubank, encerra em nov/26)
  const UNIDAS_DEDUCTION = 2880;
  // Parcela dívida pessoal (jan/27 a jun/27 = índices 2 a 7)
  const PERSONAL_DEBT_INSTALLMENT = 1000;

  // Sobra base mensal após remoção da Unidas (a partir de dez/26)
  const baseSurplus = (monthlyNetIncome + extraIncome) - (monthlyAvgExpense - UNIDAS_DEDUCTION);

  const minDownPayment = carValue * (carMinDownPaymentPct / 100);
  const carInstallment = calcPMT(carValue - minDownPayment, carFinancingRate / 100, carFinancingMonths);

  const rows: PlanRow[] = [];

  let cash       = currentCash;
  let bradescoOk = false;
  let nubank2Ok  = false;
  let nubank1Ok  = false;
  let carOk      = false;
  let cumulativeSavings = 0;

  // Ordem de quitação: Bradesco → Nubank #2 → Nubank #1
  const settlementOrder = [
    LOAN_CONTRACTS.find(l => l.id === 'bradesco')!,
    LOAN_CONTRACTS.find(l => l.id === 'nubank2')!,
    LOAN_CONTRACTS.find(l => l.id === 'nubank1')!,
  ];

  for (let i = 0; i < MAX_MONTHS; i++) {
    const label = monthLabel(i);

    // Sobra do mês
    // - No índice 0 (Nov/26): Unidas ainda cobrada → sobra negativa esperada
    // - A partir de índice 1: sobra base
    // - Índices 2–7 (Jan–Jun/27): desconta parcela dívida pessoal
    let surplus: number;
    if (i === 0) {
      surplus = -500; // Nov/26 ainda tem Unidas na fatura
    } else {
      surplus = baseSurplus;
      if (i >= 2 && i <= 7) surplus -= PERSONAL_DEBT_INSTALLMENT;
      if (carOk) surplus -= carInstallment; // após comprar o carro
    }

    const cashBefore = cash + surplus;

    // Determinar o próximo empréstimo alvo
    let targetLoan: LoanContract | null = null;
    for (const loan of settlementOrder) {
      const alreadyDone =
        (loan.id === 'bradesco' && bradescoOk) ||
        (loan.id === 'nubank2'  && nubank2Ok)  ||
        (loan.id === 'nubank1'  && nubank1Ok);
      if (!alreadyDone) { targetLoan = loan; break; }
    }

    // Se todos os empréstimos estão quitados, não há mais alvo
    const allLoansSettled = bradescoOk && nubank2Ok && nubank1Ok;

    // Valor de quitação estimado para o mês atual
    const settlementVal = targetLoan ? calcSettlementValue(targetLoan, i) : 0;
    const cashGoal      = targetLoan ? cushion + settlementVal : 0;
    const shortfall     = Math.max(0, cashGoal - cashBefore);

    // ── Decisão do mês ────────────────────────────────────────────────────
    let action        = 'Manter em caixa';
    let settlementPaid = 0;
    let carDownPayment = 0;
    let monthlySavings = 0;

    // Tentar quitar empréstimo
    if (!allLoansSettled && targetLoan && cashBefore >= cashGoal && cashBefore - settlementVal >= cushion) {
      // Pode quitar
      action = `QUITAR ${targetLoan.name}`;
      settlementPaid = settlementVal;

      // Economia = valor normal restante - valor de quitação
      const normalRemaining = calcRemainingNormal(targetLoan, i);
      monthlySavings = normalRemaining - settlementVal;
      cumulativeSavings += monthlySavings;

      if (targetLoan.id === 'bradesco') bradescoOk = true;
      if (targetLoan.id === 'nubank2')  nubank2Ok  = true;
      if (targetLoan.id === 'nubank1')  nubank1Ok  = true;
    }
    // Tentar comprar carro (apenas após quitar Bradesco, no mês mínimo)
    else if (
      !carOk &&
      bradescoOk &&
      i >= minMonthToBuyCar &&
      cashBefore >= minDownPayment + cushion &&
      settlementPaid === 0
    ) {
      action = 'COMPRAR CARRO';
      carDownPayment = minDownPayment;
      carOk = true;
    }
    else if (allLoansSettled && carOk) {
      action = 'Plano concluído';
    }

    const cashEnd = cashBefore - settlementPaid - carDownPayment;
    cash = cashEnd;

    // Parcelas pagas no mês (total de prestações em andamento)
    let installmentsPaid = 0;
    if (!bradescoOk) installmentsPaid += LOAN_CONTRACTS.find(l=>l.id==='bradesco')!.installmentAmount;
    if (!nubank2Ok)  installmentsPaid += LOAN_CONTRACTS.find(l=>l.id==='nubank2')!.installmentAmount;
    if (!nubank1Ok)  installmentsPaid += LOAN_CONTRACTS.find(l=>l.id==='nubank1')!.installmentAmount;
    if (i >= 2 && i <= 7) installmentsPaid += PERSONAL_DEBT_INSTALLMENT;

    rows.push({
      index             : i,
      month             : label,
      surplus,
      cashStart         : cash - surplus + settlementPaid + carDownPayment,
      cashBeforeDecision: cashBefore,
      targetLoan        : targetLoan?.name ?? '—',
      estimatedSettlement: settlementVal,
      cashGoal,
      shortfall,
      action,
      settlementPaid,
      carDownPayment,
      cashEnd,
      bradescoSettled   : bradescoOk,
      nubank2Settled    : nubank2Ok,
      nubank1Settled    : nubank1Ok,
      carBought         : carOk,
      monthlySavings,
      cumulativeSavings,
      installmentsPaid,
    });

    // Encerrar simulação se plano concluído há pelo menos 3 meses
    if (allLoansSettled && carOk && i >= 3) {
      break;
    }
  }

  return rows;
}

// ─── Defaults da simulação ──────────────────────────────────────────────────
const DEFAULT_INPUT: SimulationInput = {
  monthlyNetIncome    : 18500,
  monthlyAvgExpense   : 19000,
  cushion             : 4500,
  currentCash         : 5000,
  extraIncome         : 0,
  carValue            : 35000,
  carMinDownPaymentPct: 20,
  carFinancingRate    : 2.5,
  carFinancingMonths  : 48,
  minMonthToBuyCar    : 5,
};

// ─── Sub-componentes ─────────────────────────────────────────────────────────

function ActionBadge({ action }: { action: string }) {
  const isSettle = action.startsWith('QUITAR');
  const isCar    = action.startsWith('COMPRAR');
  const isDone   = action === 'Plano concluído';

  const style: React.CSSProperties = isSettle
    ? { background: 'rgba(0,194,170,0.12)', color: 'var(--color-income)', border: '1px solid var(--color-income-border)' }
    : isCar
    ? { background: 'rgba(59,130,246,0.12)', color: '#60A5FA', border: '1px solid rgba(59,130,246,0.25)' }
    : isDone
    ? { background: 'rgba(130,10,209,0.1)', color: 'var(--color-accent-light)', border: '1px solid rgba(130,10,209,0.2)' }
    : { background: 'var(--color-bg-elevated)', color: 'var(--color-text-muted)', border: '1px solid var(--color-border)' };

  return (
    <span style={{
      ...style,
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', borderRadius: 99, fontSize: '0.72rem',
      fontWeight: 700, whiteSpace: 'nowrap',
    }}>
      {isSettle && <Zap size={11} />}
      {isCar    && <Car size={11} />}
      {isDone   && <CheckCircle2 size={11} />}
      {action}
    </span>
  );
}

function KpiCard({
  label, value, sub, color, bg, border, icon,
}: {
  label: string; value: string; sub: string;
  color: string; bg: string; border: string;
  icon: React.ReactNode;
}) {
  return (
    <div style={{
      background: bg, border: `1px solid ${border}`,
      borderRadius: 16, padding: '18px 20px', display: 'flex',
      flexDirection: 'column', gap: 4,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.08em', color: 'var(--color-text-muted)' }}>
          {label}
        </span>
        <span style={{ color, opacity: 0.7 }}>{icon}</span>
      </div>
      <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '1.35rem',
        fontWeight: 800, color, lineHeight: 1.2 }}>
        {value}
      </span>
      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>{sub}</span>
    </div>
  );
}

function NumberInput({
  label, name, value, onChange, prefix, suffix, step, min,
}: {
  label: string; name: string; value: number;
  onChange: (name: string, value: number) => void;
  prefix?: string; suffix?: string; step?: number; min?: number;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '0.08em', color: 'var(--color-text-muted)' }}>
        {label}
      </span>
      <div style={{ display: 'flex', alignItems: 'center',
        background: 'var(--color-bg-input)', border: '1.5px solid var(--color-border-medium)',
        borderRadius: 10, overflow: 'hidden' }}>
        {prefix && (
          <span style={{ padding: '0 8px 0 12px', fontSize: '0.8rem',
            color: 'var(--color-text-muted)', userSelect: 'none' }}>
            {prefix}
          </span>
        )}
        <input
          type="number"
          name={name}
          value={value}
          min={min ?? 0}
          step={step ?? 1}
          onChange={e => onChange(name, Number(e.target.value))}
          style={{
            flex: 1, padding: '9px 10px', background: 'transparent',
            border: 'none', color: 'var(--color-text-primary)',
            fontSize: '0.875rem', outline: 'none',
            fontFamily: 'var(--font-mono, monospace)',
          }}
        />
        {suffix && (
          <span style={{ padding: '0 12px 0 4px', fontSize: '0.8rem',
            color: 'var(--color-text-muted)', userSelect: 'none' }}>
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

// ─── Painel de contratos ─────────────────────────────────────────────────────
function ContractCard({ loan, rows }: { loan: LoanContract; rows: PlanRow[] }) {
  const [open, setOpen] = useState(false);

  const settlementRow = rows.find(r =>
    (loan.id === 'bradesco' && r.bradescoSettled && !rows[r.index - 1]?.bradescoSettled) ||
    (loan.id === 'nubank2'  && r.nubank2Settled  && !rows[r.index - 1]?.nubank2Settled)  ||
    (loan.id === 'nubank1'  && r.nubank1Settled  && !rows[r.index - 1]?.nubank1Settled)
  );

  const isSettled = rows[rows.length - 1] &&
    ((loan.id === 'bradesco' && rows[rows.length - 1].bradescoSettled) ||
     (loan.id === 'nubank2'  && rows[rows.length - 1].nubank2Settled)  ||
     (loan.id === 'nubank1'  && rows[rows.length - 1].nubank1Settled));

  const normalTotal  = loan.remainingInstallments * loan.installmentAmount;
  const savings      = settlementRow ? (normalTotal - settlementRow.settlementPaid) : (normalTotal - loan.settlementToday);
  const savingsPct   = Math.round((savings / normalTotal) * 100);

  return (
    <div style={{
      background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
      borderRadius: 16, overflow: 'hidden',
    }}>
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'grid',
          gridTemplateColumns: '1fr auto auto',
          alignItems: 'center', gap: 12,
          padding: '16px 20px', background: 'transparent',
          border: 'none', cursor: 'pointer', textAlign: 'left',
        }}
      >
        {/* Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: isSettled ? 'var(--color-income-bg)' : 'var(--color-accent-dim)',
            border: `1px solid ${isSettled ? 'var(--color-income-border)' : 'rgba(130,10,209,0.2)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.75rem', fontWeight: 800,
            color: isSettled ? 'var(--color-income)' : 'var(--color-accent-light)',
          }}>
            {isSettled ? '✓' : `#${loan.order}`}
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem',
              color: 'var(--color-text-primary)' }}>
              {loan.name}
            </p>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
              {loan.remainingInstallments} parcelas · {formatCurrency(loan.installmentAmount)}/mês
            </p>
          </div>
        </div>

        {/* Settlement value */}
        <div style={{ textAlign: 'right' }}>
          <p style={{ margin: 0, fontFamily: 'var(--font-mono, monospace)', fontWeight: 800,
            fontSize: '1.05rem', color: isSettled ? 'var(--color-income)' : 'var(--color-expense)' }}>
            {formatCurrency(settlementRow?.settlementPaid || loan.settlementToday)}
          </p>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
            {isSettled ? `quitado em ${settlementRow?.month}` : 'cotação atual'}
          </p>
        </div>

        {/* Chevron */}
        <span style={{ color: 'var(--color-text-muted)' }}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {/* Expanded details */}
      {open && (
        <div style={{
          borderTop: '1px solid var(--color-border)',
          padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12,
        }}>
          {/* Metrics row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { label: 'Total sem desconto', value: formatCurrency(normalTotal), color: 'var(--color-text-secondary)' },
              { label: 'Economia estimada',  value: formatCurrency(savings),     color: 'var(--color-income)' },
              { label: 'Desconto',           value: `${savingsPct}%`,            color: 'var(--color-income)' },
            ].map(m => (
              <div key={m.label} style={{
                background: 'var(--color-bg-elevated)', borderRadius: 10,
                padding: '10px 12px', textAlign: 'center',
              }}>
                <p style={{ margin: 0, fontSize: '0.65rem', color: 'var(--color-text-muted)',
                  textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>
                  {m.label}
                </p>
                <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-mono, monospace)',
                  fontWeight: 800, fontSize: '0.9rem', color: m.color }}>
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Installment projection */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-text-muted)',
              textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>
              Parcelas antecipadas (cotação estimada por mês)
            </p>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {Array.from({ length: Math.min(loan.remainingInstallments, 12) }, (_, idx) => {
                const val = calcSettlementValue(loan, idx);
                const isTarget = rows.find(r => r.settlementPaid > 0 && r.index === idx);
                return (
                  <div key={idx} style={{
                    background: isTarget ? 'var(--color-income-bg)' : 'var(--color-bg-input)',
                    border: `1px solid ${isTarget ? 'var(--color-income-border)' : 'var(--color-border)'}`,
                    borderRadius: 8, padding: '4px 8px', fontSize: '0.68rem',
                    color: isTarget ? 'var(--color-income)' : 'var(--color-text-secondary)',
                    fontFamily: 'var(--font-mono, monospace)', fontWeight: 600,
                  }}>
                    {monthLabel(idx)}: {formatCurrency(val)}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Source */}
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 6,
            background: 'var(--color-bg-elevated)', borderRadius: 8, padding: '8px 12px',
          }}>
            <Info size={13} style={{ color: 'var(--color-text-muted)', flexShrink: 0, marginTop: 1 }} />
            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
              {loan.source} Taxa implícita: {(loan.monthlyRate * 100).toFixed(3)}% a.m.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tabela do plano ─────────────────────────────────────────────────────────
function PlanTable({ rows }: { rows: PlanRow[] }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{
        width: '100%', borderCollapse: 'separate', borderSpacing: 0,
        fontSize: '0.8rem',
      }}>
        <thead>
          <tr>
            {['Mês', 'Sobra', 'Caixa início', 'Caixa disponível', 'Alvo', 'Quitação estimada',
              'Falta', 'Ação', 'Caixa fim', 'Economia acum.'].map((h, i) => (
              <th key={i} style={{
                padding: '10px 12px', textAlign: i <= 1 ? 'left' : 'right',
                background: 'var(--color-bg-elevated)',
                borderBottom: '1px solid var(--color-border-medium)',
                color: 'var(--color-text-muted)', fontWeight: 700,
                fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.07em',
                whiteSpace: 'nowrap',
                ...(i === 0 ? { borderRadius: '8px 0 0 0' } : {}),
                ...(i === 9 ? { borderRadius: '0 8px 0 0' } : {}),
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const isSettle = row.action.startsWith('QUITAR');
            const isCar    = row.action.startsWith('COMPRAR');
            const rowBg    = isSettle
              ? 'rgba(0,194,170,0.04)'
              : isCar
              ? 'rgba(59,130,246,0.04)'
              : 'transparent';

            return (
              <tr key={idx} style={{ background: rowBg }}>
                <td style={{ padding: '10px 12px', fontWeight: 700,
                  color: 'var(--color-text-primary)', whiteSpace: 'nowrap',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {row.month}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: row.surplus >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {formatCurrency(row.surplus)}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)', color: 'var(--color-text-secondary)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {formatCurrency(row.cashStart)}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)', color: 'var(--color-text-primary)',
                  fontWeight: 600, borderBottom: '1px solid var(--color-border)' }}>
                  {formatCurrency(row.cashBeforeDecision)}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  color: 'var(--color-text-secondary)', whiteSpace: 'nowrap',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {row.targetLoan}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: row.estimatedSettlement > 0 ? 'var(--color-expense)' : 'var(--color-text-muted)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {row.estimatedSettlement > 0 ? formatCurrency(row.estimatedSettlement) : '—'}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: row.shortfall > 0 ? 'var(--color-expense)' : 'var(--color-income)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {row.shortfall > 0 ? formatCurrency(row.shortfall) : '✓'}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  borderBottom: '1px solid var(--color-border)' }}>
                  <ActionBadge action={row.action} />
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)', fontWeight: 700,
                  color: row.cashEnd >= 4500 ? 'var(--color-text-primary)' : 'var(--color-expense)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {formatCurrency(row.cashEnd)}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: row.cumulativeSavings > 0 ? 'var(--color-income)' : 'var(--color-text-muted)',
                  borderBottom: '1px solid var(--color-border)' }}>
                  {row.cumulativeSavings > 0 ? formatCurrency(row.cumulativeSavings) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Timeline visual ─────────────────────────────────────────────────────────
function Timeline({ rows }: { rows: PlanRow[] }) {
  const milestones = rows.filter(r =>
    r.action.startsWith('QUITAR') || r.action.startsWith('COMPRAR')
  );

  if (milestones.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {milestones.map((r, i) => {
        const isSettle = r.action.startsWith('QUITAR');
        const color    = isSettle ? 'var(--color-income)' : '#60A5FA';
        const bg       = isSettle ? 'var(--color-income-bg)' : 'rgba(59,130,246,0.08)';
        const border   = isSettle ? 'var(--color-income-border)' : 'rgba(59,130,246,0.2)';
        const isLast   = i === milestones.length - 1;

        return (
          <div key={i} style={{ display: 'flex', gap: 12 }}>
            {/* Linha vertical + dot */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                background: bg, border: `2px solid ${color}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color,
              }}>
                {isSettle ? <Zap size={14} /> : <Car size={14} />}
              </div>
              {!isLast && (
                <div style={{ width: 2, flex: 1, minHeight: 24, background: 'var(--color-border)', margin: '4px 0' }} />
              )}
            </div>
            {/* Conteúdo */}
            <div style={{
              flex: 1, paddingBottom: isLast ? 0 : 20,
              background: bg, border: `1px solid ${border}`,
              borderRadius: 12, padding: '12px 16px', marginBottom: isLast ? 0 : 8,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <p style={{ margin: 0, fontWeight: 800, color, fontSize: '0.9rem' }}>
                    {r.action}
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                    {r.month}
                  </p>
                </div>
                {r.settlementPaid > 0 && (
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ margin: 0, fontFamily: 'var(--font-mono, monospace)',
                      fontWeight: 800, color, fontSize: '1rem' }}>
                      {formatCurrency(r.settlementPaid)}
                    </p>
                    {r.monthlySavings > 0 && (
                      <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--color-income)' }}>
                        economia: {formatCurrency(r.monthlySavings)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Painel de premissas (colapsável) ────────────────────────────────────────
function PremisesPanel({
  input, onChange, onReset,
}: {
  input   : SimulationInput;
  onChange: (name: string, value: number) => void;
  onReset : () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{
      background: 'var(--color-bg-card)', border: '1px solid var(--color-border-medium)',
      borderRadius: 16, overflow: 'hidden',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px', background: 'transparent', border: 'none',
          cursor: 'pointer', color: 'var(--color-text-primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Settings2 size={16} style={{ color: 'var(--color-accent-light)' }} />
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Ajustar premissas do plano</span>
        </div>
        <span style={{ color: 'var(--color-text-muted)' }}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {open && (
        <div style={{
          borderTop: '1px solid var(--color-border)', padding: '20px',
          display: 'flex', flexDirection: 'column', gap: 20,
        }}>
          {/* Financeiro */}
          <div>
            <p style={{ margin: '0 0 12px', fontSize: '0.75rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-accent-light)' }}>
              Finanças mensais
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
              <NumberInput label="Renda líquida" name="monthlyNetIncome" value={input.monthlyNetIncome}
                onChange={onChange} prefix="R$" step={100} />
              <NumberInput label="Despesa média" name="monthlyAvgExpense" value={input.monthlyAvgExpense}
                onChange={onChange} prefix="R$" step={100} />
              <NumberInput label="Colchão mínimo" name="cushion" value={input.cushion}
                onChange={onChange} prefix="R$" step={500} />
              <NumberInput label="Caixa atual" name="currentCash" value={input.currentCash}
                onChange={onChange} prefix="R$" step={500} />
              <NumberInput label="Renda extra/mês" name="extraIncome" value={input.extraIncome}
                onChange={onChange} prefix="R$" step={100} />
            </div>
          </div>

          {/* Carro */}
          <div>
            <p style={{ margin: '0 0 12px', fontSize: '0.75rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.08em', color: '#60A5FA' }}>
              Carro
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
              <NumberInput label="Valor do carro" name="carValue" value={input.carValue}
                onChange={onChange} prefix="R$" step={1000} />
              <NumberInput label="Entrada mínima" name="carMinDownPaymentPct" value={input.carMinDownPaymentPct}
                onChange={onChange} suffix="%" step={5} min={0} />
              <NumberInput label="Taxa financiamento" name="carFinancingRate" value={input.carFinancingRate}
                onChange={onChange} suffix="% a.m." step={0.1} min={0.1} />
              <NumberInput label="Prazo (meses)" name="carFinancingMonths" value={input.carFinancingMonths}
                onChange={onChange} step={12} min={12} />
              <NumberInput label="Mês mínimo (0 = Nov/26)" name="minMonthToBuyCar" value={input.minMonthToBuyCar}
                onChange={onChange} step={1} min={0} />
            </div>
          </div>

          {/* Aviso */}
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 8,
            background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)',
            borderRadius: 10, padding: '10px 14px',
          }}>
            <AlertTriangle size={14} style={{ color: '#F59E0B', flexShrink: 0, marginTop: 1 }} />
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
              Os valores de quitação são <strong>estimativas</strong> — sempre simule no app do banco antes de confirmar.
              As taxas implícitas foram calculadas a partir dos dados da tela de quitação em 02/11/2026.
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={onReset}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 18px', background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border-medium)', borderRadius: 99,
                color: 'var(--color-text-secondary)', fontSize: '0.8rem',
                cursor: 'pointer', fontWeight: 600,
              }}
            >
              <RefreshCw size={13} /> Restaurar padrões
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Página principal ────────────────────────────────────────────────────────
export function QuitacaoPage() {
  const [input, setInput] = useState<SimulationInput>(DEFAULT_INPUT);
  const [activeTab, setActiveTab] = useState<'timeline' | 'plano' | 'contratos'>('timeline');

  const handleChange = useCallback((name: string, value: number) => {
    setInput(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleReset = useCallback(() => setInput(DEFAULT_INPUT), []);

  const rows = useMemo(() => runSimulation(input), [input]);

  // KPIs resumo
  const totalSettlementPaid = rows.reduce((s, r) => s + r.settlementPaid, 0);
  const totalSavings        = rows[rows.length - 1]?.cumulativeSavings ?? 0;
  const bradescoRow  = rows.find(r => r.action.startsWith('QUITAR Bradesco'));
  const nubank2Row   = rows.find(r => r.action.startsWith('QUITAR Nubank #2'));
  const nubank1Row   = rows.find(r => r.action.startsWith('QUITAR Nubank #1'));
  const carRow       = rows.find(r => r.action.startsWith('COMPRAR'));
  const allDoneRow   = rows.find(r => r.action === 'Plano concluído');
  const carInstallment = useMemo(() =>
    calcPMT(
      input.carValue * (1 - input.carMinDownPaymentPct / 100),
      input.carFinancingRate / 100,
      input.carFinancingMonths,
    ),
  [input]);

  const totalDebt = LOAN_CONTRACTS.reduce((s, l) => s + l.settlementToday, 0);

  const tabs = [
    { id: 'timeline' as const, label: 'Linha do tempo' },
    { id: 'plano'    as const, label: 'Plano mensal' },
    { id: 'contratos'as const, label: 'Contratos' },
  ];

  return (
    <div className={styles.page}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Quitação Antecipada</h1>
          <p className={styles.subtitle}>
            Simulação de quitação dos empréstimos por antecipação de parcelas.
            Valores estimados — confirme sempre no app do banco.
          </p>
        </div>
      </header>

      {/* ── KPI grid ───────────────────────────────────────────────────── */}
      <div className={styles.kpiGrid}>
        <KpiCard
          label="Dívida total hoje"
          value={formatCurrency(totalDebt)}
          sub={`${LOAN_CONTRACTS.length} contratos`}
          color="var(--color-expense)"
          bg="var(--color-expense-bg)"
          border="var(--color-expense-border)"
          icon={<DollarSign size={16} />}
        />
        <KpiCard
          label="Total a quitar"
          value={formatCurrency(totalSettlementPaid)}
          sub="soma das quitações"
          color="#F59E0B"
          bg="rgba(245,158,11,0.08)"
          border="rgba(245,158,11,0.2)"
          icon={<Zap size={16} />}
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
          label="Plano concluído"
          value={allDoneRow?.month ?? '—'}
          sub={allDoneRow ? `índice ${allDoneRow.index} meses` : 'ajuste as premissas'}
          color="var(--color-accent-light)"
          bg="var(--color-accent-dim)"
          border="rgba(130,10,209,0.2)"
          icon={<Target size={16} />}
        />
      </div>

      {/* ── Milestones rápidos ─────────────────────────────────────────── */}
      <div className={styles.milestonesRow}>
        {[
          { label: 'Bradesco',   row: bradescoRow, color: '#F87171' },
          { label: 'Nubank #2',  row: nubank2Row,  color: '#A78BFA' },
          { label: 'Nubank #1',  row: nubank1Row,  color: '#818CF8' },
          { label: 'Carro',      row: carRow,      color: '#60A5FA' },
        ].map(m => (
          <div key={m.label} className={styles.milestoneCard}
            style={{ borderColor: m.row ? `${m.color}44` : 'var(--color-border)' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.08em',
              color: 'var(--color-text-muted)' }}>
              {m.label}
            </span>
            {m.row ? (
              <>
                <span style={{ fontWeight: 800, fontSize: '1rem', color: m.color }}>
                  {m.row.month}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)',
                  fontFamily: 'var(--font-mono, monospace)' }}>
                  {m.label !== 'Carro'
                    ? formatCurrency(m.row.settlementPaid)
                    : formatCurrency(m.row.carDownPayment) + ' entrada'}
                </span>
              </>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                —
              </span>
            )}
          </div>
        ))}

        {/* Parcela do financiamento estimada */}
        <div className={styles.milestoneCard}
          style={{ borderColor: 'rgba(59,130,246,0.25)' }}>
          <span style={{ fontSize: '0.68rem', fontWeight: 700,
            textTransform: 'uppercase', letterSpacing: '0.08em',
            color: 'var(--color-text-muted)' }}>
            Parcela carro est.
          </span>
          <span style={{ fontWeight: 800, fontSize: '1rem', color: '#60A5FA' }}>
            {formatCurrency(carInstallment)}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>
            {input.carFinancingMonths}x · {input.carFinancingRate}% a.m.
          </span>
        </div>
      </div>

      {/* ── Premissas ──────────────────────────────────────────────────── */}
      <PremisesPanel input={input} onChange={handleChange} onReset={handleReset} />

      {/* ── Conteúdo com abas ──────────────────────────────────────────── */}
      <div className={styles.tabsContainer}>
        <div className={styles.tabBar}>
          {tabs.map(t => (
            <button
              key={t.id}
              className={`${styles.tab} ${activeTab === t.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className={styles.tabContent}>
          {/* ─ Linha do tempo ─ */}
          {activeTab === 'timeline' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Progresso dos contratos */}
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: '0.85rem', fontWeight: 700,
                  color: 'var(--color-text-secondary)',
                  textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  Status dos contratos
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {LOAN_CONTRACTS.map(loan => {
                    const lastRow = rows[rows.length - 1];
                    const settled =
                      (loan.id === 'bradesco' && lastRow?.bradescoSettled) ||
                      (loan.id === 'nubank2'  && lastRow?.nubank2Settled)  ||
                      (loan.id === 'nubank1'  && lastRow?.nubank1Settled);
                    const sRow = rows.find(r =>
                      (loan.id === 'bradesco' && r.bradescoSettled && !rows[r.index - 1]?.bradescoSettled) ||
                      (loan.id === 'nubank2'  && r.nubank2Settled  && !rows[r.index - 1]?.nubank2Settled)  ||
                      (loan.id === 'nubank1'  && r.nubank1Settled  && !rows[r.index - 1]?.nubank1Settled)
                    );
                    const normalTotal = loan.remainingInstallments * loan.installmentAmount;
                    const paidSoFar   = settled ? (sRow?.settlementPaid ?? 0) : 0;
                    const progress    = settled ? 100 : 0;

                    return (
                      <div key={loan.id} style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '12px 16px',
                        background: 'var(--color-bg-card)',
                        border: `1px solid ${settled ? 'var(--color-income-border)' : 'var(--color-border-medium)'}`,
                        borderRadius: 12,
                      }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                          background: settled ? 'var(--color-income-bg)' : 'var(--color-bg-elevated)',
                          border: `2px solid ${settled ? 'var(--color-income)' : 'var(--color-border-medium)'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: settled ? 'var(--color-income)' : 'var(--color-text-muted)',
                          fontSize: '0.75rem', fontWeight: 800,
                        }}>
                          {settled ? '✓' : `#${loan.order}`}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.875rem',
                              color: 'var(--color-text-primary)' }}>
                              {loan.name}
                            </span>
                            <span style={{ fontSize: '0.75rem',
                              color: settled ? 'var(--color-income)' : 'var(--color-text-muted)',
                              fontWeight: 600 }}>
                              {settled ? `Quitado em ${sRow?.month}` : `Previsto: ${rows.find(r => r.targetLoan === loan.name && r.shortfall === 0 && !r.action.includes('QUITAR'))?.month ?? '—'}`}
                            </span>
                          </div>
                          <div style={{
                            height: 6, background: 'var(--color-bg-elevated)',
                            borderRadius: 3, overflow: 'hidden',
                          }}>
                            <div style={{
                              height: '100%', width: `${progress}%`,
                              background: settled ? 'var(--color-income)' : 'var(--color-accent)',
                              borderRadius: 3,
                              transition: 'width 0.5s ease',
                            }} />
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                            <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
                              Cotação: {formatCurrency(loan.settlementToday)}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)',
                              fontFamily: 'var(--font-mono, monospace)' }}>
                              Normal: {formatCurrency(normalTotal)}
                            </span>
                          </div>
                        </div>
                        <ChevronsRight size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <p style={{ margin: 0, fontFamily: 'var(--font-mono, monospace)',
                            fontWeight: 800, fontSize: '0.9rem',
                            color: settled ? 'var(--color-income)' : 'var(--color-expense)' }}>
                            {formatCurrency(paidSoFar || loan.settlementToday)}
                          </p>
                          <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
                            {settled ? 'pago' : 'a pagar'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Timeline de eventos */}
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: '0.85rem', fontWeight: 700,
                  color: 'var(--color-text-secondary)',
                  textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  Eventos do plano
                </h3>
                <Timeline rows={rows} />
              </div>

              {/* Aviso importante */}
              <div style={{
                display: 'flex', alignItems: 'flex-start', gap: 10,
                background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)',
                borderRadius: 12, padding: '14px 16px',
              }}>
                <AlertTriangle size={15} style={{ color: '#F59E0B', flexShrink: 0, marginTop: 1 }} />
                <div>
                  <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '0.82rem', color: '#F59E0B' }}>
                    Pontos de atenção
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.78rem',
                    color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
                    <li>O valor <strong>R$ 9.234,02</strong> do Bradesco pode ser saldo devedor, não cotação de quitação. Simule no app.</li>
                    <li>A Unidas era cobrada na fatura Nubank — a primeira fatura sem ela deve ficar em torno de R$ 1.200–1.400.</li>
                    <li>Só quite se <strong>caixa disponível − quitação ≥ colchão mínimo</strong>. Se o valor real for maior, aguarde o mês seguinte.</li>
                    <li>A taxa do financiamento do carro de {input.carFinancingRate}% a.m. é estimativa de mercado. Use a taxa real do CET da simulação bancária.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* ─ Plano mensal ─ */}
          {activeTab === 'plano' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8,
                fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(0,194,170,0.12)' }} />
                <span>Quitação</span>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(59,130,246,0.08)', marginLeft: 8 }} />
                <span>Compra do carro</span>
              </div>
              <PlanTable rows={rows} />
            </div>
          )}

          {/* ─ Contratos ─ */}
          {activeTab === 'contratos' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {LOAN_CONTRACTS.map(loan => (
                <ContractCard key={loan.id} loan={loan} rows={rows} />
              ))}

              {/* Resumo economia */}
              <div style={{
                background: 'var(--color-income-bg)', border: '1px solid var(--color-income-border)',
                borderRadius: 16, padding: '16px 20px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div>
                  <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.08em',
                    color: 'var(--color-income)' }}>
                    Economia total estimada
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                    vs pagar todas as parcelas normalmente
                  </p>
                </div>
                <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '1.5rem',
                  fontWeight: 900, color: 'var(--color-income)' }}>
                  {formatCurrency(totalSavings)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
