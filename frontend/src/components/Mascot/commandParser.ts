// ============================================================
// commandParser.ts — interpreta comandos em português digitados
// pelo usuário e executa a ação correspondente no sistema.
//
// Abordagem "Caminho A": reconhecimento por padrões/palavras-chave
// (sem IA externa, sem custo de API). Funciona bem para frases
// próximas dos exemplos suportados; fora disso, retorna uma
// mensagem de "não entendi" com sugestões.
// ============================================================

import { transactionService } from '@/services/transactionService';
import { categoryService }    from '@/services/categoryService';
import { goalService }        from '@/services/goalService';
import { commitmentService }  from '@/services/commitmentService';
import { walletService }      from '@/services/walletService';
import { formatCurrency }     from '@/utils/format';
import type { MascotMood } from './messages';

export interface CommandResult {
  text: string;
  mood: MascotMood;
}

// ---- Normalização de texto para matching robusto ----
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // remove acentos
}

// ---- Extração de valor monetário ----
// Aceita "R$ 50", "50,00", "50.00 reais", etc. Pega o primeiro número da frase.
function extractAmount(raw: string): number | null {
  const match = raw.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!match) return null;
  const value = parseFloat(match[1].replace(',', '.'));
  return isNaN(value) ? null : value;
}

// ---- Extração de data ----
function extractDate(normalized: string): string {
  const today = new Date();
  if (normalized.includes('ontem')) {
    today.setDate(today.getDate() - 1);
  }
  // "hoje" ou ausência de palavra de data -> usa hoje mesmo
  return today.toISOString().substring(0, 10);
}

// ---- Encontra a categoria mais provável dentro do texto ----
function findCategory(normalized: string, categories: { name: string }[]): string | null {
  for (const cat of categories) {
    const catNorm = normalize(cat.name);
    if (normalized.includes(catNorm)) return cat.name;
  }
  return null;
}

// ---- Encontra um compromisso pelo nome dentro do texto ----
function findCommitment<T extends { name: string }>(normalized: string, items: T[]): T | null {
  for (const item of items) {
    const nameNorm = normalize(item.name);
    // Compara por palavras -- qualquer palavra significativa do nome
    // (>=4 letras) presente no texto já conta como match.
    const words = nameNorm.split(/\s+/).filter(w => w.length >= 4);
    if (words.some(w => normalized.includes(w))) return item;
  }
  return null;
}

const EXPENSE_VERBS = ['gastei', 'paguei', 'comprei', 'lancei despesa', 'lanca despesa', 'saiu', 'gasto de'];
const INCOME_VERBS  = ['recebi', 'ganhei', 'lancei receita', 'lanca receita', 'entrou', 'caiu na conta', 'caiu'];
const QUERY_BALANCE = ['qual meu saldo', 'quanto tenho', 'meu saldo', 'saldo da carteira'];
const QUERY_SPENT   = ['quanto gastei', 'quanto eu gastei', 'quanto recebi', 'quanto eu recebi'];
const QUERY_GOALS   = ['como estao minhas metas', 'como estão minhas metas', 'minhas metas', 'status das metas'];
const PAY_VERBS      = ['pague a parcela', 'paguei a parcela', 'marca parcela', 'abater parcela', 'quitei parcela', 'abate parcela'];
const GOAL_KEYWORDS   = ['meta', 'limite'];

// ---- Função principal: interpreta e executa ----
export async function parseAndExecute(rawText: string): Promise<CommandResult> {
  const text = normalize(rawText.trim());
  if (!text) {
    return { text: 'Pode repetir? Não recebi nenhum texto.', mood: 'neutral' };
  }

  try {
    // ---- 1. Consulta de saldo ----
    if (QUERY_BALANCE.some(p => text.includes(p))) {
      const wallet = await walletService.get();
      return {
        text: `Sua carteira está com ${formatCurrency(wallet.balance)} no momento.`,
        mood: wallet.balance >= 0 ? 'happy' : 'alert',
      };
    }

    // ---- 2. Consulta de gastos/receitas do período ----
    if (QUERY_SPENT.some(p => text.includes(p))) {
      const summary = await transactionService.getSummary();
      const wantsIncome = text.includes('recebi');
      const value = wantsIncome ? summary.total_income : summary.total_expenses;
      const label = wantsIncome ? 'recebeu' : 'gastou';
      return {
        text: `Você ${label} ${formatCurrency(value)} no período atual.`,
        mood: 'neutral',
      };
    }

    // ---- 3. Consulta de metas ----
    if (QUERY_GOALS.some(p => text.includes(p))) {
      const goals = await goalService.getAll();
      if (goals.length === 0) {
        return { text: 'Você ainda não tem metas cadastradas.', mood: 'neutral' };
      }
      const exceeded = goals.filter(g => g.status === 'exceeded').length;
      if (exceeded > 0) {
        return {
          text: `Você tem ${goals.length} meta(s), sendo ${exceeded} excedida(s). Vale revisar!`,
          mood: 'warning',
        };
      }
      return { text: `Suas ${goals.length} meta(s) estão dentro do esperado. 👍`, mood: 'happy' };
    }

    // ---- 4. Pagar parcela de compromisso ----
    if (PAY_VERBS.some(p => text.includes(p))) {
      const commitments = await commitmentService.getAll();
      const active = commitments.filter(c => c.status === 'active');
      const match = findCommitment(text, active);

      if (!match && active.length === 1) {
        // só um compromisso ativo -- assume que é esse, mesmo sem nome explícito
        const updated = await commitmentService.pay(active[0].id);
        return {
          text: `Parcela de "${active[0].name}" abatida! Faltam ${updated.total_installments - updated.paid_installments}.`,
          mood: 'happy',
        };
      }
      if (!match) {
        return {
          text: 'Não identifiquei qual compromisso você quer pagar. Tente citar o nome, ex: "paguei a parcela do empréstimo Nubank".',
          mood: 'neutral',
        };
      }
      const updated = await commitmentService.pay(match.id);
      const remaining = updated.total_installments - updated.paid_installments;
      return {
        text: remaining === 0
          ? `Quitado! "${match.name}" foi totalmente pago. 🎉`
          : `Parcela de "${match.name}" abatida! Faltam ${remaining}.`,
        mood: 'happy',
      };
    }

    // ---- 5. Criar meta ----
    if (GOAL_KEYWORDS.some(k => text.includes(k))) {
      const amount = extractAmount(text);
      if (!amount) {
        return { text: 'Não entendi o valor da meta. Tente: "cria uma meta de 500 para transporte".', mood: 'neutral' };
      }
      const categories = await categoryService.getAll('expense');
      const category = findCategory(text, categories);
      if (!category) {
        return {
          text: 'Não identifiquei a categoria da meta. Diga o nome de uma categoria existente, ex: "meta de 300 em lazer".',
          mood: 'neutral',
        };
      }
      await goalService.upsert({ category, limit_amount: amount });
      return { text: `Meta criada: ${category} com limite de ${formatCurrency(amount)}.`, mood: 'happy' };
    }

    // ---- 6. Criar transação (despesa ou receita) ----
    const isExpense = EXPENSE_VERBS.some(v => text.includes(v));
    const isIncome  = INCOME_VERBS.some(v => text.includes(v));

    if (isExpense || isIncome) {
      const amount = extractAmount(text);
      if (!amount) {
        return { text: 'Não consegui identificar o valor. Tente: "gastei 50 reais em alimentação hoje".', mood: 'neutral' };
      }

      const type = isExpense ? 'expense' : 'income';
      const categories = await categoryService.getAll(type);
      const category = findCategory(text, categories) ?? (categories[0]?.name ?? 'Outros');
      const date = extractDate(text);

      await transactionService.create({
        title      : category,
        amount,
        type,
        category,
        description: `Lançado via Claudinho: "${rawText}"`,
        date,
      });

      const verb = isExpense ? 'Despesa' : 'Receita';
      return {
        text: `${verb} de ${formatCurrency(amount)} lançada em "${category}"! ✅`,
        mood: isExpense ? 'neutral' : 'happy',
      };
    }

    // ---- Não reconhecido ----
    return {
      text: 'Não entendi esse comando ainda. Tente algo como "gastei 30 em mercado hoje" ou "qual meu saldo".',
      mood: 'neutral',
    };
  } catch (err) {
    return {
      text: err instanceof Error ? `Algo deu errado: ${err.message}` : 'Algo deu errado ao executar isso.',
      mood: 'alert',
    };
  }
}
