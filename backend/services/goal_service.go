package services

import (
	"context"
	"math"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type goalService struct {
	repository interfaces.GoalRepository
	txRepo     interfaces.TransactionRepository
}

// NewGoalService recebe tambem o TransactionRepository para calcular
// o gasto real do mes atual por categoria -- sem isso, o progresso
// das metas sempre ficava zerado (bug corrigido aqui).
func NewGoalService(repo interfaces.GoalRepository, txRepo interfaces.TransactionRepository) interfaces.GoalService {
	return &goalService{repository: repo, txRepo: txRepo}
}

// GetAll retorna as metas do usuario enriquecidas com o progresso real,
// calculado a partir das despesas da categoria no mes atual.
func (s *goalService) GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.GoalProgress, error) {
	goals, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil {
		return nil, err
	}

	// Busca todas as despesas do mes atual de uma vez (mais eficiente
	// que uma query por meta) e agrupa o total gasto por categoria.
	now := time.Now()
	monthStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)

	expenses, err := s.txRepo.FindAll(ctx, bson.M{
		"user_id": userID,
		"type":    "expense",
		"date":    bson.M{"$gte": monthStart},
	})
	if err != nil {
		return nil, err
	}

	spentByCategory := make(map[string]float64)
	for _, tx := range expenses {
		spentByCategory[tx.Category] += tx.Amount
	}

	result := make([]models.GoalProgress, 0, len(goals))
	for _, g := range goals {
		spent := spentByCategory[g.Category]

		pct := 0.0
		if g.LimitAmount > 0 {
			pct = math.Round((spent/g.LimitAmount)*1000) / 10
		}

		// status reflete apenas o excesso sobre o limite:
		// ok      → dentro do limite (≤ 100%)
		// warning → excedido entre 1% e 5% (100 < pct ≤ 105)
		// exceeded → excedido mais de 5% (pct > 105)
		status := "ok"
		if pct > 105 {
			status = "exceeded"
		} else if pct > 100 {
			status = "warning"
		}

		result = append(result, models.GoalProgress{
			Goal:        g,
			SpentAmount: spent,
			Percentage:  pct,
			Remaining:   g.LimitAmount - spent,
			Status:      status,
		})
	}
	return result, nil
}

func (s *goalService) Upsert(ctx context.Context, userID primitive.ObjectID, input *models.UpsertGoalInput) (*models.Goal, error) {
	goal := &models.Goal{
		UserID:      userID,
		Category:    input.Category,
		LimitAmount: input.LimitAmount,
		UpdatedAt:   time.Now(),
	}
	return s.repository.Upsert(ctx, goal)
}

func (s *goalService) Delete(ctx context.Context, userID primitive.ObjectID, id string) error {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}

	// FindAll with user_id + _id filter to confirm ownership before deleting.
	goals, err := s.repository.FindAll(ctx, bson.M{"user_id": userID, "_id": objID})
	if err != nil {
		return err
	}
	if len(goals) == 0 {
		return interfaces.ErrNotFound
	}

	return s.repository.Delete(ctx, objID)
}
