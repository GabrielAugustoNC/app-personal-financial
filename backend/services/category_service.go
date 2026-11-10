package services

import (
	"context"
	"fmt"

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
		Icon:   input.Icon,
	}
	return s.repository.Create(ctx, cat)
}

func (s *categoryService) Delete(ctx context.Context, userID primitive.ObjectID, id string) error {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}
	return s.repository.Delete(ctx, objID)
}

// Update renomeia e/ou troca o ícone de uma categoria, verificando que pertence ao usuário.
func (s *categoryService) Update(ctx context.Context, userID primitive.ObjectID, id string, input *models.UpdateCategoryInput) (*models.Category, error) {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, err
	}
	// Verifica ownership antes de atualizar
	cats, err := s.repository.FindAll(ctx, bson.M{"_id": objID, "user_id": userID})
	if err != nil || len(cats) == 0 {
		return nil, fmt.Errorf("categoria não encontrada ou sem permissão")
	}
	return s.repository.Update(ctx, objID, input)
}

func (s *categoryService) EnsureDefaults(ctx context.Context, userID primitive.ObjectID) error {
	existing, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil {
		return err
	}
	if len(existing) > 0 {
		return nil
	}
	for _, def := range defaultCategories {
		cat := &models.Category{
			UserID: userID,
			Name:   def.Name,
			Type:   models.CategoryType(def.Type),
		}
		if _, err := s.repository.Create(ctx, cat); err != nil {
			return err
		}
	}
	return nil
}

func (s *categoryService) UpdateCategoryBulk(ctx context.Context, userID primitive.ObjectID, referenceTitle, newCategory string) error {
	return nil
}
