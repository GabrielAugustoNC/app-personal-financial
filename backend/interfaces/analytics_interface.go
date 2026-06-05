package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type AnalyticsRepository interface {
	GetMonthComparison(ctx context.Context, userID primitive.ObjectID) ([]models.TransactionComparison, error)
	GetCategoryBreakdown(ctx context.Context, userID primitive.ObjectID) ([]models.CategoryBreakdown, error)
	GetMonthlyEvolution(ctx context.Context, userID primitive.ObjectID, months int) ([]models.MonthlyEvolution, error)
	GetTopExpenses(ctx context.Context, userID primitive.ObjectID, limit int) ([]models.AttentionPoint, error)
}

type AnalyticsService interface {
	GetOverview(ctx context.Context, userID primitive.ObjectID, months int) (*models.AnalyticsOverview, error)
}
