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

type MongoCardDetailRepository struct {
	collection *mongo.Collection
}

func NewMongoCardDetailRepository(db *mongo.Database) *MongoCardDetailRepository {
	return &MongoCardDetailRepository{collection: db.Collection("card_details")}
}

func (r *MongoCardDetailRepository) GetByTransactionID(ctx context.Context, txID primitive.ObjectID) (*models.CardDetail, error) {
	var detail models.CardDetail
	err := r.collection.FindOne(ctx, bson.M{"transaction_id": txID}).Decode(&detail)
	if err != nil {
		if err == mongo.ErrNoDocuments { return nil, nil }
		return nil, err
	}
	return &detail, nil
}

func (r *MongoCardDetailRepository) Upsert(ctx context.Context, detail *models.CardDetail) (*models.CardDetail, error) {
	detail.UpdatedAt = time.Now()
	filter := bson.M{"transaction_id": detail.TransactionID}
	update := bson.M{"$set": detail, "$setOnInsert": bson.M{"created_at": time.Now()}}
	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)

	var result models.CardDetail
	if err := r.collection.FindOneAndUpdate(ctx, filter, update, opts).Decode(&result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (r *MongoCardDetailRepository) DeleteByUserID(ctx context.Context, userID primitive.ObjectID) error {
	_, err := r.collection.DeleteMany(ctx, bson.M{"user_id": userID})
	return err
}
