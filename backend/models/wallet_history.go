// Modelo para o histórico de alterações do saldo da carteira.
// Cada vez que o usuário atualiza o saldo manualmente, um registro é inserido
// na collection "wallet_history" para compor o gráfico de evolução anual.
package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

// WalletHistory registra um snapshot do saldo da carteira em um momento específico.
// Permite reconstruir a evolução do valor ao longo do tempo.
type WalletHistory struct {
	ID        primitive.ObjectID `json:"id"         bson:"_id,omitempty"`
	UserID    primitive.ObjectID `json:"user_id"    bson:"user_id"`
	Balance   float64            `json:"balance"    bson:"balance"`    // Saldo registrado neste momento
	RecordedAt time.Time         `json:"recorded_at" bson:"recorded_at"` // Data/hora do registro
}

// WalletHistoryPoint é um ponto da série temporal agregado por mês.
// Representa o último saldo registrado em cada mês do ano.
type WalletHistoryPoint struct {
	Month   string  `json:"month"`   // Abreviação do mês ("Jan", "Fev", etc.)
	Year    int     `json:"year"`    // Ano do ponto
	Balance float64 `json:"balance"` // Último saldo registrado no mês
}
