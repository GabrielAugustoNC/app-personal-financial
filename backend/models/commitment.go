package models

import (
	"time"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// CommitmentStatus representa o estado atual de um compromisso financeiro.
type CommitmentStatus string

const (
	CommitmentActive    CommitmentStatus = "active"
	CommitmentCompleted CommitmentStatus = "completed"
	CommitmentCancelled CommitmentStatus = "cancelled"
)

// Commitment representa uma dívida ou financiamento de longo prazo.
// Exemplos: empréstimo pessoal, financiamento de veículo, parcelamento de cartão.
type Commitment struct {
	ID                primitive.ObjectID `json:"id"                 bson:"_id,omitempty"`
	UserID            primitive.ObjectID `json:"user_id"            bson:"user_id"`
	Name              string             `json:"name"               bson:"name"`
	Description       string             `json:"description"        bson:"description"`
	Category          string             `json:"category"           bson:"category"`
	TotalAmount       float64            `json:"total_amount"       bson:"total_amount"`       // valor total da dívida
	InstallmentAmount float64            `json:"installment_amount" bson:"installment_amount"` // valor de cada parcela
	TotalInstallments int                `json:"total_installments" bson:"total_installments"` // total de parcelas
	PaidInstallments  int                `json:"paid_installments"  bson:"paid_installments"`  // parcelas já pagas
	StartDate         time.Time          `json:"start_date"         bson:"start_date"`
	Status            CommitmentStatus   `json:"status"             bson:"status"`
	CreatedAt         time.Time          `json:"created_at"         bson:"created_at"`
	UpdatedAt         time.Time          `json:"updated_at"         bson:"updated_at"`
}

// RemainingInstallments retorna as parcelas ainda não pagas.
func (c *Commitment) RemainingInstallments() int {
	return c.TotalInstallments - c.PaidInstallments
}

// RemainingAmount retorna o valor restante a pagar.
func (c *Commitment) RemainingAmount() float64 {
	return float64(c.RemainingInstallments()) * c.InstallmentAmount
}

// ProgressPct retorna o percentual de conclusão (0–100).
func (c *Commitment) ProgressPct() float64 {
	if c.TotalInstallments == 0 { return 0 }
	return float64(c.PaidInstallments) / float64(c.TotalInstallments) * 100
}

// Input DTOs
type CreateCommitmentInput struct {
	Name              string    `json:"name"               binding:"required"`
	Description       string    `json:"description"`
	Category          string    `json:"category"`
	TotalAmount       float64   `json:"total_amount"       binding:"required,gt=0"`
	InstallmentAmount float64   `json:"installment_amount" binding:"required,gt=0"`
	TotalInstallments int       `json:"total_installments" binding:"required,gt=0"`
	PaidInstallments  int       `json:"paid_installments"`
	StartDate         string    `json:"start_date"` // aceita "YYYY-MM-DD" ou RFC3339
}
