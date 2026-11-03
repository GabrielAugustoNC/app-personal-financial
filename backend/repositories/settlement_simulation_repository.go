package repositories

import (
	"context"
	"time"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// MongoSettlementSimulationRepository persiste simulações de quitação antecipada.
// Collection: "settlement_simulations", isolada por user_id.
type MongoSettlementSimulationRepository struct {
	collection *mongo.Collection
}

func NewMongoSettlementSimulationRepository(db *mongo.Database) *MongoSettlementSimulationRepository {
	return &MongoSettlementSimulationRepository{
		collection: db.Collection("settlement_simulations"),
	}
}

// FindAll retorna todas as simulações do usuário, ordenadas da mais recente para a mais antiga.
func (r *MongoSettlementSimulationRepository) FindAll(ctx context.Context, userID primitive.ObjectID) ([]models.SettlementSimulation, error) {
	opts := options.Find().SetSort(bson.D{{Key: "updated_at", Value: -1}})
	cursor, err := r.collection.Find(ctx, bson.M{"user_id": userID}, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var items []models.SettlementSimulation
	if err := cursor.All(ctx, &items); err != nil {
		return nil, err
	}
	if items == nil {
		items = []models.SettlementSimulation{}
	}
	return items, nil
}

// FindByID busca uma simulação pelo ObjectID (sem checar ownership — o handler faz isso).
func (r *MongoSettlementSimulationRepository) FindByID(ctx context.Context, id primitive.ObjectID) (*models.SettlementSimulation, error) {
	var item models.SettlementSimulation
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&item)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &item, nil
}

// Create insere uma nova simulação.
func (r *MongoSettlementSimulationRepository) Create(ctx context.Context, sim *models.SettlementSimulation) (*models.SettlementSimulation, error) {
	now := time.Now()
	sim.ID = primitive.NewObjectID()
	sim.CreatedAt = now
	sim.UpdatedAt = now

	if _, err := r.collection.InsertOne(ctx, sim); err != nil {
		return nil, err
	}
	return sim, nil
}

// Update substitui os campos editáveis de uma simulação existente.
func (r *MongoSettlementSimulationRepository) Update(ctx context.Context, id primitive.ObjectID, sim *models.SettlementSimulation) (*models.SettlementSimulation, error) {
	now := time.Now()
	update := bson.M{
		"$set": bson.M{
			"name":       sim.Name,
			"premises":   sim.Premises,
			"configs":    sim.Configs,
			"updated_at": now,
		},
	}
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.SettlementSimulation
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, update, opts).Decode(&result)
	if err != nil {
		return nil, err
	}
	return &result, nil
}

// Delete remove uma simulação pelo ID.
func (r *MongoSettlementSimulationRepository) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}
