package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// CategoryRepository — acesso a dados para categorias.
type CategoryRepository interface {
	FindAll(ctx context.Context, filter bson.M) ([]models.Category, error)
	Create(ctx context.Context, category *models.Category) (*models.Category, error)
	Update(ctx context.Context, id primitive.ObjectID, input *models.UpdateCategoryInput) (*models.Category, error)
	Delete(ctx context.Context, id primitive.ObjectID) error
	DeleteByUserID(ctx context.Context, userID primitive.ObjectID) error
}

// CategoryService — camada de negócio para categorias com isolamento por usuário.
type CategoryService interface {
	GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.Category, error)
	Create(ctx context.Context, userID primitive.ObjectID, input *models.CreateCategoryInput) (*models.Category, error)
	Update(ctx context.Context, userID primitive.ObjectID, id string, input *models.UpdateCategoryInput) (*models.Category, error)
	Delete(ctx context.Context, userID primitive.ObjectID, id string) error
	EnsureDefaults(ctx context.Context, userID primitive.ObjectID) error
	UpdateCategoryBulk(ctx context.Context, userID primitive.ObjectID, referenceTitle, newCategory string) error
	// Migrate migra todas as transações da categoria origem para a categoria destino
	// e então exclui a categoria origem. Falha se a categoria destino não pertencer ao usuário.
	Migrate(ctx context.Context, userID primitive.ObjectID, fromID, toID string) error
}
