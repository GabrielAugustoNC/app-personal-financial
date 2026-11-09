import { useState } from 'react';
import { useGoals }      from '@/hooks/useGoals';
import { useCategories } from '@/hooks/useCategories';
import { formatCurrency } from '@/utils/format';
import styles from './GoalProgress.module.scss';
import { Plus, Check, X, AlertTriangle, Pencil } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  ok      : '#10B981',
  warning : '#F59E0B',
  exceeded: '#FF5C4D',
};

// CircularProgress -- anel de progresso em SVG puro, leve o suficiente
// para renderizar varias instancias por card sem custo de bibliotecas
// de grafico. Mesma linguagem visual do RadialBarChart usado em
// "Taxa de poupanca", criando coesao entre os cards do dashboard.
//
// Quando a meta esta dentro do limite, exibe o percentual usado (ex: "87%").
// Quando excedida, o anel fica cheio e o texto mostra apenas o excedente
// como "+X%" para deixar claro que o limite foi ultrapassado.
function CircularProgress({ percentage, status, color, size = 72 }: {
  percentage: number;
  status    : string;
  color     : string;
  size?     : number;
}) {
  const strokeWidth   = 7;
  const radius        = (size - strokeWidth) / 2;
  const circumference  = 2 * Math.PI * radius;
  const clamped        = Math.min(100, Math.max(0, percentage));
  const offset         = circumference - (clamped / 100) * circumference;

  // Se excedido, mostra apenas o quanto ultrapassou (ex: "+6%").
  // Caso contrario, mostra o percentual utilizado normalmente.
  const isExceeded = status === 'exceeded' || status === 'warning';
  const label = isExceeded
    ? `+${Math.round(percentage - 100)}%`
    : `${Math.round(percentage)}%`;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={styles.ring}>
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke="var(--color-bg-elevated)" strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className={styles.ringFill}
      />
      <text
        x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
        fontSize="14" fontWeight="800" fill={color}
      >
        {label}
      </text>
    </svg>
  );
}

// GoalProgressPanel -- grade de mini-cards com progresso circular por
// categoria, mais um card especial para adicionar nova meta. Pensado
// para se integrar visualmente ao restante do dashboard de Analytics.
export function GoalProgressPanel() {
  const { goals, isLoading, upsert, remove } = useGoals();
  const { expenseCategories }                = useCategories();

  const [formOpen, setFormOpen]   = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory]   = useState<string>('');
  const [limitVal, setLimitVal]   = useState<string>('');
  const [saving, setSaving]       = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Abre o formulario pre-preenchido para editar uma meta existente.
  // A categoria fica travada -- alterar a categoria criaria uma meta
  // separada (upsert no backend e por user+categoria), entao a edicao
  // aqui se limita ao valor do limite mensal.
  function openEdit(goalId: string, goalCategory: string, currentLimit: number): void {
    setEditingId(goalId);
    setCategory(goalCategory);
    setLimitVal(String(currentLimit));
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm(): void {
    setFormOpen(false);
    setEditingId(null);
    setCategory('');
    setLimitVal('');
    setFormError(null);
  }

  async function handleSave(): Promise<void> {
    const parsed = parseFloat(limitVal.replace(',', '.'));
    if (!category)                    { setFormError('Selecione uma categoria.'); return; }
    if (isNaN(parsed) || parsed <= 0) { setFormError('Informe um valor maior que zero.'); return; }

    setSaving(true);
    setFormError(null);
    try {
      await upsert({ category, limit_amount: parsed });
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  const categoriesWithoutGoal = expenseCategories.filter(
    c => !goals.some(g => g.category === c)
  );

  if (isLoading) {
    return (
      <div className={styles.grid}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`skeleton ${styles.skeletonCard}`}
            style={{ animationDelay: `${i * 0.07}s` }} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      {goals.map(goal => {
        const color = STATUS_COLOR[goal.status];

        return (
          <div key={goal.id} className={`${styles.goalCard} ${styles[goal.status]}`}>
            <div className={styles.cardActions}>
              <button
                className={styles.editBtn}
                onClick={() => openEdit(goal.id, goal.category, goal.limit_amount)}
                title="Editar meta"
              >
                <Pencil size={11} />
              </button>
              <button
                className={styles.removeBtn}
                onClick={() => remove(goal.id)}
                title="Remover meta"
              >
                <X size={12} />
              </button>
            </div>

            <CircularProgress percentage={goal.percentage} status={goal.status} color={color} />

            <span className={styles.goalCategory}>{goal.category}</span>

            <span className={`${styles.goalValues} mono`}>
              {formatCurrency(goal.spent_amount)}
              <span className={styles.goalValuesSep}> / </span>
              {formatCurrency(goal.limit_amount)}
            </span>

            {goal.status === 'exceeded' && (
              <span className={styles.goalBadge}>
                <AlertTriangle size={10} /> +{Math.round(goal.percentage - 100)}% excedido
              </span>
            )}
            {goal.status === 'warning' && (
              <span className={`${styles.goalBadge} ${styles.goalBadgeWarning}`}>
                <AlertTriangle size={10} /> +{Math.round(goal.percentage - 100)}% excedido
              </span>
            )}
            {goal.status === 'ok' && (
              <span className={styles.goalRemaining}>
                {formatCurrency(goal.remaining)} restante
              </span>
            )}
          </div>
        );
      })}

      {/* Card especial -- adicionar ou editar meta */}
      {formOpen ? (
        <div className={styles.formCard}>
          <span className={styles.formTitle}>
            {editingId ? 'Editar meta' : 'Nova meta'}
          </span>

          {editingId ? (
            // Na edicao a categoria fica travada -- mudar a categoria
            // criaria uma meta separada (upsert e por user+categoria).
            <span className={styles.formCategoryLocked}>{category}</span>
          ) : (
            <select
              className={styles.formSelect}
              value={category}
              onChange={e => setCategory(e.target.value)}
              autoFocus
            >
              <option value="">Categoria...</option>
              {categoriesWithoutGoal.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}

          <div className={styles.formAmountRow}>
            <span className={styles.formPrefix}>R$</span>
            <input
              type="number"
              className={`${styles.formInput} mono`}
              placeholder="Limite mensal"
              value={limitVal}
              onChange={e => setLimitVal(e.target.value)}
              min="0.01" step="0.01"
              autoFocus={!!editingId}
            />
          </div>

          {formError && <p className={styles.formError}>{formError}</p>}

          <div className={styles.formActions}>
            <button className={styles.cancelBtn} onClick={closeForm}>
              <X size={12} />
            </button>
            <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
              <Check size={12} /> {saving ? '...' : 'Salvar'}
            </button>
          </div>
        </div>
      ) : (
        <button className={styles.addCard} onClick={() => { setEditingId(null); setFormOpen(true); }}>
          <span className={styles.addIcon}><Plus size={18} /></span>
          <span className={styles.addLabel}>Nova meta</span>
        </button>
      )}

      {goals.length === 0 && !formOpen && (
        <p className={styles.emptyHint}>
          Defina limites mensais por categoria para acompanhar seus gastos aqui.
        </p>
      )}
    </div>
  );
}
