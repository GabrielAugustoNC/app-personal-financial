// Modelo de investimentos — patrimônio aportado manualmente com juros compostos.
// Cada investimento guarda o histórico completo de aportes e rendimentos,
// permitindo reconstruir a evolução do saldo e comparar o rendimento real
// com o esperado pela taxa informada pelo usuário.
package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

// InvestmentEntry é um snapshot do histórico de um investimento.
// Registrado a cada aporte ("deposit") ou rendimento ("interest"),
// sempre com o saldo resultante após a operação.
type InvestmentEntry struct {
	Date    time.Time `json:"date"    bson:"date"`    // data da operação
	Amount  float64   `json:"amount"  bson:"amount"`  // valor movimentado (positivo ou negativo)
	Balance float64   `json:"balance" bson:"balance"` // saldo após a operação
	Type    string    `json:"type"    bson:"type"`    // "deposit" | "interest"
	Note    string    `json:"note"    bson:"note"`    // observação opcional
}

// Investment representa um investimento acompanhado pelo usuário.
// A taxa mensal informada gera uma margem de erro de ±2 p.p. (rate_low/rate_high)
// e a meta de valor total pode ser automática (progressiva) ou personalizada.
type Investment struct {
	ID             primitive.ObjectID `json:"id"              bson:"_id,omitempty"`
	UserID         primitive.ObjectID `json:"user_id"         bson:"user_id"`
	Name           string             `json:"name"            bson:"name"`
	InvestmentType string             `json:"investment_type" bson:"investment_type"` // "renda_fixa" | "renda_variavel" | "fundo" | "cripto" | "outro"
	MonthlyRate    float64            `json:"monthly_rate"    bson:"monthly_rate"`    // taxa informada (ex: 0.01 = 1%)
	RateLow        float64            `json:"rate_low"        bson:"rate_low"`        // rate - 0.02
	RateHigh       float64            `json:"rate_high"       bson:"rate_high"`       // rate + 0.02
	GoalAmount     float64            `json:"goal_amount"     bson:"goal_amount"`     // meta atual (auto-progressiva)
	GoalCustom     bool               `json:"goal_custom"     bson:"goal_custom"`     // true se definida manualmente
	Balance        float64            `json:"balance"         bson:"balance"`         // saldo atual
	History        []InvestmentEntry  `json:"history"         bson:"history"`
	CreatedAt      time.Time          `json:"created_at"      bson:"created_at"`
	UpdatedAt      time.Time          `json:"updated_at"      bson:"updated_at"`
}

// InvestmentGoalSequence é a escada de metas progressivas (#dilma):
// 1.000 → 5.000 → 10.000 → 50.000 → 100.000 → 1.000.000 → depois dobra sempre.
var InvestmentGoalSequence = []float64{1000, 5000, 10000, 50000, 100000, 1000000}

// NextInvestmentGoal retorna a próxima meta da sequência após o valor atual.
// Acima de 1.000.000 a meta sempre dobra.
func NextInvestmentGoal(current float64) float64 {
	for _, step := range InvestmentGoalSequence {
		if current < step {
			return step
		}
	}
	return current * 2
}

// AutoInvestmentGoal calcula a primeira meta automática para um saldo.
// Retorna o primeiro degrau da sequência ainda não superado pelo saldo.
func AutoInvestmentGoal(balance float64) float64 {
	goal := 1000.0
	for balance >= goal {
		goal = NextInvestmentGoal(goal)
	}
	return goal
}

// AdvanceGoal promove a meta enquanto o saldo a superar (apenas metas automáticas).
// Metas personalizadas (goal_custom) nunca avançam sozinhas.
func (i *Investment) AdvanceGoal() {
	if i.GoalCustom {
		return
	}
	for i.Balance >= i.GoalAmount {
		i.GoalAmount = NextInvestmentGoal(i.GoalAmount)
	}
}

// Input DTOs

// CreateInvestmentInput é o DTO de criação/edição de um investimento.
// goal_amount é opcional: ausente ou zero significa meta automática progressiva.
type CreateInvestmentInput struct {
	Name           string  `json:"name"            binding:"required"`
	InvestmentType string  `json:"investment_type"`
	MonthlyRate    float64 `json:"monthly_rate"    binding:"required,gt=0"`
	GoalAmount     float64 `json:"goal_amount"`
}

// DepositInput é o DTO de registro de aporte em um investimento.
type DepositInput struct {
	Amount float64 `json:"amount" binding:"required,gt=0"`
	Date   string  `json:"date"` // aceita "YYYY-MM-DD" ou RFC3339 (opcional → hoje)
	Note   string  `json:"note"`
}

// InterestInput é o DTO de registro de rendimento do período.
// Aceita valor negativo para representar perda/queda do saldo.
type InterestInput struct {
	Amount float64 `json:"amount" binding:"required"`
	Date   string  `json:"date"` // aceita "YYYY-MM-DD" ou RFC3339 (opcional → hoje)
}
