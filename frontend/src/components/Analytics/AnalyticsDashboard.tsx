import { useEffect, useState } from 'react';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useMascotPublish } from '@/contexts/MascotContext';
import type {
  AttentionPoint,
  BalanceProjection,
  TransactionComparison,
} from '@/types/analytics';
import { formatCurrency } from '@/utils/format';
import styles from './AnalyticsDashboard.module.scss';
import { CategoryOverview }  from './CategoryOverview';
import { GoalProgressPanel } from './GoalProgress';
import { MonthSelector }         from '@/components/MonthSelector/MonthSelector';
import type { MonthSelection }   from '@/types/wallet';
import { useTransactions }       from '@/hooks/useTransactions';
import {
  getDefaultMonthSelection,
  filterByMonthSelection,
} from '@/utils/financialCalculations';
import type { Transaction } from '@/types/index';
import { generatePDFReport }    from '@/utils/reportGenerator';
import { PERIOD_OPTIONS } from '@/types/wallet';
import { AnalyticsKpiStrip } from './AnalyticsKpiStrip';
import { TopItemsList }      from './TopItemsList';
import type { TopItem }      from './TopItemsList';
import { WaterfallChart }    from '@/components/Dashboard/WaterfallChart';
import { WalletEvolutionChart } from './WalletEvolutionChart';
import {
  BarChart, Bar, Cell,
  PieChart, Pie, Tooltip as PieTooltip,
  ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, Legend,
  RadialBarChart, RadialBar,
} from 'recharts';
import {
  Minus,
  AlertTriangle, AlertCircle, Info,
  ArrowUpRight, ArrowDownRight,
  Sparkles, FileDown, BarChart2,
} from 'lucide-react';

// ---- Paleta de cores para gráficos ----
const CATEGORY_COLORS = [
  '#A855F7', '#10B981', '#FF5C4D', '#4D9EFF',
  '#F59E0B', '#EC4899', '#34D399', '#8B5CF6',
  '#F97316', '#06B6D4',
];

// ---- Helpers ----
function trendIcon(trend: TransactionComparison['trend'], type: string) {
  if (trend === 'stable') return <Minus size={14} />;
  // Para receitas: up é bom; para despesas: up é ruim
  const isGood = (type === 'income' && trend === 'up') || (type === 'expense' && trend === 'down');
  return isGood
    ? <ArrowDownRight size={14} />
    : <ArrowUpRight size={14} />;
}

function trendClass(trend: TransactionComparison['trend'], type: string): string {
  if (trend === 'stable') return styles.trendStable;
  const isGood = (type === 'income' && trend === 'up') || (type === 'expense' && trend === 'down');
  return isGood ? styles.trendGood : styles.trendBad;
}

function levelIcon(level: AttentionPoint['level']) {
  switch (level) {
    case 'critical': return <AlertCircle size={15} />;
    case 'high':     return <AlertTriangle size={15} />;
    default:         return <Info size={15} />;
  }
}

// ---- Subcomponentes ----

function ProjectionCard({ proj }: { proj: BalanceProjection }) {
  const isPositive = proj.trend === 'positive';
  const isNegative = proj.trend === 'negative';

  // months_used: número de meses do período selecionado usados na média.
  const n = proj.months_used ?? 0;
  const subtitleMonths = n > 1 ? `${n} meses selecionados` : n === 1 ? `1 mês selecionado` : 'dados insuficientes';

  return (
    <div className={`${styles.projCard} ${isNegative ? styles.projNegative : isPositive ? styles.projPositive : ''}`}>
      <div className={styles.projHeader}>
        <div>
          <span className={styles.sectionLabel}>Projeção — próximo mês</span>
          <p className={styles.projSubtitle}>Baseada na média dos últimos {subtitleMonths}</p>
        </div>
        <Sparkles size={18} className={styles.projIcon} />
      </div>

      <div className={styles.projBalance}>
        <span className={`${styles.projValue} mono ${isNegative ? styles.valueNegative : styles.valuePositive}`}>
          {formatCurrency(proj.estimated_balance)}
        </span>
        {/* Badge de tendência removido — percentual confuso, valor já fala por si */}
      </div>

      <div className={styles.projBreakdown}>
        <div className={styles.projItem}>
          <span className={styles.projItemLabel}>Receita estimada</span>
          <span className={`${styles.projItemValue} mono ${styles.incomeText}`}>
            {formatCurrency(proj.estimated_income)}
          </span>
        </div>
        <div className={styles.projDivider} />
        <div className={styles.projItem}>
          <span className={styles.projItemLabel}>Despesa estimada</span>
          <span className={`${styles.projItemValue} mono ${styles.expenseText}`}>
            {formatCurrency(proj.estimated_expenses)}
          </span>
        </div>
      </div>
    </div>
  );
}

function AttentionList({ points }: { points: AttentionPoint[] }) {
  if (points.length === 0) return null;
  return (
    <div className={styles.attentionCard}>
      <span className={styles.sectionLabel}>Pontos de atenção</span>
      <div className={styles.attentionList}>
        {points.map((p, i) => (
          <div key={i} className={`${styles.attentionItem} ${styles[`level-${p.level}`]}`}>
            <span className={`${styles.attentionIcon} ${styles[`icon-${p.level}`]}`}>
              {levelIcon(p.level)}
            </span>
            <div className={styles.attentionInfo}>
              <span className={styles.attentionTitle}>{p.title}</span>
              <span className={styles.attentionCategory}>{p.category}</span>
            </div>
            <div className={styles.attentionRight}>
              <span className={`${styles.attentionAmount} mono`}>
                {formatCurrency(p.amount)}
              </span>
              {p.change !== 0 && (
                <span className={`${styles.attentionChange} ${p.change > 0 ? styles.changeUp : styles.changeDown}`}>
                  {p.change > 0 ? '+' : ''}{p.change}%
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ComparisonTable({ items }: { items: TransactionComparison[] }) {
  // Exibe apenas itens com variação real — oculta os estáveis
  const expenses = items.filter(i => i.type === 'expense' && i.trend !== 'stable' && i.diff_pct !== 0);
  const incomes  = items.filter(i => i.type === 'income'  && i.trend !== 'stable' && i.diff_pct !== 0);

  function renderGroup(list: TransactionComparison[], label: string) {
    if (list.length === 0) return null;
    return (
      <div className={styles.compareGroup}>
        <span className={styles.compareGroupLabel}>{label}</span>
        {list.map((item, i) => (
          <div key={i} className={styles.compareRow}>
            <div className={styles.compareInfo}>
              <span className={styles.compareTitle}>{item.category}</span>
            </div>
            <div className={styles.compareValues}>
              <span className={styles.compareMonth}>
                <span className={styles.compareMonthLabel}>Mês ant.</span>
                <span className={`mono ${styles.comparePrev}`}>
                  {item.last_month > 0 ? formatCurrency(item.last_month) : '—'}
                </span>
              </span>
              <span className={styles.compareArrow}>→</span>
              <span className={styles.compareMonth}>
                <span className={styles.compareMonthLabel}>Este mês</span>
                <span className={`mono ${styles.compareCurrent}`}>
                  {item.current_month > 0 ? formatCurrency(item.current_month) : '—'}
                </span>
              </span>
              <span className={`${styles.compareBadge} ${trendClass(item.trend, item.type)}`}>
                {trendIcon(item.trend, item.type)}
                {item.diff_pct !== 0 ? `${item.diff_pct > 0 ? '+' : ''}${item.diff_pct}%` : 'Estável'}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.compareCard}>
      <span className={styles.sectionLabel}>Comparativo vs mês anterior</span>
      <div className={`${styles.compareList} scrollable`}>
        {renderGroup(expenses, 'Despesas')}
        {renderGroup(incomes, 'Receitas')}
        {items.length === 0 && (
          <p className={styles.emptyMsg}>Sem dados comparativos ainda — são necessários dados de pelo menos 2 meses.</p>
        )}
      </div>
    </div>
  );
}

// ---- Componente principal ----

export function AnalyticsDashboard() {
  const { overview, period } = useAnalytics();
  const data = overview.data;
  const isLoading = overview.status === 'loading' || overview.status === 'idle';

  // useState DEVE vir antes de qualquer early return — regra dos hooks do React.
  // Mover para cá garante que o número de hooks é sempre o mesmo em todos os renders.
  const [exporting, setExporting] = useState<boolean>(false);

  // ---- Month selection for visual filtering ----
  const { allTransactions } = useTransactions();
  const [monthSelection, setMonthSelection] = useState<MonthSelection>(
    () => getDefaultMonthSelection([])
  );

  const [defaultApplied, setDefaultApplied] = useState(false);
  useEffect(() => {
    if (allTransactions.length > 0 && !defaultApplied) {
      setMonthSelection(getDefaultMonthSelection(allTransactions));
      setDefaultApplied(true);
    }
  }, [allTransactions, defaultApplied]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Data filtrada pelo MonthSelector ----
  const filteredTxs = filterByMonthSelection(allTransactions, monthSelection);

  // Evolução mensal calculada localmente a partir das transações filtradas
  const localEvolution = (() => {
    const MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    const map = new Map<string, { income: number; expenses: number; month: string; year: number; sortKey: number }>();
    for (const t of filteredTxs) {
      const d   = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`;
      if (!map.has(key)) {
        map.set(key, {
          income  : 0,
          expenses: 0,
          month   : MONTH_LABELS[d.getMonth()],
          year    : d.getFullYear(),
          sortKey : d.getFullYear() * 100 + d.getMonth(),
        });
      }
      const e = map.get(key)!;
      if (t.type === 'income')  e.income   += t.amount;
      if (t.type === 'expense') e.expenses += t.amount;
    }
    return [...map.values()]
      .sort((a, b) => a.sortKey - b.sortKey)
      .map(m => ({ ...m, balance: Math.round((m.income - m.expenses) * 100) / 100 }));
  })();

  // Category breakdown calculado localmente
  const localCategoryBreakdown = (() => {
    const expenses = filteredTxs.filter((t: Transaction) => t.type === 'expense');
    const catMap = new Map<string, { amount: number; count: number }>();
    for (const t of expenses) {
      const cat = t.category || 'Sem categoria';
      const cur = catMap.get(cat) ?? { amount: 0, count: 0 };
      catMap.set(cat, { amount: cur.amount + t.amount, count: cur.count + 1 });
    }
    const totalExp = [...catMap.values()].reduce((s, v) => s + v.amount, 0);
    return [...catMap.entries()]
      .map(([category, v]) => ({
        category,
        amount    : Math.round(v.amount * 100) / 100,
        percentage: totalExp > 0 ? Math.round((v.amount / totalExp) * 1000) / 10 : 0,
        count     : v.count,
      }))
      .sort((a, b) => b.amount - a.amount);
  })();

  // Top 5 expenses/incomes computed locally
  const localTopExpenses: TopItem[] = (() => {
    const byTitle = new Map<string, { amount: number; category: string }>();
    for (const t of filteredTxs.filter((x: Transaction) => x.type === 'expense')) {
      const cur = byTitle.get(t.title) ?? { amount: 0, category: t.category };
      byTitle.set(t.title, { amount: cur.amount + t.amount, category: t.category });
    }
    return [...byTitle.entries()]
      .sort((a, b) => b[1].amount - a[1].amount)
      .slice(0, 5)
      .map(([title, v]) => ({ title, category: v.category, amount: Math.round(v.amount * 100) / 100, change: 0, trend: 'stable' as const, type: 'expense' as const }));
  })();

  const localTopIncomes: TopItem[] = (() => {
    const byTitle = new Map<string, { amount: number; category: string }>();
    for (const t of filteredTxs.filter((x: Transaction) => x.type === 'income')) {
      const cur = byTitle.get(t.title) ?? { amount: 0, category: t.category };
      byTitle.set(t.title, { amount: cur.amount + t.amount, category: t.category });
    }
    return [...byTitle.entries()]
      .sort((a, b) => b[1].amount - a[1].amount)
      .slice(0, 5)
      .map(([title, v]) => ({ title, category: v.category, amount: Math.round(v.amount * 100) / 100, change: 0, trend: 'stable' as const, type: 'income' as const }));
  })();

  // KPI strip totals from filtered transactions
  const localTotalIncome   = filteredTxs.filter((t: Transaction) => t.type === 'income').reduce((s: number, t: Transaction) => s + t.amount, 0);
  const localTotalExpenses = filteredTxs.filter((t: Transaction) => t.type === 'expense').reduce((s: number, t: Transaction) => s + t.amount, 0);
  const localBalance       = Math.round((localTotalIncome - localTotalExpenses) * 100) / 100;

  // Radial data for savings rate chart
  const localRadialData = localEvolution.map(m => ({
    name: m.month,
    rate: m.income > 0 ? Math.round(Math.max(0, ((m.income - m.expenses) / m.income) * 100)) : 0,
  }));

  // WaterfallChart data — use totals from filtered transactions
  const localWaterfallIncome   = localTotalIncome;
  const localWaterfallExpenses = localTotalExpenses;
  const localWaterfallBalance  = localBalance;

  // ---- Projeção calculada localmente a partir dos meses selecionados ----
  // Usa a média simples dos meses presentes em localEvolution (os meses do filtro).
  const localProjection: BalanceProjection = (() => {
    const n = localEvolution.length;
    if (n === 0) {
      return {
        estimated_income   : 0,
        estimated_expenses : 0,
        estimated_balance  : 0,
        avg_income_3m      : 0,
        avg_expenses_3m    : 0,
        trend              : 'neutral',
        trend_pct          : 0,
        months_used        : 0,
      };
    }
    const sumIncome  = localEvolution.reduce((s, m) => s + m.income,   0);
    const sumExpense = localEvolution.reduce((s, m) => s + m.expenses, 0);
    const avgIncome   = sumIncome  / n;
    const avgExpenses = sumExpense / n;
    const estBalance  = avgIncome - avgExpenses;

    // Compara com o mês mais recente do período selecionado
    const lastBalance = localEvolution[n - 1].balance;
    let trendPct = 0;
    if (lastBalance !== 0) {
      trendPct = Math.round(((estBalance - lastBalance) / Math.abs(lastBalance)) * 1000) / 10;
    }
    const trend = trendPct > 5 ? 'positive' : trendPct < -5 ? 'negative' : 'neutral';

    return {
      estimated_income   : Math.round(avgIncome   * 100) / 100,
      estimated_expenses : Math.round(avgExpenses * 100) / 100,
      estimated_balance  : Math.round(estBalance  * 100) / 100,
      avg_income_3m      : Math.round(avgIncome   * 100) / 100,
      avg_expenses_3m    : Math.round(avgExpenses * 100) / 100,
      trend,
      trend_pct          : trendPct,
      months_used        : n,
    };
  })();

  // ---- Publica snapshot para o mascote ----
  const publishMascot = useMascotPublish();
  useEffect(() => {
    if (isLoading) return;
    const critical = data?.attention_points?.find(p => p.level === 'critical');
    publishMascot({
      view: 'analytics',
      hasCritical: !!critical,
      criticalTitle: critical?.title,
      projectionTrend: data?.projection?.trend,
    });
  }, [isLoading, data, publishMascot]);
  if (isLoading) {
    return (
      <div className={styles.dashboard}>
        <div className={styles.loadingGrid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`skeleton ${styles.skeletonBlock}`} style={{ animationDelay: `${i * 0.08}s` }} />
          ))}
        </div>
      </div>
    );
  }

  if (overview.status === 'error') {
    return (
      <div className={styles.dashboard}>
        <div className={styles.errorState}>
          <AlertCircle size={28} />
          <p>{overview.error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // Rótulo legível do período atual para o PDF export
  const periodLabel = PERIOD_OPTIONS.find(o => o.value === period)?.label ?? period;

  // Tooltip para gráficos monetários (barras e linha).
  // Formata todos os valores como moeda — usado no BarChart e LineChart.
  const customTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number }> }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className={styles.tooltip}>
        {payload.map((p, i) => (
          <div key={i} className={styles.tooltipRow}>
            <span>{p.name}</span>
            <span className="mono">{formatCurrency(p.value)}</span>
          </div>
        ))}
      </div>
    );
  };

  // Tooltip para o gráfico radial de taxa de poupança.
  // Formata o valor como percentual — dataKey="rate" sempre é 0-100%.
  const radialTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number }> }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className={styles.tooltip}>
        {payload.map((p, i) => (
          <div key={i} className={styles.tooltipRow}>
            <span>{p.name}</span>
            <span className="mono">{p.value}%</span>
          </div>
        ))}
      </div>
    );
  };

  // Gera e faz download do relatório PDF com os dados atuais do Analytics
  async function handleExportPDF(): Promise<void> {
    if (!data) return;
    setExporting(true);
    try {
      await generatePDFReport(data, periodLabel);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={styles.dashboard}>
      {/* KPI Strip — faixa de indicadores rápidos, baseada nas transações filtradas pelo MonthSelector */}
      <AnalyticsKpiStrip
        totalIncome={localTotalIncome}
        totalExpenses={localTotalExpenses}
        netBalance={localBalance}
        categoryBreakdown={localCategoryBreakdown}
        monthCount={localEvolution.length}
        isLoading={false}
      />
      <header className={styles.header}>
        <div>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BarChart2 size={22} style={{ color: '#34D399', flexShrink: 0 }} />
            Analytics
          </h1>
          <p className={styles.pageSubtitle}>
            {monthSelection.months.length === 0
              ? 'Nenhum período selecionado'
              : monthSelection.months.length === 1
              ? `Exibindo ${['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][monthSelection.months[0]]} ${monthSelection.year}`
              : `Exibindo ${monthSelection.months.length} meses de ${monthSelection.year}`}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <MonthSelector
              selection={monthSelection}
              onChange={setMonthSelection}
              transactions={allTransactions}
            />
          <button
            onClick={handleExportPDF}
            disabled={exporting || !data}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '6px 14px', borderRadius: '10px',
              background: 'var(--color-accent)', color: '#fff',
              fontSize: '0.8rem', fontWeight: 500, border: 'none',
              cursor: exporting ? 'wait' : 'pointer',
              opacity: (exporting || !data) ? 0.55 : 1,
              fontFamily: 'inherit', transition: 'filter 0.15s ease',
            }}
          >
            <FileDown size={14} />
            {exporting ? 'Gerando...' : 'Exportar PDF'}
          </button>
        </div>
      </header>

      {/* Grid principal */}
      <div className={styles.grid}>

        {/* Projeção — destaque */}
        <div className={styles.spanFull}>
          <ProjectionCard proj={localProjection} />
        </div>

        {/* Metas financeiras — destaque logo apos a projecao, com
            progresso circular por categoria (mini-cards) */}
        <div className={`${styles.card} ${styles.spanFull}`}>
          <div className={styles.sectionHeaderRow}>
            <span className={styles.sectionLabel}>Metas do mês</span>
            <span className={styles.sectionHint}>Defina limites mensais e acompanhe o progresso</span>
          </div>
          <GoalProgressPanel />
        </div>

        {/* Gráfico de barras — evolução mensal */}
        <div className={`${styles.card} ${styles.span2}`}>
          <span className={styles.sectionLabel}>Evolução mensal</span>
          {localEvolution.length === 0 && <p className={styles.emptyMsg}>Sem dados no período selecionado.</p>}
          {localEvolution.length > 0 && <ResponsiveContainer width="100%" height={220}>
            <BarChart data={localEvolution} barGap={4} barCategoryGap="28%">
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => `R$${(v/1000).toFixed(0)}k`} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
              <Tooltip content={customTooltip as React.FC} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'var(--color-text-muted)', paddingTop: 8 }} />
              <Bar dataKey="income"   name="Receitas" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Despesas" fill="#FF5C4D" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>}
        </div>

        {/* Donut — categorias de despesa */}
        <div className={`${styles.card} ${styles.span1}`}>
          <span className={styles.sectionLabel}>Despesas por categoria</span>
          {localCategoryBreakdown.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={localCategoryBreakdown.slice(0, 7)}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%" cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {localCategoryBreakdown.slice(0, 7).map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <PieTooltip
                    formatter={(value: number, name: string) => [formatCurrency(value), name]}
                    contentStyle={{ background: 'var(--color-bg-modal)', border: '1px solid var(--color-border-medium)', borderRadius: 10, fontSize: 12, color: 'var(--color-text-primary)' }}
                    itemStyle={{ color: 'var(--color-text-secondary)' }}
                    labelStyle={{ color: 'var(--color-text-primary)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className={styles.donutLegend}>
                {localCategoryBreakdown.slice(0, 7).map((c, i) => (
                  <div key={i} className={styles.donutLegendItem}>
                    <span className={styles.donutDot} style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                    <span className={styles.donutLabel}>{c.category}</span>
                    <span className={`${styles.donutPct} mono`}>{c.percentage}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className={styles.emptyMsg}>Sem despesas no período selecionado.</p>
          )}
        </div>

        {/* Visão geral de gastos por categoria — barras horizontais com valores */}
        <div className={`${styles.card} ${styles.spanFull}`}>
          <span className={styles.sectionLabel}>Gastos por categoria — visão geral</span>
          <CategoryOverview
            breakdown={localCategoryBreakdown}
            isLoading={false}
          />
        </div>


        {/* Linha — saldo mensal (span2) + Radial savings rate (span1) → soma 3 */}
        <div className={`${styles.card} ${styles.span2}`}>
          <span className={styles.sectionLabel}>Saldo mês a mês</span>
          {localEvolution.length === 0 && <p className={styles.emptyMsg}>Sem dados no período selecionado.</p>}
          {localEvolution.length > 0 && <ResponsiveContainer width="100%" height={180}>
            <LineChart data={localEvolution}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => `R$${(v/1000).toFixed(0)}k`} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
              <Tooltip content={customTooltip as React.FC} />
              <Line
                type="monotone" dataKey="balance" name="Saldo"
                stroke="var(--color-balance)" strokeWidth={2.5}
                dot={{ fill: 'var(--color-balance)', r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>}
        </div>

        {/* Radial — savings rate (span1) */}
        <div className={`${styles.card} ${styles.span1}`}>
          <span className={styles.sectionLabel}>Taxa de poupança (%)</span>
          <ResponsiveContainer width="100%" height={180}>
            <RadialBarChart
              cx="50%" cy="50%"
              innerRadius={20} outerRadius={80}
              data={localRadialData}
              startAngle={90} endAngle={-270}
            >
              <RadialBar
                dataKey="rate"
                cornerRadius={6}
                background={{ fill: 'var(--color-bg-elevated)' }}
              >
                {localRadialData.map((_, i) => (
                  <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                ))}
              </RadialBar>
              <PieTooltip content={radialTooltip as React.FC} />
              <Legend
                iconSize={8}
                wrapperStyle={{ fontSize: 11, color: 'var(--color-text-muted)' }}
              />
            </RadialBarChart>
          </ResponsiveContainer>
        </div>

        {/* Evolução da carteira — spanFull → linha completa */}
        <div className={`${styles.card} ${styles.spanFull}`}>
          <span className={styles.sectionLabel}>Evolução da carteira — {monthSelection.year}</span>
          <WalletEvolutionChart year={monthSelection.year} />
        </div>

        {/* Pontos de atenção (span1) + Comparativo (span2) → soma 3 */}
        <div className={styles.span1}>
          {data.attention_points.length > 0
            ? <AttentionList points={data.attention_points} />
            : <div className={`${styles.card}`} style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
                  Nenhum ponto de atenção no período.
                </p>
              </div>
          }
        </div>

        <div className={styles.span2}>
          <ComparisonTable items={data.month_comparison} />
        </div>

        {/* WaterfallChart (span1) + Top 5 Despesas (span1) + Top 5 Receitas (span1) → soma 3 */}
        <div className={`${styles.card} ${styles.span1}`}>
          <span className={styles.sectionLabel}>Fluxo do mês atual</span>
          <WaterfallChart
            income={localWaterfallIncome}
            expenses={localWaterfallExpenses}
            balance={localWaterfallBalance}
          />
        </div>

        <div className={styles.span1}>
          <TopItemsList
            items={localTopExpenses}
            title="Top 5 Despesas"
            isLoading={false}
          />
        </div>

        <div className={styles.span1}>
          <TopItemsList
            items={localTopIncomes}
            title="Top 5 Receitas"
            isLoading={false}
          />
        </div>

      </div>
    </div>
  );
}
