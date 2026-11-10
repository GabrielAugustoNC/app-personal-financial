// ============================================================
// RelatorioPage — relatório anual consolidado.
// Exibe KPIs, evolução mensal, top categorias e permite exportar PDF.
// ============================================================

import { useEffect, useState } from 'react';
import type { AnnualReport }   from '@/types/annual_report';
import { annualReportService } from '@/services/annualReportService';
import { formatCurrency }      from '@/utils/format';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, Cell,
} from 'recharts';
import { FileDown, TrendingUp, TrendingDown, Calendar, Target, Award, Wallet } from 'lucide-react';
import styles from './RelatorioPage.module.scss';

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);

// Gera e faz download do PDF do relatório anual
async function exportPDF(report: AnnualReport): Promise<void> {
  const { jsPDF }  = await import('jspdf');
  const autoTable  = (await import('jspdf-autotable')).default;

  const doc    = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W      = doc.internal.pageSize.getWidth();
  const margin = 14;
  const PURPLE = [124, 106, 247] as [number, number, number];
  const GREEN  = [0, 180, 130]   as [number, number, number];
  const RED    = [220, 60, 100]  as [number, number, number];
  const DARK   = [26, 26, 46]    as [number, number, number];
  const GRAY   = [140, 140, 160] as [number, number, number];

  // Header
  doc.setFillColor(...PURPLE);
  doc.rect(0, 0, W, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(`Relatório Anual ${report.year}`, margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(200, 195, 255);
  doc.text(`Gerado em ${new Date().toLocaleDateString('pt-BR')}`, margin, 22);

  let y = 42;

  // KPIs
  autoTable(doc, {
    startY: y, margin: { left: margin, right: margin },
    styles: { fontSize: 9, cellPadding: 3, textColor: DARK },
    headStyles: { fillColor: PURPLE, textColor: [255,255,255] as [number,number,number], fontStyle: 'bold' },
    columns: [{ header: 'Indicador', dataKey: 'label' }, { header: 'Valor', dataKey: 'value' }],
    body: [
      { label: 'Total de Receitas',       value: formatCurrency(report.total_income) },
      { label: 'Total de Despesas',       value: formatCurrency(report.total_expenses) },
      { label: 'Saldo Líquido',           value: formatCurrency(report.net_balance) },
      { label: 'Taxa de Poupança',        value: `${report.savings_rate}%` },
      { label: 'Meses Positivos',         value: `${report.positive_months} de ${report.positive_months + report.negative_months}` },
      { label: 'Receita Média Mensal',    value: formatCurrency(report.avg_monthly_income) },
      { label: 'Despesa Média Mensal',    value: formatCurrency(report.avg_monthly_expense) },
      { label: 'Melhor Mês',             value: `${report.best_month.month} (${formatCurrency(report.best_month.balance)})` },
      { label: 'Pior Mês',               value: `${report.worst_month.month} (${formatCurrency(report.worst_month.balance)})` },
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 10;

  // Evolução mensal
  doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK);
  doc.text('Evolução Mensal', margin, y); y += 6;

  autoTable(doc, {
    startY: y, margin: { left: margin, right: margin },
    styles: { fontSize: 9, cellPadding: 3, textColor: DARK },
    headStyles: { fillColor: DARK, textColor: [255,255,255] as [number,number,number], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250,250,255] as [number,number,number] },
    columns: [
      { header: 'Mês',      dataKey: 'month' },
      { header: 'Receitas', dataKey: 'income' },
      { header: 'Despesas', dataKey: 'expenses' },
      { header: 'Saldo',    dataKey: 'balance' },
    ],
    body: (report.monthly_breakdown ?? []).map(m => ({
      month   : m.month,
      income  : formatCurrency(m.income),
      expenses: formatCurrency(m.expenses),
      balance : formatCurrency(m.balance),
    })),
    didDrawCell: (hookData: any) => {
      if (hookData.section === 'body' && hookData.column.dataKey === 'balance') {
        const raw = hookData.row.raw.balance as string;
        hookData.cell.styles.textColor = raw.startsWith('-') ? RED : GREEN;
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 220) { doc.addPage(); y = 20; }

  // Top categorias
  doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK);
  doc.text('Top Categorias de Despesa', margin, y); y += 6;

  autoTable(doc, {
    startY: y, margin: { left: margin, right: margin },
    styles: { fontSize: 9, cellPadding: 3, textColor: DARK },
    headStyles: { fillColor: RED, textColor: [255,255,255] as [number,number,number], fontStyle: 'bold' },
    columns: [
      { header: 'Categoria',  dataKey: 'category' },
      { header: 'Total',      dataKey: 'amount' },
      { header: '% do Total', dataKey: 'pct' },
      { header: 'Qtd',        dataKey: 'count' },
    ],
    body: (report.top_categories ?? []).map(c => ({
      category: c.category,
      amount  : formatCurrency(c.amount),
      pct     : `${c.percentage}%`,
      count   : c.count,
    })),
  });

  // Rodapé
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setTextColor(...GRAY);
    doc.text(
      `Finanças App · Relatório ${report.year} · Página ${i} de ${pages}`,
      margin, doc.internal.pageSize.getHeight() - 8
    );
  }

  doc.save(`relatorio-anual-${report.year}.pdf`);
}

export function RelatorioPage() {
  const [year, setYear]         = useState<number>(CURRENT_YEAR);
  const [report, setReport]     = useState<AnnualReport | null>(null);
  const [loading, setLoading]   = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);

  useEffect(() => {
    setLoading(true);
    annualReportService.getAnnualReport(year)
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [year]);

  async function handleExport(): Promise<void> {
    if (!report) return;
    setExporting(true);
    try { await exportPDF(report); }
    finally { setExporting(false); }
  }

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileDown size={20} style={{ color: '#FBBF24' }} />
            Relatório Anual
          </h1>
          <p className={styles.subtitle}>Visão consolidada do ano fiscal</p>
        </div>
        <div className={styles.headerActions}>
          <select
            className={styles.yearSelect}
            value={year}
            onChange={e => setYear(Number(e.target.value))}
          >
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            className={styles.exportBtn}
            onClick={handleExport}
            disabled={exporting || !report}
          >
            <FileDown size={15} />
            {exporting ? 'Gerando...' : 'Exportar PDF'}
          </button>
        </div>
      </header>

      {loading ? (
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`skeleton ${styles.skeletonKpi}`} />
          ))}
        </div>
      ) : !report || (report.monthly_breakdown ?? []).length === 0 ? (
        <div className={styles.empty}>
          <Calendar size={36} className={styles.emptyIcon} />
          <p>Nenhuma transação registrada em {year}.</p>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className={styles.kpiGrid}>
            <div className={`${styles.kpiCard} ${styles.kpiIncome}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Total Receitas</span>
                <TrendingUp size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{formatCurrency(report.total_income)}</span>
              <span className={styles.kpiSub}>Média: {formatCurrency(report.avg_monthly_income)}/mês</span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiExpense}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Total Despesas</span>
                <TrendingDown size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{formatCurrency(report.total_expenses)}</span>
              <span className={styles.kpiSub}>Média: {formatCurrency(report.avg_monthly_expense)}/mês</span>
            </div>

            <div className={`${styles.kpiCard} ${report.net_balance >= 0 ? styles.kpiBalance : styles.kpiNegative}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Saldo Líquido</span>
                <Wallet size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{formatCurrency(report.net_balance)}</span>
              <span className={styles.kpiSub}>Taxa de poupança: {report.savings_rate}%</span>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Meses Positivos</span>
                <Calendar size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{report.positive_months}</span>
              <span className={styles.kpiSub}>
                {report.negative_months} meses negativos
              </span>
            </div>

            {/* Melhor mês */}
            <div className={`${styles.kpiCard} ${styles.kpiIncome}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Melhor Mês</span>
                <Award size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{report.best_month.month}/{year}</span>
              <span className={styles.kpiSub}>{formatCurrency(report.best_month.balance)}</span>
            </div>

            {/* Pior mês */}
            <div className={`${styles.kpiCard} ${styles.kpiExpense}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Pior Mês</span>
                <TrendingDown size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{report.worst_month.month}/{year}</span>
              <span className={styles.kpiSub}>{formatCurrency(report.worst_month.balance)}</span>
            </div>

            {/* Receita média */}
            <div className={`${styles.kpiCard} ${styles.kpiIncome}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Rec. Média Mensal</span>
                <TrendingUp size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{formatCurrency(report.avg_monthly_income)}</span>
              <span className={styles.kpiSub}>por mês em {year}</span>
            </div>

            {/* Despesa média */}
            <div className={`${styles.kpiCard} ${styles.kpiExpense}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Desp. Média Mensal</span>
                <TrendingDown size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{formatCurrency(report.avg_monthly_expense)}</span>
              <span className={styles.kpiSub}>por mês em {year}</span>
            </div>

            {/* Taxa de poupança */}
            <div className={`${styles.kpiCard} ${report.savings_rate >= 0 ? styles.kpiBalance : styles.kpiNegative}`}>
              <div className={styles.kpiHeader}>
                <span className={styles.kpiLabel}>Taxa de Poupança</span>
                <Target size={16} className={styles.kpiIcon} />
              </div>
              <span className={`${styles.kpiValue} mono`}>{report.savings_rate}%</span>
              <span className={styles.kpiSub}>do total de receitas</span>
            </div>

            {/* Meses Positivos vs Negativos — dentro do grid, ocupa linha completa */}
            <div className={styles.card} style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className={styles.cardTitle}>Meses Positivos vs Negativos</h2>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {report.positive_months} positivos · {report.negative_months} negativos
                </span>
              </div>
              <div className={styles.posNegIndicator}>
                <span className={styles.posNegLabel}>{report.positive_months} ✓</span>
                <div className={styles.posNegBar}>
                  <div className={styles.posNegFill} style={{
                    width: `${Math.round((report.positive_months / (report.positive_months + report.negative_months || 1)) * 100)}%`
                  }} />
                </div>
                <span className={styles.posNegLabel}>{report.negative_months} ✗</span>
              </div>
            </div>
          </div>

          {/* Gráfico de evolução mensal */}
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Evolução Mensal — {year}</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={report.monthly_breakdown ?? []} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" />
                <XAxis dataKey="month" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v: number) => formatCurrency(v)} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{ background: 'var(--color-bg-modal)', border: '1px solid var(--color-border-medium)', borderRadius: 10, fontSize: 12, color: 'var(--color-text-primary)' }}
                  itemStyle={{ color: 'var(--color-text-secondary)' }}
                  formatter={(v: number) => formatCurrency(v)}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--color-text-muted)' }} />
                <Bar dataKey="income"   name="Receitas" fill="#10B981" radius={[4,4,0,0]} />
                <Bar dataKey="expenses" name="Despesas" fill="#FF5C4D" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Saldo mensal — comparativo horizontal */}
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Saldo Mensal — Comparativo</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={report.monthly_breakdown ?? []}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => `R$${(v/1000).toFixed(0)}k`}
                  tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="month"
                  tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{ background: 'var(--color-bg-modal)', border: '1px solid var(--color-border-medium)', borderRadius: 10, fontSize: 12, color: 'var(--color-text-primary)' }}
                  itemStyle={{ color: 'var(--color-text-secondary)' }}
                  formatter={(v: number) => formatCurrency(v)}
                />
                <Bar dataKey="balance" name="Saldo" radius={[0, 4, 4, 0]}>
                  {(report.monthly_breakdown ?? []).map((m, i) => (
                    <Cell
                      key={`cell-${i}`}
                      fill={m.balance >= 0 ? '#10B981' : '#FF5C4D'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Ranking de categorias */}
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Ranking de Categorias de Despesa</h2>
            <div className={styles.rankingList}>
              {(report.top_categories ?? []).map((cat, i) => {
                const COLORS = ['#A855F7','#FF5C4D','#F59E0B','#4D9EFF','#10B981','#EC4899','#8888AA'];
                const color = COLORS[i % COLORS.length];
                const maxAmount = Math.max(...(report.top_categories ?? []).map(c => c.amount));
                const pctWidth = maxAmount > 0 ? Math.round((cat.amount / maxAmount) * 100) : 0;
                return (
                  <div key={cat.category} className={styles.rankingRow}>
                    <div className={styles.rankingMeta}>
                      <span className={styles.rankingRank}>#{i + 1}</span>
                      <span className={styles.rankingDot} style={{ background: color }} />
                      <span className={styles.rankingName}>{cat.category}</span>
                      <span className={styles.rankingCount}>{cat.count}x</span>
                    </div>
                    <div className={styles.rankingBarTrack}>
                      <div className={styles.rankingBarFill} style={{ width: `${pctWidth}%`, background: color }} />
                    </div>
                    <div className={styles.rankingValues}>
                      <span className={`${styles.rankingAmount} mono`}>{formatCurrency(cat.amount)}</span>
                      <span className={styles.rankingPct}>{cat.percentage}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabela mensal detalhada */}
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Detalhamento Mensal</h2>
            <div className={styles.monthTable}>
              <div className={styles.monthHead}>
                <span>Mês</span>
                <span>Receitas</span>
                <span>Despesas</span>
                <span>Saldo</span>
                <span>Variação</span>
              </div>
              {(report.monthly_breakdown ?? []).map(m => (
                <div key={m.month} className={styles.monthRow}>
                  <span className={styles.monthLabel}>{m.month}/{year}</span>
                  <span className={`${styles.monthIncome} mono`}>{formatCurrency(m.income)}</span>
                  <span className={`${styles.monthExpense} mono`}>{formatCurrency(m.expenses)}</span>
                  <span
                    className={`${styles.monthBalance} mono`}
                    style={{ color: m.balance >= 0 ? 'var(--color-income)' : 'var(--color-expense)' }}
                  >
                    {formatCurrency(m.balance)}
                  </span>
                  {(() => {
                    const breakdown = report.monthly_breakdown ?? [];
                    const idx = breakdown.findIndex(x => x.month === m.month);
                    if (idx <= 0) return <span className={styles.variationCell}>—</span>;
                    const prev = breakdown[idx - 1].balance;
                    if (prev === 0) return <span className={styles.variationCell}>—</span>;
                    const pct = Math.round(((m.balance - prev) / Math.abs(prev)) * 100);
                    return (
                      <span className={`${styles.variationCell} ${pct >= 0 ? styles.positive : styles.negative}`}>
                        {pct >= 0 ? '+' : ''}{pct}%
                      </span>
                    );
                  })()}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
