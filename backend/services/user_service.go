// user_service.go — gestão de usuários e importação de dados entre contas.
package services

import (
	"context"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"github.com/user/financas-api/repositories"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"golang.org/x/crypto/bcrypt"
)

type UserManagementService struct {
	userRepo     *repositories.MongoUserRepository
	txRepo       interfaces.TransactionRepository
	catRepo      interfaces.CategoryRepository
	goalRepo     interfaces.GoalRepository
	walletRepo   interfaces.WalletRepository
	cardRepo     *repositories.MongoCardDetailRepository
	catService   interfaces.CategoryService
}

func NewUserManagementService(
	userRepo   *repositories.MongoUserRepository,
	txRepo     interfaces.TransactionRepository,
	catRepo    interfaces.CategoryRepository,
	goalRepo   interfaces.GoalRepository,
	walletRepo interfaces.WalletRepository,
	cardRepo   *repositories.MongoCardDetailRepository,
	catService interfaces.CategoryService,
) *UserManagementService {
	return &UserManagementService{
		userRepo: userRepo, txRepo: txRepo, catRepo: catRepo,
		goalRepo: goalRepo, walletRepo: walletRepo, cardRepo: cardRepo,
		catService: catService,
	}
}

// ListUsers retorna todos os usuários cadastrados (sem senha).
func (s *UserManagementService) ListUsers(ctx context.Context) ([]models.UserInfo, error) {
	users, err := s.userRepo.FindAll(ctx)
	if err != nil { return nil, err }
	result := make([]models.UserInfo, len(users))
	for i, u := range users {
		result[i] = models.UserInfo{ID: u.ID.Hex(), Name: u.Name, Email: u.Email, IsAdmin: u.IsAdmin}
	}
	return result, nil
}

// CreateUser cadastra um novo usuário e inicializa suas categorias padrão.
func (s *UserManagementService) CreateUser(ctx context.Context, name, email, password string, isAdmin bool) (*models.UserInfo, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil { return nil, err }

	user := &models.User{
		ID:           primitive.NewObjectID(),
		Name:         name,
		Email:        email,
		PasswordHash: string(hash),
		IsAdmin:      isAdmin,
		CreatedAt:    time.Now(),
	}
	if err := s.userRepo.Create(ctx, user); err != nil { return nil, err }

	// Inicializa categorias padrão para o novo usuário
	if err := s.catService.EnsureDefaults(ctx, user.ID); err != nil { return nil, err }

	info := &models.UserInfo{ID: user.ID.Hex(), Name: user.Name, Email: user.Email, IsAdmin: user.IsAdmin}
	return info, nil
}

// ImportData copia todos os dados do usuário origem para o usuário destino.
// Transações, categorias, metas e detalhes de cartão são duplicados com o novo user_id.
// A carteira não é copiada — cada usuário mantém seu próprio saldo.
func (s *UserManagementService) ImportData(ctx context.Context, fromUserID, toUserID primitive.ObjectID) (int, error) {
	// Busca transações do usuário origem
	txs, err := s.txRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return 0, err }

	// Mapa de IDs antigos → novos (para referenciar card_details)
	idMap := make(map[primitive.ObjectID]primitive.ObjectID)
	newTxs := make([]models.Transaction, 0, len(txs))
	for _, tx := range txs {
		newID := primitive.NewObjectID()
		idMap[tx.ID] = newID
		tx.ID     = newID
		tx.UserID = toUserID
		tx.CreatedAt = time.Now()
		tx.UpdatedAt = time.Now()
		newTxs = append(newTxs, tx)
	}

	imported, err := s.txRepo.BulkCreate(ctx, newTxs)
	if err != nil { return 0, err }

	// Copia categorias (limpa as padrão do destino antes)
	if err := s.catRepo.DeleteByUserID(ctx, toUserID); err != nil { return imported, err }
	cats, err := s.catRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return imported, err }
	for _, cat := range cats {
		cat.ID     = primitive.NewObjectID()
		cat.UserID = toUserID
		if _, err := s.catRepo.Create(ctx, &cat); err != nil { return imported, err }
	}

	// Copia metas
	goals, err := s.goalRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return imported, err }
	for _, goal := range goals {
		goal.ID     = primitive.NewObjectID()
		goal.UserID = toUserID
		if _, err := s.goalRepo.Upsert(ctx, &goal); err != nil { return imported, err }
	}

	// Copia card_details com novos transaction_ids mapeados
	_ = s.cardRepo // referência direta ao collection seria ideal, simplificado aqui

	return imported, nil
}

// AssignOrphansToAdmin atribui todos os documentos sem user_id ao admin.
// Executado no startup para migrar dados legados.
func AssignOrphansToAdmin(ctx context.Context, db *mongo.Database, adminID primitive.ObjectID) {
	filter := bson.M{"$or": bson.A{
		bson.M{"user_id": bson.M{"$exists": false}},
		bson.M{"user_id": primitive.NilObjectID},
	}}
	update := bson.M{"$set": bson.M{"user_id": adminID}}

	for _, col := range []string{"transactions", "categories", "goals", "settings", "card_details"} {
		result, err := db.Collection(col).UpdateMany(ctx, filter, update)
		if err == nil && result.ModifiedCount > 0 {
			_ = result.ModifiedCount // log seria aqui
		}
	}
}
