package repositories

import (
	"context"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// MongoGoalRepository implementa interfaces.GoalRepository.
// Metas ficam na collection "goals", isoladas por user_id.
type MongoGoalRepository struct {
	goals *mongo.Collection
}

func NewMongoGoalRepository(db *mongo.Database) interfaces.GoalRepository {
	return &MongoGoalRepository{goals: db.Collection("goals")}
}

// FindAll retorna as metas que casam com o filtro recebido (normalmente
// {"user_id": userID}), ordenadas por categoria.
func (r *MongoGoalRepository) FindAll(ctx context.Context, filter bson.M) ([]models.Goal, error) {
	opts := options.Find().SetSort(bson.D{{Key: "category", Value: 1}})
	cursor, err := r.goals.Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var goals []models.Goal
	if err := cursor.All(ctx, &goals); err != nil {
		return nil, err
	}
	if goals == nil {
		goals = []models.Goal{}
	}
	return goals, nil
}

// Upsert cria ou atualiza a meta de uma categoria para o usuario (singleton
// por user_id + category). Usa FindOneAndUpdate com $set/$setOnInsert em vez
// de ReplaceOne -- assim o campo _id nunca entra no payload de atualizacao,
// evitando o erro do MongoDB "immutable field _id was found to have been
// altered" quando se edita uma meta ja existente.
func (r *MongoGoalRepository) Upsert(ctx context.Context, goal *models.Goal) (*models.Goal, error) {
	now := time.Now()

	filter := bson.M{"user_id": goal.UserID, "category": goal.Category}
	update := bson.M{
		"$set": bson.M{
			"limit_amount": goal.LimitAmount,
			"updated_at":   now,
		},
		"$setOnInsert": bson.M{
			"_id":        primitive.NewObjectID(),
			"user_id":    goal.UserID,
			"category":   goal.Category,
			"created_at": now,
		},
	}
	opts := options.FindOneAndUpdate().
		SetUpsert(true).
		SetReturnDocument(options.After)

	var result models.Goal
	err := r.goals.FindOneAndUpdate(ctx, filter, update, opts).Decode(&result)
	if err != nil {
		return nil, err
	}
	return &result, nil
}

// Delete remove uma meta pelo ObjectID.
func (r *MongoGoalRepository) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.goals.DeleteOne(ctx, bson.M{"_id": id})
	return err
}
