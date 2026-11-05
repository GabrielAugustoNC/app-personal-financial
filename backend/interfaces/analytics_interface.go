package interfaces

import (
	"context"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type AnalyticsRepository interface {
	GetMonthComparison(ctx context.Context, userID primitive.ObjectID) ([]models.TransactionComparison, error)
	GetCategoryBreakdown(ctx context.Context, userID primitive.ObjectID, months int) ([]models.CategoryBreakdown, error)
	GetMonthlyEvolution(ctx context.Context, userID primitive.ObjectID, months int) ([]models.MonthlyEvolution, error)
	GetYearEvolution(ctx context.Context, userID primitive.ObjectID, year int) ([]models.MonthlyEvolution, error)
	GetTopExpenses(ctx context.Context, userID primitive.ObjectID, months int, limit int) ([]models.AttentionPoint, error)
}

type AnalyticsService interface {
	GetOverview(ctx context.Context, userID primitive.ObjectID, months int) (*models.AnalyticsOverview, error)
}
