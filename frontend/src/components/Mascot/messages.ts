// ============================================================
// messages.ts — banco de frases do Volty, organizadas por
// tela e "sentimento" dos dados (positivo, negativo, neutro etc).
// Uma frase é escolhida aleatoriamente dentro do grupo certo a
// cada troca de tela, para a interação não ficar repetitiva.
// ============================================================

export type MascotMood = 'happy' | 'warning' | 'alert' | 'neutral';

export interface MascotMessage {
  text: string;
  mood: MascotMood;
}

function pick(pool: string[], mood: MascotMood): MascotMessage {
  const text = pool[Math.floor(Math.random() * pool.length)];
  return { text, mood };
}

// ---- Dashboard ----

function formatCurrencyShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  if (Math.abs(value) >= 1_000)     return `R$ ${(value / 1_000).toFixed(1).replace('.', ',')} mil`;
  return `R$ ${value.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function getDashboardMessage(
  balance: number,
  count: number,
  periodLabel?: string,
  totalIncome?: number,
  totalExpenses?: number,
  savingsRate?: number,
): MascotMessage {
  const period = periodLabel ? ` em ${periodLabel}` : ' no período';

  if (count === 0) {
    return pick([
      'Ainda não vejo transações por aqui. Que tal cadastrar a primeira?',
      'Tudo limpo por enquanto! Comece adicionando receitas e despesas.',
    ], 'neutral');
  }

  if (balance > 0) {
    const pools: string[] = [
      `Saldo no azul${period}! Continue assim. 🎉`,
    ];
    if (savingsRate !== undefined && savingsRate > 0) {
      pools.push(`Você economizou ${savingsRate}%${period}. Muito bem!`);
    }
    if (totalIncome !== undefined && totalExpenses !== undefined) {
      pools.push(`Receitas de ${formatCurrencyShort(totalIncome)} contra despesas de ${formatCurrencyShort(totalExpenses)}${period}. Positivo! 👍`);
    }
    return pick(pools, 'happy');
  }

  if (balance < 0) {
    const pools: string[] = [
      `Opa, saldo negativo de ${formatCurrencyShort(Math.abs(balance))}${period}. Bora revisar as despesas?`,
    ];
    if (totalExpenses !== undefined && totalIncome !== undefined) {
      pools.push(`As despesas (${formatCurrencyShort(totalExpenses)}) passaram as receitas (${formatCurrencyShort(totalIncome)})${period}.`);
    }
    pools.push(`Hmm, saldo no vermelho${period}. Dá uma olhada nos gastos quando puder.`);
    return pick(pools, 'alert');
  }

  return pick([`Saldo zerado${period} -- nem pra frente, nem pra trás.`], 'neutral');
}

// ---- Analytics ----
const analyticsCritical = (title: string) => [
  `Notei um gasto que cresceu bastante: ${title}. Vale a pena conferir.`,
  `De olho: "${title}" subiu bem em relação ao mês anterior.`,
];

const analyticsProjectionPositive = [
  'Projeção animadora pro próximo mês! As contas seguem equilibradas.',
  'Se mantiver o ritmo, o próximo mês deve fechar bem.',
  'Boa notícia: a tendência financeira está positiva.',
];

const analyticsProjectionNegative = [
  'A projeção pro próximo mês está apertada. Vale revisar os gastos fixos.',
  'Cuidado: a tendência dos próximos meses não está tão favorável.',
];

const analyticsNeutral = [
  'Suas finanças estão sob controle por aqui. 👍',
  'Tudo tranquilo com os números deste período.',
];

export function getAnalyticsMessage(
  hasCritical: boolean,
  criticalTitle: string | undefined,
  projectionTrend: 'positive' | 'negative' | 'neutral' | undefined,
): MascotMessage {
  if (hasCritical && criticalTitle) return pick(analyticsCritical(criticalTitle), 'warning');
  if (projectionTrend === 'negative') return pick(analyticsProjectionNegative, 'alert');
  if (projectionTrend === 'positive') return pick(analyticsProjectionPositive, 'happy');
  return pick(analyticsNeutral, 'neutral');
}

// ---- Compromissos ----
const commitmentCompleted = (name: string) => [
  `Parabéns! Você quitou "${name}"! Uma dívida menos pra carregar. 🎉`,
  `Dívida zerada: "${name}" foi totalmente paga. Muito bem!`,
];

const commitmentAlmostThere = (name: string) => [
  `Você está quase lá! "${name}" já está quase 100% pago.`,
  `Reta final: faltam poucas parcelas pra quitar "${name}".`,
];

const commitmentHeavyBurden = [
  'O custo mensal dos seus compromissos está pesado. Vale revisar prioridades.',
  'Bastante coisa em aberto por aqui -- foco em quitar uma de cada vez.',
];

const commitmentNeutral = [
  'Cada parcela paga é um passo mais perto da quitação. 💪',
  'Seus compromissos estão sob controle por aqui.',
];

const commitmentEmpty = [
  'Nenhum compromisso de longo prazo cadastrado. Tudo livre por aqui!',
];

export function getCommitmentsMessage(
  completedName: string | undefined,
  almostThereName: string | undefined,
  monthlyBurdenHigh: boolean,
  hasAny: boolean,
): MascotMessage {
  if (completedName)   return pick(commitmentCompleted(completedName), 'happy');
  if (almostThereName) return pick(commitmentAlmostThere(almostThereName), 'happy');
  if (!hasAny)          return pick(commitmentEmpty, 'neutral');
  if (monthlyBurdenHigh) return pick(commitmentHeavyBurden, 'warning');
  return pick(commitmentNeutral, 'neutral');
}

// ---- Relatório Anual ----
const annualGreatYear = [
  'Que ano! A maioria dos meses fechou no positivo. 🎉',
  'Ano sólido nas finanças -- mais meses no azul do que no vermelho.',
];

const annualToughYear = [
  'O ano teve mais meses no vermelho que no azul. Vamos virar esse jogo?',
  'Notei vários meses negativos nesse ano -- bom momento pra revisar hábitos.',
];

const annualGoodSavings = [
  'Sua taxa de poupança do ano está ótima. Continue assim!',
  'Você guardou uma boa parte do que ganhou esse ano. 👏',
];

const annualLowSavings = [
  'A taxa de poupança do ano ficou baixa. Pequenos ajustes mensais já ajudam.',
];

const annualNotEnoughData = [
  'Ainda não tenho dados suficientes desse ano pra uma análise completa.',
];

const annualNeutral = [
  'O ano teve seus altos e baixos, como todo ano tem. 📊',
];

export function getAnnualReportMessage(
  monthsWithData: number,
  positiveMonths: number,
  negativeMonths: number,
  savingsRate: number,
): MascotMessage {
  if (monthsWithData === 0) return pick(annualNotEnoughData, 'neutral');
  if (positiveMonths > negativeMonths * 2) return pick(annualGreatYear, 'happy');
  if (negativeMonths > positiveMonths)     return pick(annualToughYear, 'alert');
  if (savingsRate >= 15) return pick(annualGoodSavings, 'happy');
  if (savingsRate < 0)   return pick(annualLowSavings, 'warning');
  return pick(annualNeutral, 'neutral');
}

// ---- Mensagens genéricas para as demais telas ----
const genericByView: Record<string, string[]> = {
  transacoes: [
    'Aqui você acompanha tudo o que entrou e saiu. 📋',
    'Dica: use as tags pra organizar melhor seus lançamentos.',
  ],
  settings: [
    'Por aqui você ajusta categorias e usuários do sistema.',
    'Qualquer ajuste fino do sistema mora por aqui.',
  ],
};

export function getGenericMessage(view: string): MascotMessage | null {
  const pool = genericByView[view];
  if (!pool) return null;
  return pick(pool, 'neutral');
}
