package services

import (
	"context"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type walletService struct {
	repository interfaces.WalletRepository
}

func NewWalletService(repo interfaces.WalletRepository) interfaces.WalletService {
	return &walletService{repository: repo}
}

func (s *walletService) Get(ctx context.Context, userID primitive.ObjectID) (*models.Wallet, error) {
	return s.repository.Get(ctx, userID)
}

func (s *walletService) Update(ctx context.Context, userID primitive.ObjectID, input *models.UpdateWalletInput) (*models.Wallet, error) {
	wallet := &models.Wallet{
		UserID:  userID,
		Type:    "wallet",
		Balance: input.Balance,
	}
	return s.repository.Upsert(ctx, wallet)
}
