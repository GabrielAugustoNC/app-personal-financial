package services

import (
	"context"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

var defaultCategories = []struct{ Name, Type string }{
	{"Moradia", "expense"}, {"Alimentação", "expense"}, {"Transporte", "expense"},
	{"Saúde", "expense"}, {"Educação", "expense"}, {"Lazer", "expense"},
	{"Vestuário", "expense"}, {"Cartão de Crédito", "expense"}, {"Empréstimos", "expense"},
	{"Assinaturas", "expense"}, {"Outros", "expense"},
	{"Salário", "income"}, {"Freelance", "income"}, {"Investimentos", "income"},
	{"Presente", "income"}, {"Outros Rendimentos", "income"},
}

type categoryService struct {
	repository interfaces.CategoryRepository
}

func NewCategoryService(repo interfaces.CategoryRepository) interfaces.CategoryService {
	return &categoryService{repository: repo}
}

func (s *categoryService) GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.Category, error) {
	return s.repository.FindAll(ctx, bson.M{"user_id": userID})
}

func (s *categoryService) Create(ctx context.Context, userID primitive.ObjectID, input *models.CreateCategoryInput) (*models.Category, error) {
	cat := &models.Category{
		UserID: userID,
		Name:   input.Name,
		Type:   models.CategoryType(input.Type),
	}
	return s.repository.Create(ctx, cat)
}

func (s *categoryService) Delete(ctx context.Context, userID primitive.ObjectID, id string) error {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil { return err }
	return s.repository.Delete(ctx, objID)
}

// EnsureDefaults cria as 16 categorias padrão para um usuário caso ele ainda não tenha nenhuma.
func (s *categoryService) EnsureDefaults(ctx context.Context, userID primitive.ObjectID) error {
	existing, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil { return err }
	if len(existing) > 0 { return nil }

	for _, def := range defaultCategories {
		cat := &models.Category{
			UserID: userID,
			Name:   def.Name,
			Type:   models.CategoryType(def.Type),
		}
		if _, err := s.repository.Create(ctx, cat); err != nil { return err }
	}
	return nil
}

func (s *categoryService) UpdateCategoryBulk(ctx context.Context, userID primitive.ObjectID, referenceTitle, newCategory string) error {
	return nil // delegado ao TransactionService.UpdateCategoryByTitleSimilarity
}
