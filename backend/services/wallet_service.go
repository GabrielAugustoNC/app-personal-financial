package services

import (
	"context"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type walletService struct {
	repo interfaces.WalletRepository
}

func NewWalletService(repo interfaces.WalletRepository) interfaces.WalletService {
	return &walletService{repo: repo}
}

func (s *walletService) Get(ctx context.Context, userID primitive.ObjectID) (*models.Wallet, error) {
	return s.repo.Get(ctx, userID)
}

// Update persiste o novo saldo e registra um ponto no histórico de alterações.
// O snapshot histórico permite rastrear a evolução anual do valor da carteira.
func (s *walletService) Update(ctx context.Context, userID primitive.ObjectID, input *models.UpdateWalletInput) (*models.Wallet, error) {
	wallet := &models.Wallet{
		UserID:  userID,
		Type:    "wallet",
		Balance: input.Balance,
	}
	result, err := s.repo.Upsert(ctx, wallet)
	if err != nil {
		return nil, err
	}

	// Registra no histórico — falha silenciosa para não bloquear o update principal
	_ = s.repo.AddHistory(ctx, userID, result.Balance)

	return result, nil
}

// GetHistory retorna a série temporal de saldos mensais para o ano informado.
func (s *walletService) GetHistory(ctx context.Context, userID primitive.ObjectID, year int) ([]models.WalletHistoryPoint, error) {
	return s.repo.GetHistory(ctx, userID, year)
}
