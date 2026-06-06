export type CommitmentStatus = 'active' | 'completed' | 'cancelled';

export interface Commitment {
  id                : string;
  user_id           : string;
  name              : string;
  description       : string;
  category          : string;
  total_amount      : number;
  installment_amount: number;
  total_installments: number;
  paid_installments : number;
  start_date        : string;
  status            : CommitmentStatus;
  created_at        : string;
  updated_at        : string;
}

export interface CreateCommitmentInput {
  name              : string;
  description       : string;
  category          : string;
  total_amount      : number;
  installment_amount: number;
  total_installments: number;
  paid_installments : number;
  start_date        : string;
}
