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

type MongoCommitmentRepository struct {
	collection *mongo.Collection
}

func NewMongoCommitmentRepository(db *mongo.Database) *MongoCommitmentRepository {
	return &MongoCommitmentRepository{collection: db.Collection("commitments")}
}

func (r *MongoCommitmentRepository) FindAll(ctx context.Context, userID primitive.ObjectID) ([]models.Commitment, error) {
	opts := options.Find().SetSort(bson.D{{Key: "created_at", Value: -1}})
	cursor, err := r.collection.Find(ctx, bson.M{"user_id": userID}, opts)
	if err != nil { return nil, err }
	defer cursor.Close(ctx)
	var items []models.Commitment
	if err := cursor.All(ctx, &items); err != nil { return nil, err }
	if items == nil { items = []models.Commitment{} }
	return items, nil
}

func (r *MongoCommitmentRepository) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Commitment, error) {
	var item models.Commitment
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&item)
	if err != nil {
		if err == mongo.ErrNoDocuments { return nil, nil }
		return nil, err
	}
	return &item, nil
}

func (r *MongoCommitmentRepository) Create(ctx context.Context, c *models.Commitment) (*models.Commitment, error) {
	now := time.Now()
	c.ID = primitive.NewObjectID()
	c.CreatedAt = now
	c.UpdatedAt = now
	if c.Status == "" { c.Status = models.CommitmentActive }
	if _, err := r.collection.InsertOne(ctx, c); err != nil { return nil, err }
	return c, nil
}

func (r *MongoCommitmentRepository) Update(ctx context.Context, id primitive.ObjectID, update bson.M) (*models.Commitment, error) {
	update["updated_at"] = time.Now()
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Commitment
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$set": update}, opts).Decode(&result)
	if err != nil { return nil, err }
	return &result, nil
}

// PayInstallment abate uma parcela. Retorna erro se já estiver quitado.
func (r *MongoCommitmentRepository) PayInstallment(ctx context.Context, id primitive.ObjectID) (*models.Commitment, error) {
	// Busca o estado atual
	current, err := r.FindByID(ctx, id)
	if err != nil { return nil, err }
	if current == nil { return nil, nil }
	if current.PaidInstallments >= current.TotalInstallments {
		return nil, nil // já quitado
	}

	newPaid := current.PaidInstallments + 1
	update := bson.M{"paid_installments": newPaid, "updated_at": time.Now()}

	// Marca como concluído se quitar a última parcela
	if newPaid >= current.TotalInstallments {
		update["status"] = models.CommitmentCompleted
	}

	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Commitment
	err = r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$set": update}, opts).Decode(&result)
	return &result, err
}

// UndoPayment desfaz a última parcela paga.
func (r *MongoCommitmentRepository) UndoPayment(ctx context.Context, id primitive.ObjectID) (*models.Commitment, error) {
	current, err := r.FindByID(ctx, id)
	if err != nil || current == nil { return nil, err }
	if current.PaidInstallments == 0 { return current, nil }

	newPaid := current.PaidInstallments - 1
	update := bson.M{
		"paid_installments": newPaid,
		"status":            models.CommitmentActive,
		"updated_at":        time.Now(),
	}
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Commitment
	err = r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$set": update}, opts).Decode(&result)
	return &result, err
}

func (r *MongoCommitmentRepository) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}
