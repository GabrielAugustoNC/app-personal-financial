// ============================================================
// CardCategoryModal — transações de um cartão em uma categoria
//
// Abre ao clicar numa fatia do donut ou linha da legenda do
// CreditCardBreakdown. Lista os itens (CardDetailItem) de todas
// as faturas do emissor selecionado que pertencem àquela
// categoria, com busca por nome, ordenação e paginação.
// ============================================================

import { useMemo, useState } from 'react';
import type { Transaction }   from '@/types';
import type { CardDetail }    from '@/types/cardDetail';
import { formatCurrency }     from '@/utils/format';
import styles from './CardCategoryModal.module.scss';
import {
  X, Search, ArrowUpDown, ArrowUp, ArrowDown, CreditCard,
} from 'lucide-react';

// ---------- Tipos ----------

export interface CardCategoryModalProps {
  category    : string;
  issuerLabel : string;             // "Todos", "Nubank", etc.
  transactions: Transaction[];      // faturas do emissor no período
  detailsMap  : Map<string, CardDetail>;
  onClose     : () => void;
}

type SortField = 'name' | 'amount' | 'invoice';
type SortDir   = 'asc' | 'desc';

interface FlatItem {
  name       : string;
  amount     : number;
  invoiceTitle: string;
  invoiceDate : string;
  txId        : string;
}

const PAGE_SIZE = 15;

// ---------- Helpers ----------

function sortIcon(field: SortField, current: SortField, dir: SortDir) {
  if (field !== current) return <ArrowUpDown size={12} opacity={0.35} />;
  return dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />;
}

function fmt(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

// ---------- Componente ----------

export function CardCategoryModal({
  category, issuerLabel, transactions, detailsMap, onClose,
}: CardCategoryModalProps) {
  const [search, setSearch]     = useState('');
  const [sortField, setSortField] = useState<SortField>('amount');
  const [sortDir, setSortDir]   = useState<SortDir>('desc');
  const [page, setPage]         = useState(1);

  // Monta lista plana de itens da categoria em todas as faturas
  const allItems = useMemo<FlatItem[]>(() => {
    const items: FlatItem[] = [];
    for (const tx of transactions) {
      const detail = detailsMap.get(tx.id);
      if (!detail) {
        // fatura sem detalhe: aparece como item único se a categoria for "Sem detalhes"
        if (category === 'Sem detalhes') {
          items.push({
            name        : tx.title,
            amount      : tx.amount,
            invoiceTitle: tx.title,
            invoiceDate : tx.date,
            txId        : tx.id,
          });
        }
        continue;
      }
      for (const item of detail.items) {
        if (item.category !== category) continue;
        items.push({
          name        : item.name,
          amount      : item.amount,
          invoiceTitle: tx.title,
          invoiceDate : tx.date,
          txId        : tx.id,
        });
      }
      // "Outros" da fatura (remaining)
      if (category === 'Outros' && detail.remaining > 0.01) {
        items.push({
          name        : 'Restante não categorizado',
          amount      : detail.remaining,
          invoiceTitle: tx.title,
          invoiceDate : tx.date,
          txId        : tx.id,
        });
      }
    }
    return items;
  }, [transactions, detailsMap, category]);

  // Filtro por busca
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      i => i.name.toLowerCase().includes(q) || i.invoiceTitle.toLowerCase().includes(q)
    );
  }, [allItems, search]);

  // Ordenação
  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name')    cmp = a.name.localeCompare(b.name, 'pt-BR');
      if (sortField === 'amount')  cmp = a.amount - b.amount;
      if (sortField === 'invoice') cmp = a.invoiceTitle.localeCompare(b.invoiceTitle, 'pt-BR');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortField, sortDir]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage   = Math.min(page, totalPages);
  const pageItems  = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const totalAmount = filtered.reduce((s, i) => s + i.amount, 0);

  function toggleSort(field: SortField) {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('desc'); }
    setPage(1);
  }

  function handleSearch(v: string) { setSearch(v); setPage(1); }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={`${styles.modal} fade-in-scale`} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <CreditCard size={16} className={styles.headerIcon} />
            <div>
              <h2 className={styles.title}>
                {category}
                <span className={styles.issuerBadge}>{issuerLabel}</span>
              </h2>
              <p className={styles.subtitle}>
                {filtered.length} item{filtered.length !== 1 ? 'ns' : ''} ·{' '}
                <span className={styles.total}>{formatCurrency(totalAmount)}</span>
              </p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        {/* Barra de busca */}
        <div className={styles.searchRow}>
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} />
            <input
              className={styles.searchInput}
              placeholder="Buscar por item ou fatura…"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              autoFocus
            />
            {search && (
              <button className={styles.clearSearch} onClick={() => handleSearch('')}>
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Tabela */}
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th} onClick={() => toggleSort('name')}>
                  <span className={styles.thInner}>
                    Item {sortIcon('name', sortField, sortDir)}
                  </span>
                </th>
                <th className={styles.th} onClick={() => toggleSort('invoice')}>
                  <span className={styles.thInner}>
                    Fatura {sortIcon('invoice', sortField, sortDir)}
                  </span>
                </th>
                <th className={`${styles.th} ${styles.thRight}`} onClick={() => toggleSort('amount')}>
                  <span className={`${styles.thInner} ${styles.thInnerRight}`}>
                    Valor {sortIcon('amount', sortField, sortDir)}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={3} className={styles.empty}>
                    Nenhum item encontrado{search ? ` para "${search}"` : ''}.
                  </td>
                </tr>
              ) : pageItems.map((item, i) => (
                <tr key={`${item.txId}-${i}`} className={styles.row}>
                  <td className={styles.td}>
                    <span className={styles.itemName}>{item.name}</span>
                  </td>
                  <td className={styles.td}>
                    <span className={styles.invoiceName}>{item.invoiceTitle}</span>
                    <span className={styles.invoiceDate}>{fmt(item.invoiceDate)}</span>
                  </td>
                  <td className={`${styles.td} ${styles.tdRight}`}>
                    <span className={`${styles.amount} mono`}>{formatCurrency(item.amount)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer — paginação */}
        <div className={styles.footer}>
          <span className={styles.pageInfo}>
            {sorted.length === 0 ? '0 itens' : `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, sorted.length)} de ${sorted.length}`}
          </span>
          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              disabled={safePage === 1}
              onClick={() => setPage(p => p - 1)}
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
              .reduce<(number | '…')[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('…');
                acc.push(p);
                return acc;
              }, [])
              .map((p, i) =>
                p === '…'
                  ? <span key={`ellipsis-${i}`} className={styles.pageEllipsis}>…</span>
                  : <button
                      key={p}
                      className={`${styles.pageBtn} ${p === safePage ? styles.pageBtnActive : ''}`}
                      onClick={() => setPage(p)}
                    >
                      {p}
                    </button>
              )}
            <button
              className={styles.pageBtn}
              disabled={safePage === totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
