package services

import (
	"context"
	"math"
	"time"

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
	if err != nil {
		return nil, err
	}

	breakdown, err := s.repository.GetCategoryBreakdown(ctx, userID, months)
	if err != nil {
		return nil, err
	}

	evolution, err := s.repository.GetMonthlyEvolution(ctx, userID, months)
	if err != nil {
		return nil, err
	}

	attention, err := s.repository.GetTopExpenses(ctx, userID, months, 6)
	if err != nil {
		return nil, err
	}

	overview := &models.AnalyticsOverview{
		MonthComparison:   comparison,
		CategoryBreakdown: breakdown,
		MonthlyEvolution:  evolution,
		AttentionPoints:   attention,
	}

	// A projeção usa os meses COMPLETOS do ano corrente (Jan até mês anterior).
	// Isso garante que: em Nov/2026 a base é Jan–Out/2026 (10 meses); quando
	// virar Jan/2027 a base zera e recomeça só com os meses do novo ano.
	// É uma busca separada e independente do filtro de período da tela.
	now := time.Now()
	projEvolution, err := s.repository.GetYearEvolution(ctx, userID, now.Year())
	if err != nil {
		return nil, err
	}

	if len(projEvolution) >= 1 {
		n := len(projEvolution)
		var sumIncome, sumExpense float64
		for _, m := range projEvolution {
			sumIncome += m.Income
			sumExpense += m.Expenses
		}
		fl := float64(n)
		avgIncome := sumIncome / fl
		avgExpenses := sumExpense / fl
		estBalance := avgIncome - avgExpenses

		// Compara o saldo estimado com o saldo do mês mais recente disponível.
		currentBalance := projEvolution[n-1].Balance
		trend := "neutral"
		trendPct := 0.0
		if currentBalance != 0 {
			trendPct = math.Round(((estBalance-currentBalance)/math.Abs(currentBalance))*1000) / 10
		}
		if trendPct > 5 {
			trend = "positive"
		} else if trendPct < -5 {
			trend = "negative"
		}

		overview.Projection = models.BalanceProjection{
			EstimatedIncome:   math.Round(avgIncome*100) / 100,
			EstimatedExpenses: math.Round(avgExpenses*100) / 100,
			EstimatedBalance:  math.Round(estBalance*100) / 100,
			AvgIncome3m:       math.Round(avgIncome*100) / 100,
			AvgExpenses3m:     math.Round(avgExpenses*100) / 100,
			Trend:             trend,
			TrendPct:          trendPct,
			MonthsUsed:        n,
		}
	}

	return overview, nil
}
