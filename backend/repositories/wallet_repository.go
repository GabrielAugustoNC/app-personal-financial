// Repositório da carteira — implementa o acesso ao documento singleton na collection "settings"
// e ao histórico de alterações em "wallet_history".
// O padrão upsert garante que sempre exista exatamente um documento com type="wallet".
// Analogia .NET: class WalletRepository : IWalletRepository com FindOneAndUpdate
package repositories

import (
	"context"
	"fmt"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// MongoWalletRepository implementa interfaces.WalletRepository usando MongoDB.
// Persiste o saldo singleton na collection "settings" e o histórico em "wallet_history".
type MongoWalletRepository struct {
	collection *mongo.Collection // settings — saldo singleton
	history    *mongo.Collection // wallet_history — série temporal de alterações
}

// NewMongoWalletRepository cria uma instância do repositório com as collections necessárias.
// Retorna a interface para manter baixo acoplamento entre camadas.
func NewMongoWalletRepository(db *mongo.Database) interfaces.WalletRepository {
	return &MongoWalletRepository{
		collection: db.Collection("settings"),
		history:    db.Collection("wallet_history"),
	}
}

// Get busca o documento de carteira na collection "settings".
// Retorna um Wallet com balance zero se nenhum documento foi criado ainda (primeira execução).
// Analogia .NET: FindAsync + retorno de objeto default quando não encontrado
func (r *MongoWalletRepository) Get(ctx context.Context, userID primitive.ObjectID) (*models.Wallet, error) {
	var wallet models.Wallet

	err := r.collection.FindOne(ctx, bson.M{"type": "wallet", "user_id": userID}).Decode(&wallet)
	if err == mongo.ErrNoDocuments {
		// Primeira execução: retorna zero-value sem erro — o frontend exibe R$ 0,00
		return &models.Wallet{Balance: 0, Type: "wallet"}, nil
	}
	if err != nil {
		return nil, err
	}

	return &wallet, nil
}

// Upsert cria ou atualiza o documento de carteira usando FindOneAndUpdate com upsert=true.
// $set atualiza balance e updated_at em toda execução.
// $setOnInsert define _id e type apenas na criação — evita sobrescrever o ID existente.
// ReturnDocument.After garante que o documento retornado reflita os valores atualizados.
// Analogia .NET: dbContext.Settings.AddOrUpdate(wallet) + SaveChangesAsync()
func (r *MongoWalletRepository) Upsert(ctx context.Context, wallet *models.Wallet) (*models.Wallet, error) {
	wallet.UpdatedAt = time.Now()
	filter := bson.M{"type": "wallet", "user_id": wallet.UserID}
	update := bson.M{
		"$set": bson.M{
			"balance":    wallet.Balance,
			"user_id":    wallet.UserID,
			"updated_at": wallet.UpdatedAt,
		},
		"$setOnInsert": bson.M{
			"_id":  primitive.NewObjectID(),
			"type": "wallet",
		},
	}
	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var result models.Wallet
	if err := r.collection.FindOneAndUpdate(ctx, filter, update, opts).Decode(&result); err != nil {
		return nil, err
	}
	return &result, nil
}

// AddHistory insere um registro na collection "wallet_history" com o saldo e o timestamp atuais.
// Chamado pelo serviço sempre que o usuário confirmar uma alteração manual no saldo.
// O registro usa a data/hora atual (UTC) como chave temporal da série.
func (r *MongoWalletRepository) AddHistory(ctx context.Context, userID primitive.ObjectID, balance float64) error {
	entry := models.WalletHistory{
		ID:         primitive.NewObjectID(),
		UserID:     userID,
		Balance:    balance,
		RecordedAt: time.Now().UTC(),
	}
	_, err := r.history.InsertOne(ctx, entry)
	return err
}

// GetHistory agrega os registros de wallet_history por mês para o ano informado.
// Retorna o ÚLTIMO saldo registrado em cada mês (snapshot mais recente do mês),
// o que reflete melhor o estado final da carteira naquele período.
func (r *MongoWalletRepository) GetHistory(ctx context.Context, userID primitive.ObjectID, year int) ([]models.WalletHistoryPoint, error) {
	yearStart := time.Date(year, time.January, 1, 0, 0, 0, 0, time.UTC)
	yearEnd := time.Date(year+1, time.January, 1, 0, 0, 0, 0, time.UTC)

	pipeline := mongo.Pipeline{
		// Filtra pelo usuário e pelo ano solicitado
		{{Key: "$match", Value: bson.D{
			{Key: "user_id", Value: userID},
			{Key: "recorded_at", Value: bson.D{
				{Key: "$gte", Value: yearStart},
				{Key: "$lt", Value: yearEnd},
			}},
		}}},
		// Ordena por data para que $last capture o registro mais recente do mês
		{{Key: "$sort", Value: bson.D{{Key: "recorded_at", Value: 1}}}},
		// Agrupa por mês — captura o último saldo registrado em cada mês
		{{Key: "$group", Value: bson.D{
			{Key: "_id", Value: bson.D{
				{Key: "month", Value: bson.D{{Key: "$month", Value: "$recorded_at"}}},
			}},
			{Key: "balance", Value: bson.D{{Key: "$last", Value: "$balance"}}},
		}}},
		{{Key: "$sort", Value: bson.D{{Key: "_id.month", Value: 1}}}},
	}

	cursor, err := r.history.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	type rawResult struct {
		ID struct {
			Month int `bson:"month"`
		} `bson:"_id"`
		Balance float64 `bson:"balance"`
	}

	var rawResults []rawResult
	if err := cursor.All(ctx, &rawResults); err != nil {
		return nil, err
	}

	monthNames := []string{"", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"}
	points := make([]models.WalletHistoryPoint, 0, len(rawResults))
	for _, r := range rawResults {
		if r.ID.Month < 1 || r.ID.Month > 12 {
			continue
		}
		points = append(points, models.WalletHistoryPoint{
			Month:   fmt.Sprintf("%s/%d", monthNames[r.ID.Month], year),
			Year:    year,
			Balance: r.Balance,
		})
	}

	return points, nil
}
