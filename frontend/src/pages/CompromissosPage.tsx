// ============================================================
// CompromissosPage — gerenciamento de dívidas e financiamentos
// ============================================================
import { useEffect, useState } from 'react';
import type { Commitment, CreateCommitmentInput } from '@/types/commitment';
import { commitmentService } from '@/services/commitmentService';
import { formatCurrency }    from '@/utils/format';
import {
  Plus, CheckCircle2, RotateCcw, Pencil, Trash2,
  X, Check, AlertCircle,
} from 'lucide-react';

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

  // Calcula total automaticamente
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
    if (!form.name)                     { setError('Informe o nome.'); return; }
    if (form.installment_amount <= 0)   { setError('Valor da parcela inválido.'); return; }
    if (form.total_installments <= 0)   { setError('Número de parcelas inválido.'); return; }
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
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(6px)', zIndex: 100, display: 'flex',
      alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: 'min(95vw, 600px)', background: 'var(--color-bg-modal)',
        border: '1px solid var(--color-border-medium)', borderRadius: 24,
        boxShadow: 'var(--shadow-modal)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '20px 24px', borderBottom: '1px solid var(--color-border)' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700,
            color: 'var(--color-text-primary)' }}>
            {initial ? 'Editar compromisso' : 'Novo compromisso'}
          </h2>
          <button onClick={onClose} style={{ ...inp, width: 34, height: 34, padding: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'transparent', border: 'none', color: 'var(--color-text-muted)',
            cursor: 'pointer', borderRadius: 10 }}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16,
          overflowY: 'auto' }}>

          {/* Nome */}
          <div>
            <label style={lbl}>Nome *</label>
            <input name="name" value={form.name} onChange={handleChange}
              placeholder="Ex: Empréstimo Caixa" style={inp} />
          </div>

          {/* Categoria */}
          <div>
            <label style={lbl}>Categoria</label>
            <select name="category" value={form.category} onChange={handleChange}
              style={{ ...inp, appearance: 'none', cursor: 'pointer' }}>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>

          {/* Grid: parcela + total */}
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

          {/* Total calculado */}
          {form.total_amount > 0 && (
            <div style={{ background: 'var(--color-accent-dim)', border: '1px solid rgba(130,10,209,0.2)',
              borderRadius: 10, padding: '10px 14px', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Valor total da dívida</span>
              <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-accent-light)',
                fontFamily: 'var(--font-mono, monospace)' }}>
                {formatCurrency(form.total_amount)}
              </span>
            </div>
          )}

          {/* Grid: pagas + data início */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label style={lbl}>Parcelas já pagas</label>
              <input name="paid_installments" type="number" min="0"
                value={form.paid_installments || 0} onChange={handleChange}
                style={inp} />
            </div>
            <div>
              <label style={lbl}>Data de início</label>
              <input name="start_date" type="date" value={form.start_date}
                onChange={handleChange} style={inp} />
            </div>
          </div>

          {/* Descrição */}
          <div>
            <label style={lbl}>Observações</label>
            <textarea name="description" value={form.description} onChange={handleChange}
              placeholder="Banco, condições, contato..." rows={2}
              style={{ ...inp, resize: 'vertical' as const }} />
          </div>

          {error && (
            <p style={{ fontSize: '0.78rem', color: 'var(--color-expense)',
              background: 'var(--color-expense-bg)', border: '1px solid var(--color-expense-border)',
              borderRadius: 8, padding: '8px 12px', margin: 0 }}>{error}</p>
          )}
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, padding: '16px 24px',
          borderTop: '1px solid var(--color-border)', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: 6,
            padding: '10px 18px', background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border-medium)', borderRadius: 50,
            color: 'var(--color-text-secondary)', fontSize: '0.82rem', cursor: 'pointer', fontWeight: 600 }}>
            <X size={14} /> Cancelar
          </button>
          <button onClick={handleSubmit} disabled={saving} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '10px 24px', background: 'var(--color-accent)', border: 'none',
            borderRadius: 50, color: '#fff', fontSize: '0.82rem', cursor: saving ? 'not-allowed' : 'pointer',
            fontWeight: 700, opacity: saving ? 0.6 : 1 }}>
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

  return (
    <div style={{
      background: 'var(--color-bg-card)',
      border: `1px solid ${isComplete ? 'var(--color-income-border)' : 'var(--color-border)'}`,
      borderRadius: 20,
      padding: 20,
      display: 'flex', flexDirection: 'column', gap: 14,
      transition: 'all 0.2s ease',
      opacity: isComplete ? 0.85 : 1,
    }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700,
              color: 'var(--color-text-primary)', overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</h3>
            <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 8px',
              borderRadius: 50, background: isComplete ? 'var(--color-income-bg)' : 'var(--color-accent-dim)',
              border: `1px solid ${isComplete ? 'var(--color-income-border)' : 'rgba(130,10,209,0.2)'}`,
              color: statusColor[item.status] }}>
              {isComplete ? '✓ Quitado' : item.category}
            </span>
          </div>
          {item.description && (
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem',
              color: 'var(--color-text-muted)', overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.description}</p>
          )}
        </div>
        {/* Ações */}
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button onClick={onEdit} title="Editar" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 30, height: 30, borderRadius: 8, border: 'none',
            background: 'transparent', color: 'var(--color-text-muted)',
            cursor: 'pointer', transition: 'all 0.15s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.07)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
            <Pencil size={13} />
          </button>
          <button onClick={onDelete} title="Excluir" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 30, height: 30, borderRadius: 8, border: 'none',
            background: 'transparent', color: 'var(--color-text-muted)',
            cursor: 'pointer', transition: 'all 0.15s' }}
            onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.background = 'var(--color-expense-bg)'; el.style.color = 'var(--color-expense)'; }}
            onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.background = 'transparent'; el.style.color = 'var(--color-text-muted)'; }}>
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Valores */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {[
          { label: 'Parcela',   value: formatCurrency(item.installment_amount), color: 'var(--color-text-primary)' },
          { label: 'Restante',  value: formatCurrency(remaining(item)),          color: rem > 0 ? 'var(--color-expense)' : 'var(--color-income)' },
          { label: 'Total',     value: formatCurrency(item.total_amount),        color: 'var(--color-text-secondary)' },
        ].map(kpi => (
          <div key={kpi.label} style={{ background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--color-border)', borderRadius: 10, padding: '8px 10px' }}>
            <p style={{ margin: 0, fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>{kpi.label}</p>
            <p style={{ margin: '3px 0 0', fontSize: '0.85rem', fontWeight: 700,
              color: kpi.color, fontFamily: 'var(--font-mono, monospace)' }}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Barra de progresso */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between',
          fontSize: '0.72rem', color: 'var(--color-text-muted)', marginBottom: 6 }}>
          <span style={{ fontWeight: 600, color }}>
            {item.paid_installments} de {item.total_installments} parcelas pagas
          </span>
          <span style={{ fontWeight: 700, color }}>{progress}%</span>
        </div>
        <div style={{ height: 10, borderRadius: 50, background: 'rgba(255,255,255,0.06)',
          overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progress}%`, borderRadius: 50,
            background: color, transition: 'width 0.4s cubic-bezier(0.4,0,0.2,1)',
            boxShadow: progress > 0 ? `0 0 8px ${color}60` : 'none' }} />
        </div>
        {!isComplete && (
          <p style={{ margin: '5px 0 0', fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
            {rem} parcela{rem !== 1 ? 's' : ''} restante{rem !== 1 ? 's' : ''}
            {' · '}restam {formatCurrency(remaining(item))}
          </p>
        )}
      </div>

      {/* Botões de ação */}
      {!isComplete && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onPay} style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 6, padding: '10px', background: 'var(--color-accent)',
            border: 'none', borderRadius: 12, color: '#fff', fontWeight: 700,
            fontSize: '0.85rem', cursor: 'pointer', boxShadow: 'var(--shadow-accent)',
            transition: 'all 0.15s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.filter = 'brightness(1.1)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.filter = 'none'; }}>
            <CheckCircle2 size={16} /> Pagar parcela
          </button>
          {item.paid_installments > 0 && (
            <button onClick={onUndo} title="Desfazer último pagamento" style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 42, height: 42, background: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border-medium)', borderRadius: 12,
              color: 'var(--color-text-muted)', cursor: 'pointer', transition: 'all 0.15s' }}
              onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = '#F59E0B'; el.style.color = '#F59E0B'; }}
              onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'var(--color-border-medium)'; el.style.color = 'var(--color-text-muted)'; }}>
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      )}

      {isComplete && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 8, padding: '10px', background: 'var(--color-income-bg)',
          border: '1px solid var(--color-income-border)', borderRadius: 12 }}>
          <CheckCircle2 size={16} style={{ color: 'var(--color-income)' }} />
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-income)' }}>
            Dívida quitada!
          </span>
        </div>
      )}
    </div>
  );
}

// ---- Página principal ----
export function CompromissosPage() {
  const [items, setItems]       = useState<Commitment[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing]   = useState<Commitment | null>(null);
  const [filter, setFilter]     = useState<'all' | 'active' | 'completed'>('all');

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
  const totalDebt     = items.filter(i => i.status === 'active').reduce((s, i) => s + (i.total_installments - i.paid_installments) * i.installment_amount, 0);
  const monthlyBurden = items.filter(i => i.status === 'active').reduce((s, i) => s + i.installment_amount, 0);
  const activeCount   = items.filter(i => i.status === 'active').length;
  const doneCount     = items.filter(i => i.status === 'completed').length;

  const tabBtn = (key: typeof filter, label: string) => (
    <button key={key} onClick={() => setFilter(key)} style={{
      flex: 1, padding: '7px', borderRadius: 50, fontSize: '0.78rem', fontWeight: 600,
      cursor: 'pointer', border: '1px solid transparent', textAlign: 'center' as const,
      background: filter === key ? 'var(--color-accent)' : 'transparent',
      color    : filter === key ? '#fff' : 'var(--color-text-muted)',
      boxShadow: filter === key ? 'var(--shadow-accent)' : 'none',
      transition: 'all 0.15s',
    }}>{label}</button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1,
      gap: 24, padding: 32, width: '100%', color: 'var(--color-text-primary)' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start',
        justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.03em',
            color: 'var(--color-text-primary)', margin: 0 }}>Compromissos</h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
            Dívidas, financiamentos e parcelamentos de longo prazo
          </p>
        </div>
        <button onClick={() => { setEditing(null); setModal('create'); }} style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px',
          background: 'var(--color-accent)', border: 'none', borderRadius: 50,
          color: '#fff', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
          boxShadow: 'var(--shadow-accent)' }}>
          <Plus size={16} /> Novo compromisso
        </button>
      </div>

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 14 }}>
        {[
          { label: 'Dívida total',      value: formatCurrency(totalDebt),     color: 'var(--color-expense)',       bg: 'var(--color-expense-bg)',  border: 'var(--color-expense-border)' },
          { label: 'Custo mensal',       value: formatCurrency(monthlyBurden), color: '#F59E0B',                   bg: 'rgba(245,158,11,0.08)',    border: 'rgba(245,158,11,0.2)' },
          { label: 'Em andamento',       value: String(activeCount),           color: 'var(--color-accent-light)',  bg: 'var(--color-accent-dim)',  border: 'rgba(130,10,209,0.2)' },
          { label: 'Quitados',           value: String(doneCount),             color: 'var(--color-income)',        bg: 'var(--color-income-bg)',   border: 'var(--color-income-border)' },
        ].map(kpi => (
          <div key={kpi.label} style={{ background: kpi.bg, border: `1px solid ${kpi.border}`,
            borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p style={{ margin: 0, fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.08em', color: 'var(--color-text-muted)' }}>{kpi.label}</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: kpi.color,
              fontFamily: 'var(--font-mono, monospace)', letterSpacing: '-0.02em' }}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 3, background: 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border)', borderRadius: 50, padding: 3, maxWidth: 340 }}>
        {tabBtn('all',       `Todos (${items.length})`)}
        {tabBtn('active',    `Em aberto (${activeCount})`)}
        {tabBtn('completed', `Quitados (${doneCount})`)}
      </div>

      {/* Lista */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))', gap: 16 }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 260, borderRadius: 20,
              animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 12, padding: '64px 0', color: 'var(--color-text-muted)' }}>
          <AlertCircle size={36} style={{ opacity: 0.4 }} />
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            {filter === 'all' ? 'Nenhum compromisso cadastrado.' : 'Nenhum compromisso nesta categoria.'}
          </p>
          {filter === 'all' && (
            <button onClick={() => { setEditing(null); setModal('create'); }}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 18px',
                background: 'var(--color-accent-dim)', border: '1px solid rgba(130,10,209,0.3)',
                borderRadius: 50, color: 'var(--color-accent-light)', fontSize: '0.82rem',
                fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={14} /> Criar primeiro compromisso
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))', gap: 16 }}>
          {displayed.map(item => (
            <CommitmentCard
              key={item.id}
              item={item}
              onPay={() => handlePay(item.id)}
              onUndo={() => handleUndo(item.id)}
              onEdit={() => { setEditing(item); setModal('edit'); }}
              onDelete={() => handleDelete(item.id, item.name)}
            />
          ))}
        </div>
      )}

      {/* Modal */}
      {modal && (
        <CommitmentModal
          initial={modal === 'edit' ? editing : null}
          onSave={handleSave}
          onClose={() => { setModal(null); setEditing(null); }}
        />
      )}
    </div>
  );
}
