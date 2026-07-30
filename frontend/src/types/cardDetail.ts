// ============================================================
// types/cardDetail.ts — tipos para detalhamento de fatura de cartão.
// Cada transação de cartão pode ter um CardDetail com a lista
// de compras importadas do CSV da fatura.
// ============================================================

export interface CardDetailItem {
  name    : string;
  amount  : number;
  category: string;
}

export interface CardDetail {
  id              : string;
  transaction_id  : string;
  items           : CardDetailItem[];
  invoice_total   : number;  // valor total da transação original
  allocated_total : number;  // soma dos itens importados
  remaining       : number;  // não alocado → "Outros"
  updated_at      : string;
}

export interface ImportCardDetailInput {
  items        : CardDetailItem[];
  invoice_total: number;
}
