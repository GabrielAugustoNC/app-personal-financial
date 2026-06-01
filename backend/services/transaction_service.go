// Pacote services implementa as regras de negócio da aplicação.
// Os services recebem DTOs dos handlers, aplicam validações e regras,
// e delegam operações de persistência para os repositórios.
// Analogia .NET: camada de Application Services / Use Cases
package services

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// TransactionService implementa interfaces.TransactionService.
// Contém todas as regras de negócio relacionadas a transações financeiras.
// Depende da interface do repositório — não da implementação concreta.
// Analogia .NET: class TransactionService : ITransactionService
type TransactionService struct {
	repository interfaces.TransactionRepository
}

// NewTransactionService cria uma nova instância do serviço de transações.
// Recebe o repositório via injeção de dependência — facilita testes com mocks.
// Analogia .NET: construtor com ITransactionRepository injetado pelo container DI
func NewTransactionService(repo interfaces.TransactionRepository) interfaces.TransactionService {
	return &TransactionService{repository: repo}
}


// GetPaginated aplica os filtros de domínio e retorna uma página de resultados.
// Usa FindAll e faz a paginação em memória quando o repositório não exponha um método
// específico de paginação.
func (s *TransactionService) GetPaginated(
	ctx context.Context,
	filter *models.TransactionFilter,
) (*models.PaginatedTransactions, error) {
	if filter == nil {
		filter = &models.TransactionFilter{}
	}

	mongoFilter := s.buildMongoFilter(filter)

	page := filter.Page
	if page < 1 {
		page = 1
	}

	limit := filter.Limit
	if limit < 1 {
		limit = 20
	}

	all, err := s.repository.FindAll(ctx, mongoFilter)
	if err != nil {
		return nil, err
	}

	total := int64(len(all))
	start := (page - 1) * limit
	if start < 0 {
		start = 0
	}
	if start > len(all) {
		start = len(all)
	}

	end := start + limit
	if end > len(all) {
		end = len(all)
	}

	pageData := all[start:end]
	totalPages := int64(0)
	if total > 0 {
		totalPages = (total + int64(limit) - 1) / int64(limit)
	}

	return &models.PaginatedTransactions{
		Data:       pageData,
		Total:      total,
		Page:       page,
		Limit:      limit,
		TotalPages: totalPages,
	}, nil
}

// buildMongoFilter converte o TransactionFilter de domínio em um filtro BSON.
// Centraliza a lógica compartilhada entre GetAll e GetPaginated.
func (s *TransactionService) buildMongoFilter(filter *models.TransactionFilter) bson.M {
	mongoFilter := bson.M{}
	if filter == nil {
		return mongoFilter
	}
	if filter.Type != "" {
		mongoFilter["type"] = filter.Type
	}
	if filter.Category != "" {
		mongoFilter["category"] = filter.Category
	}
	if filter.Title != "" {
		mongoFilter["title"] = bson.M{"$regex": filter.Title, "$options": "i"}
	}
	if !filter.StartDate.IsZero() || !filter.EndDate.IsZero() {
		dateFilter := bson.M{}
		if !filter.StartDate.IsZero() { dateFilter["$gte"] = filter.StartDate }
		if !filter.EndDate.IsZero()   { dateFilter["$lte"] = filter.EndDate   }
		mongoFilter["date"] = dateFilter
	}
	return mongoFilter
}

// GetAll converte o filtro e retorna todas as transações sem paginação.
// Usado pelo frontend para filtros de período (client-side) onde todos os dados são necessários.
func (s *TransactionService) GetAll(ctx context.Context, filter *models.TransactionFilter) ([]models.Transaction, error) {
	return s.repository.FindAll(ctx, s.buildMongoFilter(filter))
}

// GetByID valida o formato do ID, busca a transação e trata o caso não encontrado.
// A conversão de string para ObjectID é responsabilidade do service, não do handler.
// Analogia .NET: método que valida o Guid e lança NotFoundException se não encontrado
func (s *TransactionService) GetByID(ctx context.Context, id string) (*models.Transaction, error) {
	// Converte a string do parâmetro de rota para ObjectID do MongoDB
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, errors.New("ID inválido")
	}

	transaction, err := s.repository.FindByID(ctx, objectID)
	if err != nil {
		return nil, err
	}

	// Repositório retorna nil sem erro quando não encontrado — service converte em erro de negócio
	if transaction == nil {
		return nil, errors.New("transação não encontrada")
	}

	return transaction, nil
}

// Create mapeia o DTO de entrada para a entidade de domínio e persiste.
// A separação entre DTO e entidade evita que campos internos (ID, timestamps)
// sejam expostos ou sobrescritos por entradas externas.
// Analogia .NET: _mapper.Map<Transaction>(input) + _repository.AddAsync(entity)
func (s *TransactionService) Create(ctx context.Context, input *models.CreateTransactionInput) (*models.Transaction, error) {
	// Mapeia apenas os campos permitidos — ID e timestamps são gerados pelo repositório
	transaction := &models.Transaction{
		Title:       input.Title,
		Amount:      input.Amount,
		Type:        input.Type,
		Category:    input.Category,
		Description: input.Description,
		Date:        input.Date,
		Recurring:   input.Recurring,
		Frequency:   input.Frequency,
	}

	// Se recorrente, calcula a data do primeiro próximo lançamento
	if input.Recurring && input.Frequency != "" {
		nextDue := calculateNextDue(input.Date, input.Frequency)
		transaction.NextDueDate = &nextDue
	}

	return s.repository.Create(ctx, transaction)
}

// Update aplica atualização parcial — apenas os campos com valores são incluídos.
// Campos zero-value são ignorados, preservando os valores existentes no banco.
// Analogia .NET: método PATCH com verificação de propriedades não nulas
func (s *TransactionService) Update(ctx context.Context, id string, input *models.UpdateTransactionInput) (*models.Transaction, error) {
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, errors.New("ID inválido")
	}

	// Constrói o mapa de atualização apenas com os campos que foram enviados
	update := bson.M{"updated_at": time.Now()}

	if input.Title != "" {
		update["title"] = input.Title
	}
	if input.Amount > 0 {
		update["amount"] = input.Amount
	}
	if input.Type != "" {
		update["type"] = input.Type
	}
	if input.Category != "" {
		update["category"] = input.Category
	}
	if input.Description != "" {
		update["description"] = input.Description
	}
	if !input.Date.IsZero() {
		update["date"] = input.Date
	}
	if input.Recurring != nil {
		update["recurring"] = *input.Recurring
		if !*input.Recurring {
			update["frequency"]     = ""
			update["next_due_date"] = nil
		}
	}
	if input.Frequency != "" {
		update["frequency"] = input.Frequency
	}

	return s.repository.Update(ctx, objectID, update)
}

// Delete valida o ID e remove a transação do banco de dados.
// Analogia .NET: _repository.DeleteAsync(id)
func (s *TransactionService) Delete(ctx context.Context, id string) error {
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return errors.New("ID inválido")
	}

	return s.repository.Delete(ctx, objectID)
}

// BulkImport valida e importa uma lista de transações de um arquivo JSON externo.
// Itera sobre cada item, faz o parse da data em múltiplos formatos aceitos
// e pula silenciosamente os itens inválidos para maximizar o aproveitamento do arquivo.
// Ao final, delega a inserção em massa para o repositório com InsertMany.
// Analogia .NET: serviço de importação com validação por item e salvamento em lote
func (s *TransactionService) BulkImport(ctx context.Context, items []models.ImportTransactionItem) (int, error) {
	if len(items) == 0 {
		return 0, errors.New("nenhum item para importar")
	}

	transactions := make([]models.Transaction, 0, len(items))
	now := time.Now()

	for _, item := range items {
		// Pula itens com campos obrigatórios ausentes ou inválidos
		if item.Title == "" || item.Amount <= 0 || item.Type == "" || item.Category == "" {
			continue
		}

		// Tenta parsear a data nos formatos mais comuns (RFC3339, RFC3339Nano, só data)
		// Usa o momento atual como fallback se nenhum formato for reconhecido
		parsedDate := now
		for _, layout := range []string{time.RFC3339, time.RFC3339Nano, "2006-01-02"} {
			if t, err := time.Parse(layout, item.Date.Value); err == nil {
				parsedDate = t
				break
			}
		}

		transactions = append(transactions, models.Transaction{
			ID:          primitive.NewObjectID(),
			Title:       item.Title,
			Amount:      item.Amount,
			Type:        item.Type,
			Category:    item.Category,
			Description: item.Description,
			Date:        parsedDate,
			CreatedAt:   now,
			UpdatedAt:   now,
		})
	}

	if len(transactions) == 0 {
		return 0, errors.New("nenhum item válido encontrado no arquivo")
	}

	return s.repository.BulkCreate(ctx, transactions)
}

// GetSummary delega o cálculo do resumo financeiro ao repositório.
// O cálculo é feito via aggregation pipeline diretamente no MongoDB
// para máxima eficiência — sem transferir todos os documentos para a aplicação.
// Analogia .NET: _repository.GetFinancialSummaryAsync()
func (s *TransactionService) GetSummary(ctx context.Context) (*models.TransactionSummary, error) {
	return s.repository.GetSummary(ctx)
}

// UpdateCategoryByTitleSimilarity atualiza a categoria de todas as transações
// cujo título tenha pelo menos 50% de similaridade com o título fornecido.
// Usado quando o usuário altera a categoria de uma transação na lista —
// o sistema propaga automaticamente para transações com nomes parecidos.
//
// O algoritmo usa similaridade de Jaro-Winkler simplificada:
// compara o número de caracteres comuns / comprimento médio dos títulos.
// Analogia .NET: método de serviço com LINQ + Levenshtein customizado
func (s *TransactionService) UpdateCategoryByTitleSimilarity(
	ctx context.Context,
	referenceTitle string,
	newCategory string,
) (int64, error) {
	// Busca todas as transações para calcular similaridade no serviço.
	// Para bases grandes isso seria feito com index de texto no MongoDB,
	// mas para uso pessoal é suficiente e evita dependência de índice especial.
	all, err := s.repository.FindAll(ctx, bson.M{})
	if err != nil {
		return 0, err
	}

	const minSimilarity = 0.50
	var updated int64

	for _, t := range all {
		if titleSimilarity(referenceTitle, t.Title) >= minSimilarity {
			objectID := t.ID
			_, err := s.repository.Update(ctx, objectID, bson.M{"category": newCategory})
			if err == nil {
				updated++
			}
		}
	}

	return updated, nil
}

// titleSimilarity calcula a similaridade entre dois títulos usando
// o coeficiente de Sørensen–Dice sobre bigramas (pares de caracteres).
// Retorna valor entre 0.0 (totalmente diferente) e 1.0 (idênticos).
// É mais robusto que distância de Levenshtein simples para títulos em português.
func titleSimilarity(a, b string) float64 {
	a = normalizeTitle(a)
	b = normalizeTitle(b)

	if a == b {
		return 1.0
	}
	if len(a) < 2 || len(b) < 2 {
		return 0.0
	}

	bigramsA := bigrams(a)
	bigramsB := bigrams(b)

	// Conta interseção dos bigramas
	intersection := 0
	usedB := make([]bool, len(bigramsB))
	for _, bg := range bigramsA {
		for j, bgB := range bigramsB {
			if !usedB[j] && bg == bgB {
				intersection++
				usedB[j] = true
				break
			}
		}
	}

	return float64(2*intersection) / float64(len(bigramsA)+len(bigramsB))
}

// bigrams extrai todos os pares de caracteres adjacentes de uma string.
// Exemplo: "salário" → ["sa", "al", "lá", "ár", "ri", "io"]
func bigrams(s string) []string {
	runes := []rune(s)
	result := make([]string, 0, len(runes)-1)
	for i := 0; i < len(runes)-1; i++ {
		result = append(result, string(runes[i:i+2]))
	}
	return result
}

// normalizeTitle converte para minúsculas e remove espaços extras.
func normalizeTitle(s string) string {
	result := make([]rune, 0, len(s))
	prevSpace := false
	for _, r := range []rune(strings.ToLower(strings.TrimSpace(s))) {
		if r == ' ' {
			if !prevSpace {
				result = append(result, r)
			}
			prevSpace = true
		} else {
			result = append(result, r)
			prevSpace = false
		}
	}
	return string(result)
}
