package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// WalletRepository — acesso a dados para a carteira do usuário.
type WalletRepository interface {
	Get(ctx context.Context, userID primitive.ObjectID) (*models.Wallet, error)
	Upsert(ctx context.Context, wallet *models.Wallet) (*models.Wallet, error)
}

// WalletService — camada de negócio para a carteira com isolamento por usuário.
type WalletService interface {
	Get(ctx context.Context, userID primitive.ObjectID) (*models.Wallet, error)
	Update(ctx context.Context, userID primitive.ObjectID, input *models.UpdateWalletInput) (*models.Wallet, error)
}
