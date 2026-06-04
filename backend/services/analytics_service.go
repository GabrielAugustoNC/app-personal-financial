package services

import (
	"context"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type analyticsService struct {
	repository interfaces.AnalyticsRepository
}

func NewAnalyticsService(repo interfaces.AnalyticsRepository) interfaces.AnalyticsService {
	return &analyticsService{repository: repo}
}

func (s *analyticsService) GetOverview(ctx context.Context, userID primitive.ObjectID, months int) (*models.AnalyticsOverview, error) {
	comparison, err := s.repository.GetMonthComparison(ctx, userID)
	if err != nil { return nil, err }

	breakdown, err := s.repository.GetCategoryBreakdown(ctx, userID)
	if err != nil { return nil, err }

	evolution, err := s.repository.GetMonthlyEvolution(ctx, userID, months)
	if err != nil { return nil, err }

	attention, err := s.repository.GetTopExpenses(ctx, userID, 6)
	if err != nil { return nil, err }

	overview := &models.AnalyticsOverview{
		MonthComparison:  comparison,
		CategoryBreakdown: breakdown,
		MonthlyEvolution: evolution,
		AttentionPoints:  attention,
	}

	// Projeção: média dos últimos 3 meses
	if len(evolution) >= 2 {
		n := len(evolution)
		last := min(3, n)
		var sumIncome, sumExpense float64
		for _, m := range evolution[n-last:] {
			sumIncome += m.Income
			sumExpense += m.Expenses
		}
		overview.Projection = &models.BalanceProjection{
			EstimatedIncome:  sumIncome  / float64(last),
			EstimatedExpense: sumExpense / float64(last),
			EstimatedBalance: (sumIncome - sumExpense) / float64(last),
		}
	}

	return overview, nil
}

func min(a, b int) int {
	if a < b { return a }
	return b
}
