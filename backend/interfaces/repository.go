package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// TransactionRepository — contrato de acesso a dados para transações.
type TransactionRepository interface {
	FindAll(ctx context.Context, filter bson.M) ([]models.Transaction, error)
	FindByID(ctx context.Context, id primitive.ObjectID) (*models.Transaction, error)
	Create(ctx context.Context, transaction *models.Transaction) (*models.Transaction, error)
	BulkCreate(ctx context.Context, transactions []models.Transaction) (int, error)
	Update(ctx context.Context, id primitive.ObjectID, update bson.M) (*models.Transaction, error)
	Delete(ctx context.Context, id primitive.ObjectID) error
	GetSummary(ctx context.Context, userID primitive.ObjectID) (*models.TransactionSummary, error)
	// CountByCategory retorna o número de transações do usuário classificadas com aquele nome de categoria.
	CountByCategory(ctx context.Context, userID primitive.ObjectID, categoryName string) (int64, error)
	// MigrateCategory substitui o nome de categoria em todas as transações do usuário.
	MigrateCategory(ctx context.Context, userID primitive.ObjectID, fromName, toName string) (int64, error)
}

// TransactionService — contrato da camada de negócio para transações.
type TransactionService interface {
	GetAll(ctx context.Context, filter *models.TransactionFilter) ([]models.Transaction, error)
	GetByID(ctx context.Context, id string) (*models.Transaction, error)
	Create(ctx context.Context, input *models.CreateTransactionInput) (*models.Transaction, error)
	Update(ctx context.Context, id string, input *models.UpdateTransactionInput) (*models.Transaction, error)
	Delete(ctx context.Context, userID primitive.ObjectID, id string) error
	BulkImport(ctx context.Context, userID primitive.ObjectID, items []models.ImportTransactionItem) (int, error)
	GetSummary(ctx context.Context, userID primitive.ObjectID) (*models.TransactionSummary, error)
	UpdateCategoryByTitleSimilarity(ctx context.Context, userID primitive.ObjectID, referenceTitle string, newCategory string) (int64, error)
}
