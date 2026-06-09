package services

import (
	"context"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type goalService struct {
	repository interfaces.GoalRepository
}

func NewGoalService(repo interfaces.GoalRepository) interfaces.GoalService {
	return &goalService{repository: repo}
}

func (s *goalService) GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.GoalProgress, error) {
	goals, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil { return nil, err }

	result := make([]models.GoalProgress, 0, len(goals))
	for _, g := range goals {
		result = append(result, models.GoalProgress{Goal: g})
	}
	return result, nil
}

func (s *goalService) Upsert(ctx context.Context, userID primitive.ObjectID, input *models.UpsertGoalInput) (*models.Goal, error) {
	goal := &models.Goal{
		UserID:    userID,
		Category:  input.Category,
		LimitAmount: input.LimitAmount,
		UpdatedAt: time.Now(),
	}
	return s.repository.Upsert(ctx, goal)
}

func (s *goalService) Delete(ctx context.Context, userID primitive.ObjectID, id string) error {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil { return err }
	return s.repository.Delete(ctx, objID)
}
