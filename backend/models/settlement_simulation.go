package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

// SettlementSimulationConfig armazena a configuração de um único compromisso
// dentro de uma simulação de quitação antecipada.
type SettlementSimulationConfig struct {
	CommitmentID        primitive.ObjectID `json:"commitment_id"         bson:"commitment_id"`
	CommitmentName      string             `json:"commitment_name"       bson:"commitment_name"`
	SettlementValue     float64            `json:"settlement_value"      bson:"settlement_value"`       // cotação de quitação
	LastInstallmentDate string             `json:"last_installment_date" bson:"last_installment_date"` // YYYY-MM-DD
	MonthlyRate         float64            `json:"monthly_rate"          bson:"monthly_rate"`           // taxa a.m. calculada (0.039 = 3,9%)
	RateAutoCalculated  bool               `json:"rate_auto_calculated"  bson:"rate_auto_calculated"`
}

// SettlementPremises são as premissas financeiras mensais da simulação.
type SettlementPremises struct {
	MonthlyNetIncome float64 `json:"monthly_net_income" bson:"monthly_net_income"`
	MonthlyExpenses  float64 `json:"monthly_expenses"   bson:"monthly_expenses"`
	Cushion          float64 `json:"cushion"            bson:"cushion"`
	CurrentCash      float64 `json:"current_cash"       bson:"current_cash"`
	ExtraIncome      float64 `json:"extra_income"       bson:"extra_income"`
}

// SettlementSimulation é o documento persistido no MongoDB.
// Representa um snapshot de uma simulação de quitação salva pelo usuário.
type SettlementSimulation struct {
	ID        primitive.ObjectID           `json:"id"         bson:"_id,omitempty"`
	UserID    primitive.ObjectID           `json:"user_id"    bson:"user_id"`
	Name      string                       `json:"name"       bson:"name"`       // nome amigável dado pelo usuário
	Premises  SettlementPremises           `json:"premises"   bson:"premises"`
	Configs   []SettlementSimulationConfig `json:"configs"    bson:"configs"`
	CreatedAt time.Time                    `json:"created_at" bson:"created_at"`
	UpdatedAt time.Time                    `json:"updated_at" bson:"updated_at"`
}

// SaveSettlementSimulationInput é o DTO de entrada para salvar uma simulação.
type SaveSettlementSimulationInput struct {
	Name     string                       `json:"name"     binding:"required"`
	Premises SettlementPremises           `json:"premises" binding:"required"`
	Configs  []SettlementSimulationConfig `json:"configs"  binding:"required"`
}
