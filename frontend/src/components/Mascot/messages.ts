// ============================================================
// messages.ts — banco de frases do Claudinho, organizadas por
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
const dashboardPositive = [
  'Saldo no azul esse período! Continue assim. 🎉',
  'Boa! Suas receitas estão superando as despesas.',
  'Mandou bem, as contas estão equilibradas por aqui.',
];

const dashboardNegative = [
  'Opa, o saldo ficou negativo no período. Bora revisar as despesas?',
  'Atenção: as despesas passaram as receitas por aqui.',
  'Hmm, saldo no vermelho. Dá uma olhada nos gastos quando puder.',
];

const dashboardEmpty = [
  'Ainda não vejo transações por aqui. Que tal cadastrar a primeira?',
  'Tudo limpo por enquanto! Comece adicionando receitas e despesas.',
];

export function getDashboardMessage(balance: number, count: number): MascotMessage {
  if (count === 0) return pick(dashboardEmpty, 'neutral');
  if (balance > 0)  return pick(dashboardPositive, 'happy');
  if (balance < 0)  return pick(dashboardNegative, 'alert');
  return pick(['Saldo zerado por aqui -- nem pra frente, nem pra trás.'], 'neutral');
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

// ---- Mensagens genéricas para as demais telas ----
const genericByView: Record<string, string[]> = {
  transacoes: [
    'Aqui você acompanha tudo o que entrou e saiu. 📋',
    'Dica: use as tags pra organizar melhor seus lançamentos.',
  ],
  relatorio: [
    'O relatório anual conta a história completa do seu ano. 📊',
    'Dá pra exportar esse relatório em PDF, se precisar.',
  ],
  compromissos: [
    'Aqui ficam seus compromissos de longo prazo. Boa gestão! 💪',
    'Cada parcela paga é um passo mais perto da quitação.',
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
