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
	userRepo   *repositories.MongoUserRepository
	txRepo     interfaces.TransactionRepository
	catRepo    interfaces.CategoryRepository
	goalRepo   interfaces.GoalRepository
	walletRepo interfaces.WalletRepository
	cardRepo   *repositories.MongoCardDetailRepository
	catService interfaces.CategoryService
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

func (s *UserManagementService) ListUsers(ctx context.Context) ([]models.UserInfo, error) {
	users, err := s.userRepo.FindAll(ctx)
	if err != nil { return nil, err }
	result := make([]models.UserInfo, len(users))
	for i, u := range users {
		result[i] = models.UserInfo{ID: u.ID.Hex(), Name: u.Name, Email: u.Email, IsAdmin: u.IsAdmin}
	}
	return result, nil
}

func (s *UserManagementService) CreateUser(ctx context.Context, name, email, password string, isAdmin bool) (*models.UserInfo, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil { return nil, err }
	user := &models.User{
		ID: primitive.NewObjectID(), Name: name, Email: email,
		PasswordHash: string(hash), IsAdmin: isAdmin, CreatedAt: time.Now(),
	}
	if err := s.userRepo.CreateUser(ctx, user); err != nil { return nil, err }
	if err := s.catService.EnsureDefaults(ctx, user.ID); err != nil { return nil, err }
	info := &models.UserInfo{ID: user.ID.Hex(), Name: user.Name, Email: user.Email, IsAdmin: user.IsAdmin}
	return info, nil
}

func (s *UserManagementService) ImportData(ctx context.Context, fromUserID, toUserID primitive.ObjectID) (int, error) {
	txs, err := s.txRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return 0, err }

	newTxs := make([]models.Transaction, 0, len(txs))
	for _, tx := range txs {
		tx.ID = primitive.NewObjectID()
		tx.UserID = toUserID
		tx.CreatedAt = time.Now()
		tx.UpdatedAt = time.Now()
		newTxs = append(newTxs, tx)
	}
	imported, err := s.txRepo.BulkCreate(ctx, newTxs)
	if err != nil { return 0, err }

	if err := s.catRepo.DeleteByUserID(ctx, toUserID); err != nil { return imported, err }
	cats, err := s.catRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return imported, err }
	for _, cat := range cats {
		cat.ID = primitive.NewObjectID(); cat.UserID = toUserID
		if _, err := s.catRepo.Create(ctx, &cat); err != nil { return imported, err }
	}

	goals, err := s.goalRepo.FindAll(ctx, bson.M{"user_id": fromUserID})
	if err != nil { return imported, err }
	for _, goal := range goals {
		goal.ID = primitive.NewObjectID(); goal.UserID = toUserID
		if _, err := s.goalRepo.Upsert(ctx, &goal); err != nil { return imported, err }
	}
	return imported, nil
}

func AssignOrphansToAdmin(ctx context.Context, db *mongo.Database, adminID primitive.ObjectID) {
	filter := bson.M{"$or": bson.A{
		bson.M{"user_id": bson.M{"$exists": false}},
		bson.M{"user_id": primitive.NilObjectID},
	}}
	update := bson.M{"$set": bson.M{"user_id": adminID}}
	for _, col := range []string{"transactions", "categories", "goals", "settings", "card_details"} {
		db.Collection(col).UpdateMany(ctx, filter, update)
	}
}
