// ============================================================
// CreditCardBreakdown — gráfico de categorias dos gastos de cartão
//
// Exibe um donut "Todos os cartões" + abas por emissor detectado pelo
// título da transação (Nubank, Bradesco, Mercado Pago).
// Os dados vêm dos CardDetails já importados: se a transação de
// cartão não tiver detalhes ainda, conta como "Sem detalhes".
// ============================================================

import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from 'recharts';
import type { Transaction } from '@/types';
import type { CardDetail }  from '@/types/cardDetail';
import { cardDetailService } from '@/services/cardDetailService';
import { formatCurrency }    from '@/utils/format';
import { CardCategoryModal } from './CardCategoryModal';
import styles from './CreditCardBreakdown.module.scss';

// ---------- Paleta compartilhada com CategoryDonut ----------
const COLORS = [
  '#A855F7','#10B981','#4D9EFF','#F59E0B',
  '#EC4899','#FF5C4D','#34D399','#818CF8',
  '#FB923C','#38BDF8',
];

// ---------- Tipos internos ----------

export type CardIssuer = 'Nubank' | 'Bradesco' | 'Mercado Pago' | 'Outros cartões';

interface CategorySlice {
  category  : string;
  amount    : number;
  percentage: number;
}

interface IssuerData {
  label   : CardIssuer | 'Todos';
  total   : number;
  slices  : CategorySlice[];
}

// ---------- Detecta emissor pelo título da transação ----------

function detectIssuer(title: string): CardIssuer {
  const t = title.toLowerCase();
  if (/nubank|nu\b/.test(t))                        return 'Nubank';
  if (/bradesco/.test(t))                           return 'Bradesco';
  if (/mercado\s*pago|mercadopago|mp\b/.test(t))    return 'Mercado Pago';
  return 'Outros cartões';
}

// ---------- Monta os slices de categoria a partir de card details ----------

function buildSlices(details: CardDetail[]): CategorySlice[] {
  const map = new Map<string, number>();
  for (const d of details) {
    for (const item of d.items) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.amount);
    }
    // Restante não categorizado vai para "Outros"
    if (d.remaining > 0.01) {
      map.set('Outros', (map.get('Outros') ?? 0) + d.remaining);
    }
  }
  const total = [...map.values()].reduce((s, v) => s + v, 0);
  if (total === 0) return [];
  return [...map.entries()]
    .map(([category, amount]) => ({
      category,
      amount    : Math.round(amount * 100) / 100,
      percentage: Math.round((amount / total) * 1000) / 10,
    }))
    .sort((a, b) => b.amount - a.amount);
}

// Reduz para top 6 + "Outros"
function topSlices(slices: CategorySlice[]): CategorySlice[] {
  if (slices.length <= 7) return slices;
  const top  = slices.slice(0, 6);
  const rest = slices.slice(6);
  const restAmount = rest.reduce((s, c) => s + c.amount, 0);
  const total = slices.reduce((s, c) => s + c.amount, 0);
  return [
    ...top,
    {
      category  : 'Outros',
      amount    : Math.round(restAmount * 100) / 100,
      percentage: Math.round((restAmount / total) * 1000) / 10,
    },
  ];
}

// ---------- Sub-componente: Donut + legenda ----------

interface DonutPanelProps {
  data           : CategorySlice[];
  total          : number;
  isLoading      : boolean;
  emptyMsg       : string;
  onCategoryClick: (category: string) => void;
}

function DonutPanel({ data, total, isLoading, emptyMsg, onCategoryClick }: DonutPanelProps) {
  if (isLoading) {
    return (
      <div className={styles.donutWrap}>
        <div className="skeleton" style={{ width: 160, height: 160, borderRadius: '50%' }} />
        <div className={styles.legend}>
          {[1,2,3,4].map(i => (
            <div key={i} className={`skeleton ${styles.legendSkeleton}`} />
          ))}
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return <p className={styles.empty}>{emptyMsg}</p>;
  }

  const display = topSlices(data);

  return (
    <div className={styles.donutWrap}>
      <div className={styles.donutContainer}>
        <ResponsiveContainer width={160} height={160}>
          <PieChart>
            <Pie
              data={display}
              dataKey="amount"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={74}
              paddingAngle={2}
              strokeWidth={0}
              cursor="pointer"
              onClick={(entry) => onCategoryClick((entry as CategorySlice).category)}
            >
              {display.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <text
              x="50%" y="50%" dy="-4"
              textAnchor="middle"
              fill="var(--color-text-primary)"
              fontSize={11} fontWeight={800}
            >
              {formatCurrency(total)}
            </text>
            <text
              x="50%" y="50%" dy="10"
              textAnchor="middle"
              fill="var(--color-text-muted)"
              fontSize={9}
            >
              total
            </text>
            <Tooltip
              formatter={(v: number, name: string) => [formatCurrency(v), name]}
              contentStyle={{
                background  : 'var(--color-bg-modal)',
                border      : '1px solid var(--color-border-medium)',
                borderRadius: 10,
                fontSize    : 12,
                color       : 'var(--color-text-primary)',
              }}
              itemStyle={{ color: 'var(--color-text-secondary)' }}
              wrapperStyle={{ zIndex: 1000 }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className={styles.legend}>
        {display.map((c, i) => (
          <div
            key={i}
            className={`${styles.legendItem} ${styles.legendItemClickable}`}
            onClick={() => onCategoryClick(c.category)}
            role="button"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && onCategoryClick(c.category)}
            title={`Ver itens de ${c.category}`}
          >
            <span className={styles.legendDot} style={{ background: COLORS[i % COLORS.length] }} />
            <span className={styles.legendName}>{c.category}</span>
            <span className={`${styles.legendValue} mono`}>{formatCurrency(c.amount)}</span>
            <span className={`${styles.legendPct} mono`}>{c.percentage}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Componente principal ----------

interface CreditCardBreakdownProps {
  transactions: Transaction[];
  isLoading   : boolean;
}

const ISSUERS: CardIssuer[] = ['Nubank', 'Bradesco', 'Mercado Pago', 'Outros cartões'];

const ISSUER_COLORS: Record<CardIssuer, string> = {
  'Nubank'       : '#820AD1',
  'Bradesco'     : '#CC092F',
  'Mercado Pago' : '#009EE3',
  'Outros cartões': '#8888AA',
};

export function CreditCardBreakdown({ transactions, isLoading: txLoading }: CreditCardBreakdownProps) {
  const [activeTab, setActiveTab]       = useState<'Todos' | CardIssuer>('Todos');
  const [detailsMap, setDetailsMap]     = useState<Map<string, CardDetail>>(new Map());
  const [fetchState, setFetchState]     = useState<'idle' | 'loading' | 'done'>('idle');
  const [modalCategory, setModalCategory] = useState<string | null>(null);

  // Transações de cartão no período
  const cardTxs = useMemo(
    () => transactions.filter(t => t.type === 'expense' && t.category === 'Cartão de Crédito'),
    [transactions]
  );

  // Busca os card details de todas as transações de cartão do período em paralelo
  const fetchDetails = useCallback(async (txs: Transaction[]) => {
    if (txs.length === 0) { setDetailsMap(new Map()); setFetchState('done'); return; }
    setFetchState('loading');
    const results = await Promise.allSettled(
      txs.map(tx => cardDetailService.getByTransaction(tx.id).then(d => ({ id: tx.id, detail: d })))
    );
    const map = new Map<string, CardDetail>();
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value.detail) {
        map.set(r.value.id, r.value.detail);
      }
    }
    setDetailsMap(map);
    setFetchState('done');
  }, []);

  useEffect(() => {
    if (!txLoading) fetchDetails(cardTxs);
  }, [cardTxs, txLoading, fetchDetails]);

  const isLoading = txLoading || fetchState === 'loading' || fetchState === 'idle';

  // Agrupa transações de cartão por emissor
  const byIssuer = useMemo(() => {
    const map = new Map<CardIssuer, Transaction[]>();
    for (const issuer of ISSUERS) map.set(issuer, []);
    for (const tx of cardTxs) {
      const issuer = detectIssuer(tx.title);
      map.get(issuer)!.push(tx);
    }
    return map;
  }, [cardTxs]);

  // Monta IssuerData para cada tab
  const issuerDataMap = useMemo<Map<'Todos' | CardIssuer, IssuerData>>(() => {
    const result = new Map<'Todos' | CardIssuer, IssuerData>();

    function dataFor(txs: Transaction[], label: 'Todos' | CardIssuer): IssuerData {
      const details = txs
        .map(tx => detailsMap.get(tx.id))
        .filter((d): d is CardDetail => !!d);
      const slices = buildSlices(details);
      // Transações sem detalhe: conta como "Sem detalhes importados"
      const withoutDetail = txs.filter(tx => !detailsMap.has(tx.id));
      const undetailed = withoutDetail.reduce((s, tx) => s + tx.amount, 0);
      const finalSlices: CategorySlice[] = [...slices];
      if (undetailed > 0.01) {
        const total = slices.reduce((s, c) => s + c.amount, 0) + undetailed;
        finalSlices.push({
          category  : 'Sem detalhes',
          amount    : Math.round(undetailed * 100) / 100,
          percentage: Math.round((undetailed / total) * 1000) / 10,
        });
        // Reajusta percentuais dos slices existentes
        for (const s of finalSlices) {
          s.percentage = Math.round((s.amount / total) * 1000) / 10;
        }
      }
      const total = finalSlices.reduce((s, c) => s + c.amount, 0);
      return { label, total, slices: finalSlices };
    }

    result.set('Todos', dataFor(cardTxs, 'Todos'));
    for (const issuer of ISSUERS) {
      result.set(issuer, dataFor(byIssuer.get(issuer) ?? [], issuer));
    }
    return result;
  }, [cardTxs, byIssuer, detailsMap]);

  // Tabs com dados (oculta emissores sem transações)
  const visibleIssuers = ISSUERS.filter(i => (byIssuer.get(i)?.length ?? 0) > 0);
  const activeData = issuerDataMap.get(activeTab)!;

  if (!txLoading && cardTxs.length === 0) return null;

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.title}>Gastos por Cartão</span>
        <span className={styles.subtitle}>
          {isLoading ? 'Carregando…' : `${cardTxs.length} fatura${cardTxs.length !== 1 ? 's' : ''} · ${detailsMap.size} com detalhes`}
        </span>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'Todos' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Todos')}
        >
          Todos
        </button>
        {visibleIssuers.map(issuer => (
          <button
            key={issuer}
            className={`${styles.tab} ${activeTab === issuer ? styles.tabActive : ''}`}
            style={activeTab === issuer ? { '--tab-color': ISSUER_COLORS[issuer] } as React.CSSProperties : undefined}
            onClick={() => setActiveTab(issuer)}
          >
            <span
              className={styles.tabDot}
              style={{ background: ISSUER_COLORS[issuer] }}
            />
            {issuer}
          </button>
        ))}
      </div>

      {/* Donut panel */}
      <DonutPanel
        data={activeData.slices}
        total={activeData.total}
        isLoading={isLoading}
        onCategoryClick={setModalCategory}
        emptyMsg={
          activeTab === 'Todos'
            ? 'Nenhuma fatura de cartão no período.'
            : `Nenhuma fatura ${activeTab} no período.`
        }
      />

      {/* Rodapé informativo */}
      {!isLoading && detailsMap.size < cardTxs.length && (
        <p className={styles.hint}>
          {cardTxs.length - detailsMap.size} fatura{cardTxs.length - detailsMap.size !== 1 ? 's' : ''} sem detalhes importados — aparece{cardTxs.length - detailsMap.size !== 1 ? 'm' : ''} como "Sem detalhes". Importe o PDF para ver o breakdown por categoria.
        </p>
      )}

      {/* Modal de itens da categoria */}
      {modalCategory && (
        <CardCategoryModal
          category={modalCategory}
          issuerLabel={activeTab}
          transactions={
            activeTab === 'Todos'
              ? cardTxs
              : (byIssuer.get(activeTab as CardIssuer) ?? [])
          }
          detailsMap={detailsMap}
          onClose={() => setModalCategory(null)}
        />
      )}
    </div>
  );
}
