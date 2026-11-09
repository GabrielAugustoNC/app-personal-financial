// ============================================================
// WaterfallChart — Gráfico waterfall: Receita → Despesas → Saldo.
// Usa BarChart do Recharts com 2 barras empilhadas (técnica padrão).
// ============================================================

import {
  BarChart, Bar, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

interface WaterfallChartProps {
  income  : number;
  expenses: number;
  balance : number;
}

export function WaterfallChart({ income, expenses, balance }: WaterfallChartProps) {
  const data = [
    { name: 'Receitas',  invisible: 0,       visible: income,   color: '#10B981' },
    { name: 'Despesas',  invisible: income,   visible: expenses, color: '#FF5C4D' },
    { name: 'Saldo',     invisible: 0,        visible: Math.abs(balance),
      color: balance >= 0 ? '#4D9EFF' : '#FF5C4D' },
  ];

  function formatY(v: number): string {
    if (Math.abs(v) >= 1000) return `R$${(v / 1000).toFixed(1)}k`;
    return `R$${v.toFixed(0)}`;
  }

  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fill: '#8888AA', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatY}
          tick={{ fill: '#8888AA', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip
          contentStyle={{
            background  : 'var(--color-bg-modal)',
            border      : '1px solid var(--color-border-medium)',
            borderRadius: 10,
            fontSize    : 12,
            color       : 'var(--color-text-primary)',
          }}
          itemStyle={{ color: 'var(--color-text-secondary)' }}
          formatter={(v: number, _name: string, props: { payload?: { name: string } }) =>
            [`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, props.payload?.name ?? '']
          }
        />
        {/* Barra invisível — empurra a barra visível para cima */}
        <Bar dataKey="invisible" stackId="wf" fill="transparent" />
        {/* Barra visível — colorida por Cell */}
        <Bar dataKey="visible" stackId="wf" radius={[4, 4, 0, 0]}>
          {data.map((entry, i) => (
            <Cell key={`cell-${i}`} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
