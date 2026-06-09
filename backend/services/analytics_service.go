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
		MonthComparison:   comparison,
		CategoryBreakdown: breakdown,
		MonthlyEvolution:  evolution,
		AttentionPoints:   attention,
	}

	if len(evolution) >= 2 {
		n    := len(evolution)
		last := 3; if last > n { last = n }
		var sumIncome, sumExpense float64
		for _, m := range evolution[n-last:] {
			sumIncome  += m.Income
			sumExpense += m.Expenses
		}
		fl := float64(last)
		overview.Projection = models.BalanceProjection{
			EstimatedIncome:   sumIncome  / fl,
			EstimatedExpenses: sumExpense / fl,
			EstimatedBalance:  (sumIncome - sumExpense) / fl,
		}
	}
		var sumIncome, sumExpense float64
		for _, m := range evolution[n-last:] {
			sumIncome  += m.Income
			sumExpense += m.Expenses
		}
		fl := float64(last)
		proj := models.BalanceProjection{
			EstimatedIncome:   sumIncome  / fl,
			EstimatedExpenses: sumExpense / fl,
			EstimatedBalance:  (sumIncome - sumExpense) / fl,
		}
		overview.Projection = proj
	}

	return overview, nil
}
