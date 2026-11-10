// ============================================================
// categoryIcons — banco centralizado de ícones para categorias.
//
// Uso:
//   import { getCategoryIcon, CATEGORY_ICON_MAP, ICON_BANK } from '@/utils/categoryIcons';
//
//   // Resolver ícone de uma categoria pelo nome (com fallback)
//   const icon = getCategoryIcon('Alimentação', 'expense', 16);
//
//   // Resolver ícone pelo id salvo na categoria
//   const icon = getCategoryIconById('shopping-cart', 16);
// ============================================================

import React from 'react';
import {
  // Despesas
  ShoppingCart,       // Alimentação / Mercado
  Car,                // Transporte / Combustível
  Home,               // Moradia / Aluguel
  Heart,              // Saúde / Plano de Saúde
  BookOpen,           // Educação / Cursos
  Gamepad2,           // Lazer / Entretenimento
  Shirt,              // Vestuário / Roupas
  Tv,                 // Assinaturas / Streaming
  CreditCard,         // Cartão de Crédito
  Landmark,           // Empréstimos / Financiamento
  Wifi,               // Conta de Internet
  Zap,                // Conta de Luz / Energia
  Flame,              // Conta de Gás
  Building2,          // Condomínio / IPTU
  Stethoscope,        // Médico / Hospital
  Pill,               // Farmácia / Remédios
  Dumbbell,           // Academia / Esportes
  UtensilsCrossed,    // Restaurante / Alimentação fora
  Coffee,             // Café / Padaria
  Music,              // Shows / Música
  Film,               // Cinema / Netflix
  Plane,              // Viagens / Passagens
  Bus,                // Ônibus / Metrô
  Fuel,               // Combustível
  Wrench,             // Manutenção / Reparos
  Scissors,           // Cabeleireiro / Beleza
  PawPrint,           // Pet / Animal
  Baby,               // Bebê / Filhos
  GraduationCap,      // Escola / Faculdade
  Package,            // Compras online
  Store,              // Mercado / Supermercado
  Handshake,          // Consórcio
  AlertTriangle,      // Multa / Imprevisto

  // Receitas
  DollarSign,         // Salário
  Briefcase,          // Freelance / PJ
  TrendingUp,         // Investimentos
  Gift,               // Presente / Bônus
  BarChart2,          // Dividendos / Rendimentos
  Wallet,             // Transferência recebida
  PiggyBank,          // Poupança / Reserva
  Building,           // Aluguel recebido
  Star,               // Prêmio / Cashback
  RefreshCw,          // Reembolso / Devolução
  ArrowDownCircle,    // Entrada / Depósito

  // Neutros / Outros
  Tag,                // Outros / Genérico
  HelpCircle,         // Desconhecido
  List,               // Lista / Geral
  Receipt,            // Lançamentos
  FileText,           // Relatório
  LayoutDashboard,    // Dashboard
  ArrowUpCircle,      // Saída
  TrendingDown,       // Re-export para uso externo
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────
// ICON BANK — todos os ícones disponíveis para seleção
// ─────────────────────────────────────────────────────────────

export interface IconBankEntry {
  id      : string;       // identificador salvo no banco de dados
  label   : string;       // nome amigável exibido ao usuário
  icon    : (size?: number) => React.ReactElement;
  group   : 'expense' | 'income' | 'both';
}

export const ICON_BANK: IconBankEntry[] = [
  // ── Despesas ────────────────────────────────────────────
  { id: 'shopping-cart',   label: 'Alimentação',      icon: (s=16) => <ShoppingCart      size={s} />, group: 'expense' },
  { id: 'store',           label: 'Supermercado',     icon: (s=16) => <Store             size={s} />, group: 'expense' },
  { id: 'utensils',        label: 'Restaurante',      icon: (s=16) => <UtensilsCrossed   size={s} />, group: 'expense' },
  { id: 'coffee',          label: 'Café / Padaria',   icon: (s=16) => <Coffee            size={s} />, group: 'expense' },
  { id: 'car',             label: 'Transporte',       icon: (s=16) => <Car               size={s} />, group: 'expense' },
  { id: 'fuel',            label: 'Combustível',      icon: (s=16) => <Fuel              size={s} />, group: 'expense' },
  { id: 'bus',             label: 'Ônibus / Metrô',   icon: (s=16) => <Bus               size={s} />, group: 'expense' },
  { id: 'home',            label: 'Moradia',          icon: (s=16) => <Home              size={s} />, group: 'expense' },
  { id: 'building2',       label: 'Condomínio',       icon: (s=16) => <Building2         size={s} />, group: 'expense' },
  { id: 'zap',             label: 'Conta de Luz',     icon: (s=16) => <Zap               size={s} />, group: 'expense' },
  { id: 'flame',           label: 'Conta de Gás',     icon: (s=16) => <Flame             size={s} />, group: 'expense' },
  { id: 'wifi',            label: 'Internet',         icon: (s=16) => <Wifi              size={s} />, group: 'expense' },
  { id: 'heart',           label: 'Saúde',            icon: (s=16) => <Heart             size={s} />, group: 'expense' },
  { id: 'stethoscope',     label: 'Médico',           icon: (s=16) => <Stethoscope       size={s} />, group: 'expense' },
  { id: 'pill',            label: 'Farmácia',         icon: (s=16) => <Pill              size={s} />, group: 'expense' },
  { id: 'dumbbell',        label: 'Academia',         icon: (s=16) => <Dumbbell          size={s} />, group: 'expense' },
  { id: 'book-open',       label: 'Educação',         icon: (s=16) => <BookOpen          size={s} />, group: 'expense' },
  { id: 'graduation-cap',  label: 'Escola',           icon: (s=16) => <GraduationCap     size={s} />, group: 'expense' },
  { id: 'gamepad2',        label: 'Lazer',            icon: (s=16) => <Gamepad2          size={s} />, group: 'expense' },
  { id: 'film',            label: 'Cinema',           icon: (s=16) => <Film              size={s} />, group: 'expense' },
  { id: 'music',           label: 'Shows / Música',   icon: (s=16) => <Music             size={s} />, group: 'expense' },
  { id: 'plane',           label: 'Viagens',          icon: (s=16) => <Plane             size={s} />, group: 'expense' },
  { id: 'shirt',           label: 'Vestuário',        icon: (s=16) => <Shirt             size={s} />, group: 'expense' },
  { id: 'scissors',        label: 'Beleza',           icon: (s=16) => <Scissors          size={s} />, group: 'expense' },
  { id: 'tv',              label: 'Assinaturas',      icon: (s=16) => <Tv                size={s} />, group: 'expense' },
  { id: 'credit-card',     label: 'Cartão de Crédito',icon: (s=16) => <CreditCard        size={s} />, group: 'expense' },
  { id: 'landmark',        label: 'Empréstimo',       icon: (s=16) => <Landmark          size={s} />, group: 'expense' },
  { id: 'handshake',       label: 'Consórcio',        icon: (s=16) => <Handshake         size={s} />, group: 'expense' },
  { id: 'wrench',          label: 'Manutenção',       icon: (s=16) => <Wrench            size={s} />, group: 'expense' },
  { id: 'package',         label: 'Compras Online',   icon: (s=16) => <Package           size={s} />, group: 'expense' },
  { id: 'paw-print',       label: 'Pet',              icon: (s=16) => <PawPrint          size={s} />, group: 'expense' },
  { id: 'baby',            label: 'Filhos / Bebê',    icon: (s=16) => <Baby              size={s} />, group: 'expense' },
  { id: 'alert-triangle',  label: 'Imprevisto',       icon: (s=16) => <AlertTriangle     size={s} />, group: 'expense' },

  // ── Receitas ────────────────────────────────────────────
  { id: 'dollar-sign',     label: 'Salário',          icon: (s=16) => <DollarSign        size={s} />, group: 'income'  },
  { id: 'briefcase',       label: 'Freelance / PJ',   icon: (s=16) => <Briefcase         size={s} />, group: 'income'  },
  { id: 'trending-up',     label: 'Investimentos',    icon: (s=16) => <TrendingUp        size={s} />, group: 'income'  },
  { id: 'bar-chart2',      label: 'Dividendos',       icon: (s=16) => <BarChart2         size={s} />, group: 'income'  },
  { id: 'gift',            label: 'Presente / Bônus', icon: (s=16) => <Gift              size={s} />, group: 'income'  },
  { id: 'building',        label: 'Aluguel Recebido', icon: (s=16) => <Building          size={s} />, group: 'income'  },
  { id: 'piggy-bank',      label: 'Poupança',         icon: (s=16) => <PiggyBank         size={s} />, group: 'income'  },
  { id: 'star',            label: 'Prêmio / Cashback',icon: (s=16) => <Star              size={s} />, group: 'income'  },
  { id: 'refresh-cw',      label: 'Reembolso',        icon: (s=16) => <RefreshCw         size={s} />, group: 'income'  },
  { id: 'wallet',          label: 'Transferência',    icon: (s=16) => <Wallet            size={s} />, group: 'income'  },
  { id: 'arrow-down-circle', label: 'Depósito',       icon: (s=16) => <ArrowDownCircle   size={s} />, group: 'income'  },

  // ── Ambos ───────────────────────────────────────────────
  { id: 'tag',             label: 'Outros / Geral',   icon: (s=16) => <Tag               size={s} />, group: 'both'    },
  { id: 'receipt',         label: 'Lançamento',       icon: (s=16) => <Receipt           size={s} />, group: 'both'    },
  { id: 'list',            label: 'Lista',            icon: (s=16) => <List              size={s} />, group: 'both'    },
];

// Mapa rápido id → entry
export const ICON_BANK_MAP: Record<string, IconBankEntry> = Object.fromEntries(
  ICON_BANK.map(e => [e.id, e])
);

// ─────────────────────────────────────────────────────────────
// Mapeamento de nome de categoria → id de ícone (autodetect)
// ─────────────────────────────────────────────────────────────

const CATEGORY_NAME_TO_ICON_ID: Record<string, string> = {
  // Despesas comuns
  'Alimentação'                  : 'shopping-cart',
  'Mercado'                      : 'store',
  'Supermercado'                 : 'store',
  'Restaurante'                  : 'utensils',
  'Café'                         : 'coffee',
  'Padaria'                      : 'coffee',
  'Transporte'                   : 'car',
  'Combustível'                  : 'fuel',
  'Gasolina'                     : 'fuel',
  'Ônibus'                       : 'bus',
  'Metrô'                        : 'bus',
  'Moradia'                      : 'home',
  'Aluguel'                      : 'home',
  'Boleto Aluguel'               : 'home',
  'Condomínio'                   : 'building2',
  'Boleto Condomínio'            : 'building2',
  'Conta de Luz'                 : 'zap',
  'Energia'                      : 'zap',
  'Conta de Gás'                 : 'flame',
  'Gás'                          : 'flame',
  'Conta de Internet'            : 'wifi',
  'Internet'                     : 'wifi',
  'Saúde'                        : 'heart',
  'Plano de Saúde'               : 'stethoscope',
  'Médico'                       : 'stethoscope',
  'Farmácia'                     : 'pill',
  'Remédios'                     : 'pill',
  'Academia'                     : 'dumbbell',
  'Educação'                     : 'book-open',
  'Escola'                       : 'graduation-cap',
  'Faculdade'                    : 'graduation-cap',
  'Lazer'                        : 'gamepad2',
  'Entretenimento'               : 'gamepad2',
  'Cinema'                       : 'film',
  'Shows'                        : 'music',
  'Viagens'                      : 'plane',
  'Vestuário'                    : 'shirt',
  'Roupas'                       : 'shirt',
  'Beleza'                       : 'scissors',
  'Cabeleireiro'                 : 'scissors',
  'Assinaturas'                  : 'tv',
  'Streaming'                    : 'tv',
  'Cartão de Crédito'            : 'credit-card',
  'Cartão de Crédito - Bradesco' : 'credit-card',
  'Cartão de Crédito - Nubank'   : 'credit-card',
  'Cartão de Crédito - Mercado Pago': 'credit-card',
  'Empréstimos'                  : 'landmark',
  'Empréstimo'                   : 'landmark',
  'Financiamento'                : 'landmark',
  'Consórcio'                    : 'handshake',
  'Manutenção'                   : 'wrench',
  'Reparos'                      : 'wrench',
  'Compras Online'               : 'package',
  'Pet'                          : 'paw-print',
  'Animal'                       : 'paw-print',
  'Filhos'                       : 'baby',
  'Bebê'                         : 'baby',
  'Imprevisto'                   : 'alert-triangle',
  'Multa'                        : 'alert-triangle',

  // Receitas comuns
  'Salário'                      : 'dollar-sign',
  'Freelance'                    : 'briefcase',
  'PJ'                           : 'briefcase',
  'Investimentos'                : 'trending-up',
  'Dividendos'                   : 'bar-chart2',
  'Rendimentos'                  : 'bar-chart2',
  'Presente'                     : 'gift',
  'Bônus'                        : 'gift',
  'Aluguel Recebido'             : 'building',
  'Poupança'                     : 'piggy-bank',
  'Prêmio'                       : 'star',
  'Cashback'                     : 'star',
  'Reembolso'                    : 'refresh-cw',
  'Devolução'                    : 'refresh-cw',
  'Transferência'                : 'wallet',
  'Depósito'                     : 'arrow-down-circle',

  // Genérico
  'Outros'                       : 'tag',
};

// ─────────────────────────────────────────────────────────────
// Helpers públicos
// ─────────────────────────────────────────────────────────────

/**
 * Ícone padrão para despesa (sem mapeamento).
 * Retorna uma tag com ponto vermelho estilizado via JSX.
 */
export function getDefaultExpenseIcon(size = 16): React.ReactElement {
  return <Tag size={size} />;
}

/**
 * Ícone padrão para receita (sem mapeamento).
 */
export function getDefaultIncomeIcon(size = 16): React.ReactElement {
  return <Tag size={size} />;
}

/**
 * Retorna o elemento de ícone para uma categoria pelo nome.
 * Usa o mapeamento de nome → id, depois busca no banco.
 * Fallback: HelpCircle.
 */
export function getCategoryIcon(
  categoryName : string,
  type         : 'income' | 'expense' = 'expense',
  size         : number = 16
): React.ReactElement {
  const iconId  = CATEGORY_NAME_TO_ICON_ID[categoryName];
  if (iconId) {
    const entry = ICON_BANK_MAP[iconId];
    if (entry) return entry.icon(size);
  }
  // Tenta busca parcial (para nomes como "Cartão de Crédito - Nubank")
  for (const [key, id] of Object.entries(CATEGORY_NAME_TO_ICON_ID)) {
    if (categoryName.toLowerCase().startsWith(key.toLowerCase())) {
      const entry = ICON_BANK_MAP[id];
      if (entry) return entry.icon(size);
    }
  }
  // Fallback por tipo
  return type === 'income'
    ? <Tag size={size} />
    : <Tag size={size} />;
}

/**
 * Retorna o elemento de ícone pelo id salvo na categoria.
 */
export function getCategoryIconById(
  iconId : string | undefined | null,
  size   : number = 16
): React.ReactElement {
  if (!iconId) return <Tag size={size} />;
  const entry = ICON_BANK_MAP[iconId];
  return entry ? entry.icon(size) : <HelpCircle size={size} />;
}

// Re-exporta ícones utilitários para uso externo
export { HelpCircle, Tag, Receipt, FileText, LayoutDashboard, ArrowUpCircle, ArrowDownCircle, TrendingUp, TrendingDown, Wallet, DollarSign };
