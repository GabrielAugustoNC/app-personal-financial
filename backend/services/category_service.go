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
	txRepo     interfaces.TransactionRepository
}

func NewCategoryService(repo interfaces.CategoryRepository, txRepo interfaces.TransactionRepository) interfaces.CategoryService {
	return &categoryService{repository: repo, txRepo: txRepo}
}

func (s *categoryService) GetAll(ctx context.Context, userID primitive.ObjectID) ([]models.Category, error) {
	cats, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil {
		return nil, err
	}

	// Enriquece cada categoria com a contagem de transações
	for i := range cats {
		count, err := s.txRepo.CountByCategory(ctx, userID, cats[i].Name)
		if err != nil {
			return nil, err
		}
		cats[i].TransactionCount = count
	}

	return cats, nil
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

	// Verifica ownership e obtém o nome da categoria para checar transações vinculadas
	cats, err := s.repository.FindAll(ctx, bson.M{"_id": objID, "user_id": userID})
	if err != nil || len(cats) == 0 {
		return fmt.Errorf("categoria não encontrada ou sem permissão")
	}

	count, err := s.txRepo.CountByCategory(ctx, userID, cats[0].Name)
	if err != nil {
		return err
	}
	if count > 0 {
		return fmt.Errorf("não é possível excluir: categoria possui %d transação(ões) vinculada(s)", count)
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

// Migrate move todas as transações de fromID para a categoria toID e então exclui fromID.
// Ambas as categorias precisam pertencer ao usuário.
func (s *categoryService) Migrate(ctx context.Context, userID primitive.ObjectID, fromID, toID string) error {
	fromObjID, err := primitive.ObjectIDFromHex(fromID)
	if err != nil {
		return fmt.Errorf("ID de origem inválido")
	}
	toObjID, err := primitive.ObjectIDFromHex(toID)
	if err != nil {
		return fmt.Errorf("ID de destino inválido")
	}

	// Valida ownership de ambas as categorias
	fromCats, err := s.repository.FindAll(ctx, bson.M{"_id": fromObjID, "user_id": userID})
	if err != nil || len(fromCats) == 0 {
		return fmt.Errorf("categoria de origem não encontrada ou sem permissão")
	}
	toCats, err := s.repository.FindAll(ctx, bson.M{"_id": toObjID, "user_id": userID})
	if err != nil || len(toCats) == 0 {
		return fmt.Errorf("categoria de destino não encontrada ou sem permissão")
	}
	if fromObjID == toObjID {
		return fmt.Errorf("origem e destino não podem ser a mesma categoria")
	}

	// Migra as transações
	if _, err := s.txRepo.MigrateCategory(ctx, userID, fromCats[0].Name, toCats[0].Name); err != nil {
		return fmt.Errorf("erro ao migrar transações: %w", err)
	}

	// Remove a categoria de origem (que agora não possui mais transações)
	return s.repository.Delete(ctx, fromObjID)
}
