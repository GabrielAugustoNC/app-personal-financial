package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// GoalRepository — acesso a dados para metas financeiras.
type GoalRepository interface {
	FindAll(ctx context.Context, filter bson.M) ([]models.Goal, error)
	Upsert(ctx context.Context, goal *models.Goal) (*models.Goal, error)
	Delete(ctx context.Context, id primitive.ObjectID) error
}

// GoalService — camada de negocio para metas com isolamento por usuario.
// O progresso de cada meta e calculado dinamicamente com base nas
// despesas reais da categoria no mes atual.
type GoalService interface {
	GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.GoalProgress, error)
	Upsert(ctx context.Context, userID primitive.ObjectID, input *models.UpsertGoalInput) (*models.Goal, error)
	Delete(ctx context.Context, userID primitive.ObjectID, id string) error
}
