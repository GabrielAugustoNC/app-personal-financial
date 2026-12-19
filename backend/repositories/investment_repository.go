// Repositório de investimentos — acesso à collection "investments".
// Segue o padrão do commitment_repository: struct concreta Mongo*Repository,
// métodos com ctx context.Context e isolamento por user_id.
package repositories

import (
	"context"
	"math"
	"sort"
	"time"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// MongoInvestmentRepository persiste investimentos na collection "investments".
type MongoInvestmentRepository struct {
	collection *mongo.Collection
}

// NewMongoInvestmentRepository cria o repositório e garante o índice em user_id.
func NewMongoInvestmentRepository(db *mongo.Database) *MongoInvestmentRepository {
	repo := &MongoInvestmentRepository{collection: db.Collection("investments")}
	// Índice de isolamento por usuário — criado de forma idempotente no startup.
	_, _ = repo.collection.Indexes().CreateOne(context.Background(),
		mongo.IndexModel{Keys: bson.D{{Key: "user_id", Value: 1}}})
	return repo
}

// FindAll retorna todos os investimentos do usuário, mais recente primeiro.
func (r *MongoInvestmentRepository) FindAll(ctx context.Context, userID primitive.ObjectID) ([]models.Investment, error) {
	opts := options.Find().SetSort(bson.D{{Key: "created_at", Value: -1}})
	cursor, err := r.collection.Find(ctx, bson.M{"user_id": userID}, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var items []models.Investment
	if err := cursor.All(ctx, &items); err != nil {
		return nil, err
	}
	if items == nil {
		items = []models.Investment{}
	}
	return items, nil
}

// FindByID busca um investimento pelo ObjectID. Retorna nil se não existir.
func (r *MongoInvestmentRepository) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Investment, error) {
	var item models.Investment
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&item)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &item, nil
}

// Create insere um novo investimento com timestamps e histórico vazio.
func (r *MongoInvestmentRepository) Create(ctx context.Context, inv *models.Investment) (*models.Investment, error) {
	now := time.Now()
	inv.ID = primitive.NewObjectID()
	inv.CreatedAt = now
	inv.UpdatedAt = now
	if inv.History == nil {
		inv.History = []models.InvestmentEntry{}
	}
	if _, err := r.collection.InsertOne(ctx, inv); err != nil {
		return nil, err
	}
	return inv, nil
}

// Update aplica um $set parcial e retorna o documento atualizado.
func (r *MongoInvestmentRepository) Update(ctx context.Context, id primitive.ObjectID, update bson.M) (*models.Investment, error) {
	update["updated_at"] = time.Now()
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Investment
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$set": update}, opts).Decode(&result)
	if err != nil {
		return nil, err
	}
	return &result, nil
}

// ApplyEntry registra um aporte ou rendimento: soma o valor ao saldo,
// empurra o snapshot no histórico, promove a meta automática se necessário
// e atualiza o timestamp. Retorna o documento atualizado.
func (r *MongoInvestmentRepository) ApplyEntry(ctx context.Context, id primitive.ObjectID, entry models.InvestmentEntry) (*models.Investment, error) {
	current, err := r.FindByID(ctx, id)
	if err != nil || current == nil {
		return nil, err
	}

	newBalance := current.Balance + entry.Amount
	entry.Balance = newBalance

	current.Balance = newBalance
	current.AdvanceGoal()

	update := bson.M{
		"balance":     newBalance,
		"goal_amount": current.GoalAmount,
		"updated_at":  time.Now(),
	}
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Investment
	err = r.collection.FindOneAndUpdate(ctx,
		bson.M{"_id": id},
		bson.M{
			"$set":  update,
			"$push": bson.M{"history": entry},
		},
		opts,
	).Decode(&result)
	return &result, err
}

// Delete remove um investimento pelo ObjectID.
func (r *MongoInvestmentRepository) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}

// Accrue insere uma lista de entries de rendimento de uma vez, recalculando o saldo
// acumulado a cada inserção. É idempotente: o caller garante que os meses já não existem.
func (r *MongoInvestmentRepository) Accrue(ctx context.Context, id primitive.ObjectID, entries []models.InvestmentEntry) (*models.Investment, error) {
	if len(entries) == 0 {
		return r.FindByID(ctx, id)
	}

	for _, entry := range entries {
		current, err := r.FindByID(ctx, id)
		if err != nil || current == nil {
			return nil, err
		}
		newBalance := current.Balance + entry.Amount
		entry.Balance = newBalance
		current.Balance = newBalance
		current.AdvanceGoal()

		update := bson.M{
			"balance":     newBalance,
			"goal_amount": current.GoalAmount,
			"updated_at":  time.Now(),
		}
		_, err = r.collection.UpdateOne(ctx,
			bson.M{"_id": id},
			bson.M{
				"$set":  update,
				"$push": bson.M{"history": entry},
			},
		)
		if err != nil {
			return nil, err
		}
	}
	return r.FindByID(ctx, id)
}

// recalcBalance reconstrói o saldo cumulativo do histórico ordenado por date e persiste.
func (r *MongoInvestmentRepository) recalcBalance(ctx context.Context, id primitive.ObjectID) (*models.Investment, error) {
	inv, err := r.FindByID(ctx, id)
	if err != nil || inv == nil {
		return nil, err
	}

	sort.Slice(inv.History, func(i, j int) bool {
		return inv.History[i].Date.Before(inv.History[j].Date)
	})

	var runningBalance float64
	for i := range inv.History {
		runningBalance += inv.History[i].Amount
		runningBalance = math.Round(runningBalance*100) / 100
		inv.History[i].Balance = runningBalance
	}

	inv.Balance = runningBalance
	inv.AdvanceGoal()

	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	var result models.Investment
	err = r.collection.FindOneAndUpdate(ctx,
		bson.M{"_id": id},
		bson.M{"$set": bson.M{
			"history":     inv.History,
			"balance":     inv.Balance,
			"goal_amount": inv.GoalAmount,
			"updated_at":  time.Now(),
		}},
		opts,
	).Decode(&result)
	return &result, err
}

// DeleteHistoryEntry remove o entry identificado por date+type, recalcula o saldo do zero
// e retorna o documento atualizado.
func (r *MongoInvestmentRepository) DeleteHistoryEntry(ctx context.Context, id primitive.ObjectID, entryDate time.Time, entryType string) (*models.Investment, error) {
	_, err := r.collection.UpdateOne(ctx,
		bson.M{"_id": id},
		bson.M{"$pull": bson.M{
			"history": bson.M{
				"date": entryDate,
				"type": entryType,
			},
		}},
	)
	if err != nil {
		return nil, err
	}
	return r.recalcBalance(ctx, id)
}

// ReplaceHistoryEntry substitui o amount de um entry de tipo "interest" identificado por date,
// recalcula o saldo do zero e retorna o documento atualizado.
func (r *MongoInvestmentRepository) ReplaceHistoryEntry(ctx context.Context, id primitive.ObjectID, entryDate time.Time, newAmount float64) (*models.Investment, error) {
	inv, err := r.FindByID(ctx, id)
	if err != nil || inv == nil {
		return nil, err
	}

	// Remove o entry existente pelo date+type="interest".
	_, err = r.collection.UpdateOne(ctx,
		bson.M{"_id": id},
		bson.M{"$pull": bson.M{
			"history": bson.M{
				"date": entryDate,
				"type": "interest",
			},
		}},
	)
	if err != nil {
		return nil, err
	}

	// Localiza a note original para preservá-la.
	var originalNote string
	for _, e := range inv.History {
		if e.Date.Equal(entryDate) && e.Type == "interest" {
			originalNote = e.Note
			break
		}
	}

	// Reinsere com o novo amount (balance será recalculado a seguir).
	newEntry := models.InvestmentEntry{
		Date:   entryDate,
		Amount: newAmount,
		Type:   "interest",
		Note:   originalNote,
	}
	_, err = r.collection.UpdateOne(ctx,
		bson.M{"_id": id},
		bson.M{"$push": bson.M{"history": newEntry}},
	)
	if err != nil {
		return nil, err
	}

	return r.recalcBalance(ctx, id)
}
