# Revisão Visual e Semântica — Redesign Premium FinancasApp

---

## 🔴 Crítico — Quebra visual evidente

---

### 1. `GoalProgress.module.scss` não importa `variables` nem `mixins` — todos os tokens estão quebrados

**Arquivo:** `frontend/src/components/Analytics/GoalProgress.module.scss`  
**Linhas:** 1 (ausência total de `@use`)

O arquivo usa extensivamente `$space-*`, `$color-*`, `$radius-*`, `$font-mono`, mixins `@include flex-col`, `@include flex-between`, `@include flex-center`, `@include input-base`, `@include btn-base` — mas **não tem nenhum `@use` declarado**. Isso significa que todas essas referências causam erro de compilação SCSS ou ficam silenciosamente sem efeito dependendo do bundler.

Na prática: o `GoalProgressPanel` no Dashboard (dentro do `.premiumCard`) é renderizado **sem qualquer estilo** — sem padding, sem gap entre cards de meta, sem background nos `.row`, sem botões estilizados, sem barra de progresso colorida.

**Correção:** adicionar no topo do arquivo:
```scss
@use '../../styles/variables' as *;
@use '../../styles/mixins' as *;
```

---

### 2. `TopItemsList.module.scss` — sem `@use`, tokens quebrados

**Arquivo:** `frontend/src/components/Analytics/TopItemsList.module.scss`  
**Linhas:** 1 (ausência total de `@use`)

Usa `$space-*`, `$color-*`, `$radius-full`, `$font-mono`, `@include flex-col`, `@include truncate` sem importar nada. O componente é exibido no `AnalyticsDashboard` e em outros lugares sem qualquer estilo de card, sem cores de texto definidas nos seletores `.itemTitle`, `.itemCategory`, `.itemAmount`.

**Correção:**
```scss
@use '../../styles/variables' as *;
@use '../../styles/mixins' as *;
```

---

### 3. `AnalyticsKpiStrip.module.scss` — tokens CSS inexistentes (`--space-*`, `--radius-*`, `--color-surface`, `--transition-fast`)

**Arquivo:** `frontend/src/components/Analytics/AnalyticsKpiStrip.module.scss`  
**Seletores:** `.strip`, `.miniCard`, `.miniValue`

O arquivo usa **variáveis CSS customizadas que não existem no design system**:
- `var(--space-3)` e `var(--space-4)` — não declaradas em `_variables.scss` (o design system usa variáveis SCSS `$space-*`, não CSS vars)
- `var(--radius-md)` — também não existe como CSS var
- `var(--color-surface)` — não existe; o token correto é `var(--color-bg-card)`
- `var(--color-text)` — não existe; o correto é `var(--color-text-primary)`
- `var(--color-border-hover, var(--color-primary))` — `--color-primary` não existe
- `var(--transition-fast)` — não existe como CSS var

Resultado visual: `.miniCard` fica **sem background** (cai para transparente), sem gap entre os cards da strip, e os valores ficam com cor indefinida (provavelmente herdando incorretamente).

**Correção:** substituir por tokens corretos e adicionar os `@use`:
```scss
@use '../../styles/variables' as *;
@use '../../styles/mixins' as *;

.strip {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: $space-3;
  // ...
}

.miniCard {
  padding   : $space-3 $space-4;
  background: $color-bg-card;
  border    : 1px solid $color-border;
  border-radius: $radius-md;
  // ...
  &:hover { border-color: $color-border-strong; }
}

.miniValue {
  color: $color-text-primary;
  // ...
}
```

---

### 4. `WaterfallChart.tsx` renderizado sem wrapper de card em dois contextos diferentes

**Arquivo:** `frontend/src/components/Dashboard/WaterfallChart.tsx`

O componente retorna diretamente um `<ResponsiveContainer>` sem nenhum wrapper visual (sem background, border, border-radius, padding). No Dashboard, é envolvido por um `.premiumCard`:
```tsx
<div className={styles.premiumCard}>
  <WaterfallChart ... />
</div>
```
Mas no `AnalyticsDashboard.tsx`, é usado assim:
```tsx
<div className={`${styles.card} ${styles.span1}`}>
  <span className={styles.sectionLabel}>Fluxo do mês atual</span>
  <WaterfallChart ... />
</div>
```
O problema: o `<ResponsiveContainer height={180}>` não tem título próprio quando usado sem o `sectionLabel` externo no Dashboard — o contexto de leitura fica quebrado. Mais grave: o gráfico não tem header de título quando usado no Dashboard, ao contrário dos outros cards da grade que têm seus próprios headers (`CashFlowChart`, `CategoryDonut`, `FinancialHeatmap`, `FinancialCalendar` todos têm `.title` interno).

**Correção:** `WaterfallChart` deve aceitar um prop `title?: string` opcional e renderizar seu próprio header quando fornecido, ou ser documentado que sempre precisa de wrapper externo com título.

---

### 5. Tooltip do donut em `AnalyticsDashboard.tsx` com background hardcoded `'#111120'` — invisível no tema claro

**Arquivo:** `frontend/src/components/Analytics/AnalyticsDashboard.tsx`  
**Linhas:** tooltip do `PieChart` (~linha 233) e do `RelatorioPage.tsx` (~linha 270)

```tsx
contentStyle={{ 
  background: '#111120',   // ← hardcoded escuro
  border: '1px solid rgba(255,255,255,0.1)',
  color: '#EEEEFF'          // ← hardcoded claro
}}
```

No tema claro, isso gera um tooltip com fundo quase preto sobre cards brancos — **contraste invertido e visual quebrado**. O `CashFlowChart.tsx` faz corretamente com `var(--color-bg-modal)`.

A mesma situação ocorre no `RelatorioPage.tsx` no tooltip do `BarChart` de evolução mensal.

**Correção:** substituir por tokens:
```tsx
contentStyle={{
  background  : 'var(--color-bg-modal)',
  border      : '1px solid var(--color-border-medium)',
  borderRadius: 10,
  fontSize    : 12,
  color       : 'var(--color-text-primary)',
}}
```

---

### 6. `InsightCard.module.scss` — badge `.aiBadge` usa `rgba(var(--color-accent-rgb) / 0.12)` com variável inexistente

**Arquivo:** `frontend/src/components/Dashboard/InsightCard.module.scss`  
**Seletor:** `.aiBadge`

```scss
background: rgba(var(--color-accent-rgb, 99 102 241) / 0.12);
border    : 1px solid rgba(var(--color-accent-rgb, 99 102 241) / 0.25);
```

`--color-accent-rgb` não está declarada em `_variables.scss`. O valor de fallback `99 102 241` é Indigo (cor Tailwind), não o roxo Nubank `130 10 209` do design system. O badge fica com cor incorreta e pode não renderizar o background em navegadores que não suportam a sintaxe `rgba(var() / alpha)` sem os valores RGB separados.

**Correção:** usar o token existente `var(--color-accent-dim)`:
```scss
.aiBadge {
  background   : var(--color-accent-dim);
  border       : 1px solid var(--color-accent-glow);
  color        : var(--color-accent-light);
  // ...
}
```

---

### 7. `CompromissosPage.tsx` — `.cardGrid` referenciado no JSX mas não existe no `.module.scss`

**Arquivo:** `frontend/src/pages/CompromissosPage.tsx` + `CompromissosPage.module.scss`

O JSX usa `className={styles.cardGrid}` para o container da lista de cards:
```tsx
<div className={styles.cardGrid}>
```

O arquivo SCSS define `.cardsGrid` (com **s**), não `.cardGrid`. O CSS modules vai resolver para `undefined`, e o container de cards fica **sem `display: grid`**, sem `gap` — os cards de compromisso são renderizados em coluna única, sem o layout de grade `repeat(auto-fill, minmax(340px, 1fr))`.

**Correção:** renomear no SCSS de `.cardsGrid` para `.cardGrid`, ou corrigir o JSX para `styles.cardsGrid`.

---

## 🟡 Moderado — Prejudica a experiência mas não quebra

---

### 8. `CashFlowChart.tsx` — ticks do eixo XAxis/YAxis com cor hardcoded `#8888AA`

**Arquivo:** `frontend/src/components/Dashboard/CashFlowChart.tsx`  
**Linhas:** XAxis `tick={{ fill: '#8888AA' }}` e YAxis `tick={{ fill: '#8888AA' }}`

No tema claro, `#8888AA` sobre background `#FAF9FF` resulta em contraste fraco (~2.8:1, abaixo do mínimo WCAG AA de 4.5:1 para texto pequeno de 11px). A mesma cor hardcoded aparece também em `WaterfallChart.tsx`, `AnalyticsDashboard.tsx` (BarChart, LineChart, RadialBarChart), e `RelatorioPage.tsx`.

O `CashFlowChart` faz o tooltip corretamente com tokens; os ticks deveriam seguir o mesmo padrão.

**Correção:** usar CSS var:
```tsx
tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
```
No tema claro, `--color-text-muted` é `#9B9BB0`, que oferece contraste melhor sobre o fundo claro.

---

### 9. `GoalProgress.tsx` + `GoalProgress.module.scss` — estrutura de classes diverge completamente do JSX

**Arquivo:** `frontend/src/components/Analytics/GoalProgress.tsx` + `GoalProgress.module.scss`

O módulo SCSS define seletores para a **versão antiga** do componente (`.row`, `.rowHeader`, `.rowLeft`, `.categoryName`, `.spent`, `.limit`, `.badge`, `.barFill`, `.pct`, `.remaining`, `.form`, `.addBtn`). O TSX atual usa uma **grade de mini-cards** com seletores completamente diferentes: `.grid`, `.goalCard`, `.goalCategory`, `.goalValues`, `.goalBadge`, `.goalRemaining`, `.ring`, `.ringFill`, `.skeletonCard`, `.formCard`, `.formTitle`, `.formCategoryLocked`, `.formAmountRow`, `.formPrefix`, `.addCard`, `.addIcon`, `.addLabel`, `.emptyHint`, `.editBtn`, `.cardActions`.

Praticamente nenhum dos seletores do SCSS existente se aplica ao TSX atual. O componente renderiza sem estilos de card, sem o layout em grid, sem o anel circular estilizado corretamente, sem os badges de status coloridos.

**Correção:** reescrever `GoalProgress.module.scss` para corresponder ao JSX atual (com `@use` no topo). Seletores mínimos necessários:

```scss
@use '../../styles/variables' as *;
@use '../../styles/mixins' as *;

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: $space-3;
}

.goalCard {
  @include flex-col;
  align-items: center;
  gap: $space-2;
  padding: $space-4;
  background: var(--color-bg-elevated);
  border: 1px solid $color-border;
  border-radius: $radius-xl;
  position: relative;
  transition: border-color $transition-base;

  &.ok       { border-color: rgba(0, 217, 163, 0.25); }
  &.warning  { border-color: rgba(245, 158, 11, 0.3); background: rgba(245,158,11,0.05); }
  &.exceeded { border-color: $color-expense-border; background: $color-expense-bg; }
}

.goalCategory {
  font-size: 0.72rem;
  font-weight: 700;
  color: $color-text-primary;
  text-align: center;
  @include truncate;
  max-width: 100%;
}

.goalValues {
  font-size: 0.68rem;
  color: $color-text-muted;
  text-align: center;
}

.goalValuesSep { color: $color-text-muted; }

.goalBadge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.62rem;
  font-weight: 700;
  padding: 2px $space-2;
  border-radius: $radius-full;
  background: $color-expense-bg;
  color: $color-expense;
  border: 1px solid $color-expense-border;
  &.goalBadgeWarning { background: rgba(245,158,11,0.1); color: #F59E0B; border-color: rgba(245,158,11,0.3); }
}

.goalRemaining {
  font-size: 0.65rem;
  color: $color-text-muted;
  text-align: center;
}

.cardActions {
  position: absolute;
  top: $space-2;
  right: $space-2;
  display: flex;
  gap: 2px;
}

.editBtn, .removeBtn {
  @include flex-center;
  width: 20px; height: 20px;
  border-radius: $radius-sm;
  border: none;
  background: transparent;
  color: $color-text-muted;
  cursor: pointer;
  transition: all $transition-fast;
  &:hover { background: rgba(255,255,255,0.08); color: $color-text-secondary; }
}
.removeBtn:hover { background: $color-expense-bg; color: $color-expense; }

.addCard {
  @include flex-col;
  @include flex-center;
  gap: $space-2;
  padding: $space-4;
  background: transparent;
  border: 2px dashed $color-border-medium;
  border-radius: $radius-xl;
  cursor: pointer;
  transition: all $transition-fast;
  &:hover { border-color: var(--color-accent); background: $color-accent-dim; }
}

.addIcon { color: $color-text-muted; }
.addLabel { font-size: 0.72rem; color: $color-text-muted; font-weight: 600; }

.formCard {
  @include flex-col;
  gap: $space-3;
  padding: $space-4;
  background: var(--color-bg-elevated);
  border: 2px dashed $color-border-medium;
  border-radius: $radius-xl;
}
.formTitle { font-size: 0.72rem; font-weight: 700; color: $color-text-muted; }
.formCategoryLocked { font-size: 0.82rem; font-weight: 600; color: $color-text-primary; }
.formSelect { @include input-base; font-size: 0.82rem; }
.formAmountRow { display: flex; align-items: center; gap: $space-2; }
.formPrefix { font-size: 0.75rem; color: $color-text-muted; }
.formInput { @include input-base; flex: 1; font-size: 0.82rem; }
.formError { font-size: 0.75rem; color: $color-expense; background: $color-expense-bg; border: 1px solid $color-expense-border; border-radius: $radius-md; padding: $space-2 $space-3; }
.formActions { display: flex; gap: $space-2; justify-content: flex-end; }

.cancelBtn { @include btn-base; font-size: 0.78rem; color: $color-text-muted; background: rgba(255,255,255,0.04); border: 1px solid $color-border; border-radius: $radius-full; }
.saveBtn { @include btn-base; font-size: 0.78rem; background: $color-accent; color: #fff; border-radius: $radius-full; &:hover:not(:disabled) { filter: brightness(1.1); } &:disabled { opacity: 0.5; cursor: not-allowed; } }

.skeletonCard { height: 160px; border-radius: $radius-xl; }
.emptyHint { grid-column: 1 / -1; font-size: 0.78rem; color: $color-text-muted; text-align: center; padding: $space-4; }

.ring { display: block; }
.ringFill { transition: stroke-dashoffset 0.6s cubic-bezier(0.4,0,0.2,1); }
```

---

### 10. `FinancialHeatmap.tsx` — célula vazia usa `rgba(255,255,255,0.04)` hardcoded, invisível no tema claro

**Arquivo:** `frontend/src/components/Dashboard/FinancialHeatmap.tsx`  
**Linhas:** `style={{ background: level === 0 ? 'rgba(255,255,255,0.04)' : ... }}`

No tema claro, `rgba(255,255,255,0.04)` sobre fundo `#FAF9FF` é **completamente invisível**. A grade inteira de dias sem gasto some — o heatmap parece vazio. O mesmo valor hardcoded aparece na legenda do heatmap.

O `CircularProgress` em `GoalProgress.tsx` tem o mesmo problema:
```tsx
stroke="rgba(255,255,255,0.12)"  // track do anel — invisível no claro
```

**Correção no Heatmap:**
```tsx
// No componente, passar a cor via CSS var ou usar token do módulo SCSS
style={{
  background: level === 0
    ? 'var(--color-bg-elevated)'      // visível em ambos os temas
    : `rgba(232, 77, 61, ${OPACITIES[level]})`,
}}
```

**Correção no CircularProgress:**
```tsx
<circle stroke="var(--color-border-strong)" ... />  // ← track do anel
```

---

### 11. `RelatorioPage.module.scss` — `.monthRow` sem padding horizontal, texto colado na borda

**Arquivo:** `frontend/src/pages/RelatorioPage.module.scss`  
**Seletor:** `.monthRow`

```scss
.monthRow {
  padding: 10px 0;  // ← sem padding horizontal
  border-radius: $radius-lg;
  border: 1px solid $color-border;
}
```

A borda é aplicada mas não há espaçamento interno horizontal. O conteúdo das colunas (mês, valores) fica **encostado na borda do card** sem respiro. O `.monthHead` tem o mesmo problema — `padding: 10px 0` sem padding lateral.

**Correção:**
```scss
.monthRow  { padding: 8px 12px; }
.monthHead { padding: 6px 12px; }
```

---

### 12. `Dashboard.tsx` — seção S6 "Últimas Transações" com `style` inline, violando o módulo de estilos

**Arquivo:** `frontend/src/components/Dashboard/Dashboard.tsx`  
**Linhas:** bloco do `.premiumCard` da seção S6

```tsx
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
```

É o único `style` inline num componente que usa CSS modules para tudo mais. Não é um erro visual em si, mas o `marginBottom: 16` é inconsistente com o resto do painel que usa `$space-4` (16px) via token — se o token mudar, este fica para trás.

**Correção:** extrair para o SCSS existente como `.transactionListHeader` usando as classes já definidas (`.sectionTitle`, `.count`).

---

### 13. `AnalyticsDashboard.tsx` — botão "Exportar PDF" com todos os estilos inline

**Arquivo:** `frontend/src/components/Analytics/AnalyticsDashboard.tsx`  
**Linhas:** bloco do `<button>` de exportar (~linha 202)

O botão tem ~10 propriedades CSS inline, incluindo `borderRadius: '10px'` (valor não-token — o design system usa `$radius-md: 12px` ou `$radius-full`). Fica visualmente inconsistente com o botão "Exportar PDF" do `RelatorioPage` que usa a classe `.exportBtn` do módulo.

**Correção:** criar um seletor `.exportBtn` no `AnalyticsDashboard.module.scss`.

---

### 14. `CompromissosPage.tsx` — hover de botões usando `onMouseEnter`/`onMouseLeave` inline em vez de CSS

**Arquivo:** `frontend/src/pages/CompromissosPage.tsx`  
**Componente:** `CommitmentCard` — botões `.actionBtn`, `.payBtn`, `.undoBtn`

```tsx
onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.07)'; }}
onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
```

O SCSS do módulo já define `.actionBtn` com hover. Manipular `style` diretamente via JS bypassa o design system e não responde ao tema (a cor hardcoded `rgba(255,255,255,0.07)` é invisível no tema claro).

**Correção:** remover os handlers e usar apenas o CSS já definido no módulo, adicionando variantes se necessário.

---

## 🟢 Menor — Inconsistência mas funcional

---

### 15. Mistura de `$radius-xl` (20px) e `$radius-lg` (16px) sem critério claro

**Arquivos:** múltiplos

Cards do Dashboard principal usam `$radius-xl` (20px): `KpiCard`, `CategoryDonut`, `FinancialHeatmap`, `FinancialCalendar`, `InsightCard`, `UpcomingCommitments`, `premiumCard`.

`InsightCard.module.scss` usa `$radius-lg` para `.miniCard` (16px) — faz sentido pois é um card dentro de card.

Mas `TopItemsList.module.scss` (quando corrigido) precisará de decisão: card externo deve ser `$radius-xl` para consistir com os outros cards de seção do Analytics.

**Recomendação:** documentar: card de seção = `$radius-xl`, sub-card / item de lista = `$radius-lg`, badge/pill = `$radius-full`.

---

### 16. `AnalyticsKpiStrip` — `min-width` não definido nos `.miniCard`, valores longos vazam

**Arquivo:** `frontend/src/components/Analytics/AnalyticsKpiStrip.module.scss`  
**Seletor:** `.miniValue`

O valor `.miniValue` tem `overflow: hidden; text-overflow: ellipsis` mas `white-space: nowrap` — em telas menores que 1024px a grid cai para 3 colunas, e um valor como "R$ 12.345,67" em `font-size: 1rem` com `font-weight: 600` pode não caber em um card de ~200px. A truncagem acontece silenciosamente sem indicação visual de que o valor está cortado.

**Recomendação:** no breakpoint de 3 colunas, reduzir `font-size` do `.miniValue` para `0.875rem`, ou adicionar `title` attribute no TSX com o valor completo.

---

### 17. `TransacoesPage.module.scss` — `.chipRow` definido duas vezes

**Arquivo:** `frontend/src/pages/TransacoesPage.module.scss`

O seletor `.chipRow` aparece duas vezes no arquivo: uma na linha ~74 (versão simples) e outra nas linhas finais (versão com `overflow-x: auto` e scrollbar customizado). A segunda definição sobrescreve a primeira — a intenção parece ser apenas a segunda, mas deixa o código confuso.

**Correção:** remover a primeira definição (a versão mais simples sem scroll).

---

### 18. `Dashboard.module.scss` — `.headerLeft` vazio declarado sem conteúdo

**Arquivo:** `frontend/src/components/Dashboard/Dashboard.module.scss`  
**Linha:** `.headerLeft {}`

Seletor vazio sem propriedades. Pode ser removido — o elemento funciona apenas com a estrutura HTML sem classe aplicada, ou a intenção era adicionar algo.

---

### 19. `CashFlowChart.tsx` e `AnalyticsDashboard.tsx` — Legend com cor hardcoded `#8888AA`

**Arquivos:** `CashFlowChart.tsx`, `AnalyticsDashboard.tsx`

```tsx
<Legend wrapperStyle={{ fontSize: 12, color: '#8888AA', paddingTop: 8 }} />
```

No tema claro, `#8888AA` sobre fundo `#FAF9FF` tem contraste ~2.5:1 — abaixo do mínimo para texto de interface. Usar `var(--color-text-muted)` mantém o contraste adequado em ambos os temas.

---

### 20. `GoalProgress.tsx` — `CircularProgress` usa `fontSize="14"` SVG sem unidade relativa

**Arquivo:** `frontend/src/components/Analytics/GoalProgress.tsx`

```tsx
<text fontSize="14" fontWeight="800" fill={color}>
  {Math.round(percentage)}%
</text>
```

Em SVG, `fontSize="14"` é interpretado como `14px` — não escala com o zoom do sistema ou configurações de acessibilidade do usuário. Para percentuais de 3 dígitos (ex: `100%`), 14px dentro de um anel de `size=72` com `innerRadius=25px` fica apertado.

**Recomendação:** usar `fontSize="13"` ou considerar escalar o SVG proporcionalmente.

---

## Resumo de ações prioritárias

| Prioridade | Arquivo(s) | Ação |
|---|---|---|
| **1** | `GoalProgress.module.scss` | Adicionar `@use` no topo; reescrever seletores para corresponder ao JSX atual |
| **2** | `TopItemsList.module.scss` | Adicionar `@use` no topo |
| **3** | `AnalyticsKpiStrip.module.scss` | Substituir todos os tokens inexistentes por tokens do design system + adicionar `@use` |
| **4** | `CompromissosPage.tsx` + `.module.scss` | Renomear `cardsGrid` → `cardGrid` (ou vice-versa) para alinhar JSX e SCSS |
| **5** | `AnalyticsDashboard.tsx` + `RelatorioPage.tsx` | Substituir tooltips hardcoded por `var(--color-bg-modal)` + `var(--color-text-primary)` |
| **6** | `InsightCard.module.scss` | Substituir `rgba(var(--color-accent-rgb) / 0.12)` por `var(--color-accent-dim)` |
| **7** | `FinancialHeatmap.tsx` + `GoalProgress.tsx` | Substituir `rgba(255,255,255,0.04/0.12)` por tokens temáticos (`var(--color-bg-elevated)`, `var(--color-border-strong)`) |
| **8** | Todos os gráficos Recharts | Substituir `fill: '#8888AA'` nos ticks/legends por `var(--color-text-muted)` |
| **9** | `WaterfallChart.tsx` | Adicionar prop `title` e renderizar header interno; ou documentar wrapper obrigatório |
| **10** | `RelatorioPage.module.scss` | Adicionar `padding: 8px 12px` em `.monthRow` e `.monthHead` |
