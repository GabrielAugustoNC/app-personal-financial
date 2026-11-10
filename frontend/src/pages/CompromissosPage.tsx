// ============================================================
// CompromissosPage — gerenciamento de dívidas e financiamentos
// ============================================================
import { useEffect, useState } from 'react';
import type { Commitment, CreateCommitmentInput } from '@/types/commitment';
import { commitmentService } from '@/services/commitmentService';
import { formatCurrency }    from '@/utils/format';
import {
  Plus, CheckCircle2, RotateCcw, Pencil, Trash2,
  X, Check, AlertCircle, AlertTriangle, Clock,
  TrendingDown, Wallet, Landmark, Award,
} from 'lucide-react';
import styles from './CompromissosPage.module.scss';

// ---- Helpers ----
const pct = (c: Commitment) =>
  c.total_installments > 0
    ? Math.round((c.paid_installments / c.total_installments) * 100)
    : 0;

const remaining = (c: Commitment) =>
  (c.total_installments - c.paid_installments) * c.installment_amount;

const statusColor: Record<string, string> = {
  active   : 'var(--color-accent-light)',
  completed: 'var(--color-income)',
  cancelled: 'var(--color-text-muted)',
};

const progressColor = (p: number) => {
  if (p >= 100) return 'var(--color-income)';
  if (p >= 60)  return 'var(--color-accent-light)';
  if (p >= 30)  return '#F59E0B';
  return 'var(--color-expense)';
};

// ---- Utilitários de vencimento ----
function calcNextDue(c: Commitment): Date {
  const start     = new Date(c.start_date);
  const daysAdded = c.paid_installments * 30;
  return new Date(start.getTime() + daysAdded * 86400000);
}

function daysUntilDue(c: Commitment): number {
  const due   = calcNextDue(c);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
}

// ---- Modal de cadastro/edição ----
const EMPTY: CreateCommitmentInput = {
  name: '', description: '', category: 'Empréstimos',
  total_amount: 0, installment_amount: 0,
  total_installments: 0, paid_installments: 0,
  start_date: new Date().toISOString().substring(0, 10),
};

function CommitmentModal({
  initial, onSave, onClose,
}: {
  initial?: Commitment | null;
  onSave  : (input: CreateCommitmentInput) => Promise<void>;
  onClose : () => void;
}) {
  const [form, setForm]     = useState<CreateCommitmentInput>(
    initial
      ? {
          name              : initial.name,
          description       : initial.description,
          category          : initial.category,
          total_amount      : initial.total_amount,
          installment_amount: initial.installment_amount,
          total_installments: initial.total_installments,
          paid_installments : initial.paid_installments,
          start_date        : initial.start_date?.substring(0, 10) ?? EMPTY.start_date,
        }
      : { ...EMPTY }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value, type } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  }

  function handleInstallmentChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = Number(e.target.value);
    setForm(prev => ({
      ...prev,
      installment_amount: val,
      total_amount: prev.total_installments > 0
        ? Math.round(val * prev.total_installments * 100) / 100
        : prev.total_amount,
    }));
  }

  function handleTotalInstChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = Number(e.target.value);
    setForm(prev => ({
      ...prev,
      total_installments: val,
      total_amount: prev.installment_amount > 0
        ? Math.round(prev.installment_amount * val * 100) / 100
        : prev.total_amount,
    }));
  }

  async function handleSubmit() {
    if (!form.name)                   { setError('Informe o nome.'); return; }
    if (form.installment_amount <= 0) { setError('Valor da parcela inválido.'); return; }
    if (form.total_installments <= 0) { setError('Número de parcelas inválido.'); return; }
    if (form.paid_installments < 0 || form.paid_installments > form.total_installments) {
      setError('Parcelas pagas inválido.'); return;
    }
    setSaving(true); setError(null);
    try { await onSave(form); onClose(); }
    catch { setError('Erro ao salvar.'); }
    finally { setSaving(false); }
  }

  const inp: React.CSSProperties = {
    width: '100%', padding: '10px 14px',
    background: 'var(--color-bg-input)',
    border: '1.5px solid var(--color-border-medium)',
    borderRadius: 10, color: 'var(--color-text-primary)',
    fontSize: '0.875rem', outline: 'none',
  };
  const lbl: React.CSSProperties = {
    fontSize: '0.68rem', fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.08em',
    color: 'var(--color-text-muted)', marginBottom: 4, display: 'block',
  };

  const categories = [
    'Empréstimos','Financiamento Veículo','Financiamento Imóvel',
    'Cartão de Crédito','Consórcio','Outros',
  ];

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(6px)', zIndex: 100, display: 'flex',
      alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        width: 'min(95vw, 600px)', background: 'var(--color-bg-modal)',
        border: '1px solid var(--color-border-medium)', borderRadius: 24,
        boxShadow: 'var(--shadow-modal)', display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '20px 24px', borderBottom: '1px solid var(--color-border)',
        }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {initial ? 'Editar compromisso' : 'Novo compromisso'}
          </h2>
          <button onClick={onClose} style={{
            width: 34, height: 34, padding: 0, display: 'flex', alignItems: 'center',
            justifyContent: 'center', background: 'transparent', border: 'none',
            color: 'var(--color-text-muted)', cursor: 'pointer', borderRadius: 10,
          }}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
          <div>
            <label style={lbl}>Nome *</label>
            <input name="name" value={form.name} onChange={handleChange}
              placeholder="Ex: Empréstimo Caixa" style={inp} />
          </div>
          <div>
            <label style={lbl}>Categoria</label>
            <select name="category" value={form.category} onChange={handleChange}
              style={{ ...inp, appearance: 'none', cursor: 'pointer' }}>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={lbl}>Valor da parcela (R$) *</label>
              <input name="installment_amount" type="number" min="0" step="0.01"
                value={form.installment_amount || ''} onChange={handleInstallmentChange}
                placeholder="0,00" style={inp} />
            </div>
            <div>
              <label style={lbl}>Número de parcelas *</label>
              <input name="total_installments" type="number" min="1"
                value={form.total_installments || ''} onChange={handleTotalInstChange}
                placeholder="Ex: 36" style={inp} />
            </div>
          </div>
          {form.total_amount > 0 && (
            <div style={{
              background: 'var(--color-accent-dim)', border: '1px solid var(--color-border-active)',
              borderRadius: 10, padding: '10px 14px', display: 'flex', justifyContent: 'space-between',
            }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Valor total da dívida</span>
              <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-accent-light)', fontFamily: 'var(--font-mono, monospace)' }}>
                {formatCurrency(form.total_amount)}
              </span>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label style={lbl}>Parcelas já pagas</label>
              <input name="paid_installments" type="number" min="0"
                value={form.paid_installments || 0} onChange={handleChange} style={inp} />
            </div>
            <div>
              <label style={lbl}>Data de início</label>
              <input name="start_date" type="date" value={form.start_date}
                onChange={handleChange} style={inp} />
            </div>
          </div>
          <div>
            <label style={lbl}>Observações</label>
            <textarea name="description" value={form.description} onChange={handleChange}
              placeholder="Banco, condições, contato..." rows={2}
              style={{ ...inp, resize: 'vertical' as const }} />
          </div>
          {error && (
            <p style={{
              fontSize: '0.78rem', color: 'var(--color-expense)',
              background: 'var(--color-expense-bg)', border: '1px solid var(--color-expense-border)',
              borderRadius: 8, padding: '8px 12px', margin: 0,
            }}>{error}</p>
          )}
        </div>

        {/* Footer */}
        <div style={{
          display: 'flex', gap: 10, padding: '16px 24px',
          borderTop: '1px solid var(--color-border)', justifyContent: 'flex-end',
        }}>
          <button onClick={onClose} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px',
            background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-medium)',
            borderRadius: 50, color: 'var(--color-text-secondary)', fontSize: '0.82rem',
            cursor: 'pointer', fontWeight: 600,
          }}>
            <X size={14} /> Cancelar
          </button>
          <button onClick={handleSubmit} disabled={saving} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px',
            background: 'var(--color-accent)', border: 'none', borderRadius: 50,
            color: '#fff', fontSize: '0.82rem', cursor: saving ? 'not-allowed' : 'pointer',
            fontWeight: 700, opacity: saving ? 0.6 : 1,
          }}>
            <Check size={14} /> {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Card de compromisso ----
function CommitmentCard({
  item, onPay, onUndo, onEdit, onDelete,
}: {
  item    : Commitment;
  onPay   : () => void;
  onUndo  : () => void;
  onEdit  : () => void;
  onDelete: () => void;
}) {
  const progress   = pct(item);
  const isComplete = item.status === 'completed';
  const color      = progressColor(progress);
  const rem        = item.total_installments - item.paid_installments;
  const days       = daysUntilDue(item);
  const isUrgent   = !isComplete && days <= 7;

  return (
    <div className={`${styles.card} ${isComplete ? styles.cardComplete : ''}`}>

      {/* Faixa lateral colorida */}
      <div
        className={styles.cardAccent}
        style={{ background: isComplete ? 'var(--color-income)' : color }}
      />

      {/* Header: nome + badge + ações */}
      <div className={styles.cardHeader}>
        <div className={styles.cardTitleGroup}>
          <div className={styles.cardNameRow}>
            <h3 className={styles.cardName}>{item.name}</h3>
            <span
              className={styles.cardBadge}
              style={{
                background: isComplete ? 'var(--color-income-bg)' : 'var(--color-accent-dim)',
                border    : `1px solid ${isComplete ? 'var(--color-income-border)' : 'var(--color-border-active)'}`,
                color     : statusColor[item.status],
              }}
            >
              {isComplete ? '✓ Quitado' : item.category}
            </span>
          </div>
          {item.description && (
            <p className={styles.cardDesc}>{item.description}</p>
          )}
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

      {/* Métricas: parcela / restante / total */}
      <div className={styles.cardMetrics}>
        {[
          { label: 'Parcela',  value: formatCurrency(item.installment_amount), color: 'var(--color-text-primary)' },
          { label: 'Restante', value: formatCurrency(remaining(item)),          color: rem > 0 ? 'var(--color-expense)' : 'var(--color-income)' },
          { label: 'Total',    value: formatCurrency(item.total_amount),        color: 'var(--color-text-secondary)' },
        ].map(kpi => (
          <div key={kpi.label} className={styles.metricBox}>
            <p className={styles.metricLabel}>{kpi.label}</p>
            <p className={styles.metricValue} style={{ color: kpi.color }}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Barra de progresso */}
      <div className={styles.cardProgress}>
        <div className={styles.progressHeader}>
          <span style={{ color }}>
            {item.paid_installments} de {item.total_installments} parcelas pagas
          </span>
          <span className={styles.progressPct} style={{ color }}>{progress}%</span>
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{
              width     : `${progress}%`,
              background: color,
              boxShadow : progress > 0 ? `0 0 8px ${color}55` : 'none',
            }}
          />
        </div>
        {!isComplete && (
          <p className={styles.progressSub}>
            {rem} parcela{rem !== 1 ? 's' : ''} restante{rem !== 1 ? 's' : ''}
            {' · '}restam {formatCurrency(remaining(item))}
          </p>
        )}
      </div>

      {/* Próximo vencimento */}
      {!isComplete && (
        <div className={`${styles.nextDue} ${isUrgent ? styles.urgent : ''}`}>
          {isUrgent ? <AlertTriangle size={14} /> : <Clock size={14} />}
          <span>
            {days === 0
              ? 'Vence hoje'
              : days < 0
                ? `Vencido há ${Math.abs(days)} dia${Math.abs(days) !== 1 ? 's' : ''}`
                : `Vence em ${days} dia${days !== 1 ? 's' : ''}`}
          </span>
        </div>
      )}

      {/* Ações */}
      {!isComplete ? (
        <div className={styles.cardFooter}>
          <button onClick={onPay} className={styles.payBtn}>
            <CheckCircle2 size={16} /> Pagar parcela
          </button>
          {item.paid_installments > 0 && (
            <button onClick={onUndo} title="Desfazer último pagamento" className={styles.undoBtn}>
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      ) : (
        <div className={styles.completeBanner}>
          <CheckCircle2 size={16} />
          <span>Dívida quitada!</span>
        </div>
      )}
    </div>
  );
}

// ---- Página principal ----
export function CompromissosPage() {
  const [items, setItems]     = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Commitment | null>(null);
  const [filter, setFilter]   = useState<'all' | 'active' | 'completed'>('all');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try { setItems(await commitmentService.getAll()); }
    finally { setLoading(false); }
  }

  async function handleSave(input: CreateCommitmentInput) {
    if (editing) await commitmentService.update(editing.id, input);
    else         await commitmentService.create(input);
    await load();
  }

  async function handlePay(id: string) {
    const updated = await commitmentService.pay(id);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
  }

  async function handleUndo(id: string) {
    const updated = await commitmentService.undo(id);
    setItems(prev => prev.map(i => i.id === id ? updated : i));
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Excluir "${name}"?`)) return;
    await commitmentService.delete(id);
    setItems(prev => prev.filter(i => i.id !== id));
  }

  const displayed = items.filter(i =>
    filter === 'all'       ? true :
    filter === 'active'    ? i.status === 'active' :
    i.status === 'completed'
  );

  // KPIs
  const active        = items.filter(i => i.status === 'active');
  const totalDebt     = active.reduce((s, i) => s + remaining(i), 0);
  const monthlyBurden = active.reduce((s, i) => s + i.installment_amount, 0);
  const activeCount   = active.length;
  const doneCount     = items.filter(i => i.status === 'completed').length;
  const urgentCount   = active.filter(i => daysUntilDue(i) <= 7).length;

  return (
    <div className={styles.page}>

      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Landmark size={22} style={{ color: '#F87171', flexShrink: 0 }} />
            Compromissos
          </h1>
          <p className={styles.subtitle}>Dívidas, financiamentos e parcelamentos de longo prazo</p>
          {urgentCount > 0 && (
            <div className={styles.alertBanner}>
              <AlertTriangle size={14} />
              {urgentCount} compromisso{urgentCount > 1 ? 's' : ''} vencendo nos próximos 7 dias
            </div>
          )}
        </div>
        <button className={styles.newBtn} onClick={() => { setEditing(null); setModal('create'); }}>
          <Plus size={16} /> Novo compromisso
        </button>
      </header>

      {/* KPI cards */}
      <div className={styles.kpiGrid}>
        {[
          {
            label : 'Dívida total',
            value : formatCurrency(totalDebt),
            sub   : `${activeCount} compromisso${activeCount !== 1 ? 's' : ''} ativo${activeCount !== 1 ? 's' : ''}`,
            color : 'var(--color-expense)',
            bg    : 'var(--color-expense-bg)',
            border: 'var(--color-expense-border)',
            icon  : <TrendingDown size={15} />,
          },
          {
            label : 'Custo mensal',
            value : formatCurrency(monthlyBurden),
            sub   : 'soma das parcelas ativas',
            color : '#F59E0B',
            bg    : 'rgba(245,158,11,0.08)',
            border: 'rgba(245,158,11,0.2)',
            icon  : <Wallet size={15} />,
          },
          {
            label : 'Em andamento',
            value : String(activeCount),
            sub   : urgentCount > 0 ? `${urgentCount} vencendo em breve` : 'sem vencimentos próximos',
            color : 'var(--color-accent-light)',
            bg    : 'var(--color-accent-dim)',
            border: 'var(--color-border-active)',
            icon  : <Landmark size={15} />,
          },
          {
            label : 'Quitados',
            value : String(doneCount),
            sub   : doneCount > 0 ? 'parabéns pelo progresso!' : 'continue assim',
            color : 'var(--color-income)',
            bg    : 'var(--color-income-bg)',
            border: 'var(--color-income-border)',
            icon  : <Award size={15} />,
          },
        ].map(kpi => (
          <div
            key={kpi.label}
            className={styles.kpiCard}
            style={{ background: kpi.bg, border: `1px solid ${kpi.border}` }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <p className={styles.kpiLabel}>{kpi.label}</p>
              <span style={{ color: kpi.color, opacity: 0.7 }}>{kpi.icon}</span>
            </div>
            <p className={styles.kpiValue} style={{ color: kpi.color }}>{kpi.value}</p>
            <p className={styles.kpiSub}>{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div className={styles.tabs}>
        {(['all', 'active', 'completed'] as const).map(key => {
          const label =
            key === 'all'       ? `Todos (${items.length})` :
            key === 'active'    ? `Em aberto (${activeCount})` :
                                  `Quitados (${doneCount})`;
          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`${styles.tabBtn} ${filter === key ? styles.tabActive : ''}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Lista */}
      {loading ? (
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 300, borderRadius: 24, animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className={styles.emptyState}>
          <AlertCircle size={40} style={{ opacity: 0.3 }} />
          <p className={styles.emptyText}>
            {filter === 'all' ? 'Nenhum compromisso cadastrado.' : 'Nenhum compromisso nesta categoria.'}
          </p>
          {filter === 'all' && (
            <button className={styles.emptyBtn} onClick={() => { setEditing(null); setModal('create'); }}>
              <Plus size={14} /> Criar primeiro compromisso
            </button>
          )}
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {displayed.map(item => (
            <CommitmentCard
              key={item.id}
              item={item}
              onPay   ={() => handlePay(item.id)}
              onUndo  ={() => handleUndo(item.id)}
              onEdit  ={() => { setEditing(item); setModal('edit'); }}
              onDelete={() => handleDelete(item.id, item.name)}
            />
          ))}
        </div>
      )}

      {/* Modal */}
      {modal && (
        <CommitmentModal
          initial={modal === 'edit' ? editing : null}
          onSave ={handleSave}
          onClose={() => { setModal(null); setEditing(null); }}
        />
      )}
    </div>
  );
}
