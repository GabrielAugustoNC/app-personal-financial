package services

import (
	"context"
	"math"
	"strings"
	"time"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type transactionService struct {
	repository interfaces.TransactionRepository
}

func NewTransactionService(repo interfaces.TransactionRepository) interfaces.TransactionService {
	return &transactionService{repository: repo}
}

// buildFilter constrói o filtro BSON a partir de TransactionFilter.
// user_id é sempre incluído para garantir isolamento por usuário.
func buildFilter(filter *models.TransactionFilter) bson.M {
	f := bson.M{}
	if !filter.UserID.IsZero() {
		f["user_id"] = filter.UserID
	}
	if filter.Type != "" {
		f["type"] = filter.Type
	}
	if filter.Category != "" {
		f["category"] = filter.Category
	}
	if filter.Title != "" {
		f["title"] = bson.M{"$regex": filter.Title, "$options": "i"}
	}
	if filter.Tag != "" {
		f["tags"] = bson.M{"$in": []string{filter.Tag}}
	}
	dateFilter := bson.M{}
	if !filter.StartDate.IsZero() { dateFilter["$gte"] = filter.StartDate }
	if !filter.EndDate.IsZero()   { dateFilter["$lte"] = filter.EndDate   }
	if len(dateFilter) > 0        { f["date"] = dateFilter                }
	return f
}

func (s *transactionService) GetAll(ctx context.Context, filter *models.TransactionFilter) ([]models.Transaction, error) {
	return s.repository.FindAll(ctx, buildFilter(filter))
}

func (s *transactionService) GetByID(ctx context.Context, id string) (*models.Transaction, error) {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil { return nil, err }
	return s.repository.FindByID(ctx, objID)
}

func (s *transactionService) Create(ctx context.Context, input *models.CreateTransactionInput) (*models.Transaction, error) {
	tx := &models.Transaction{
		UserID:      input.UserID,
		Title:       input.Title,
		Amount:      math.Round(input.Amount*100) / 100,
		Type:        input.Type,
		Category:    input.Category,
		Description: input.Description,
		Date:        input.Date,
		Recurring:   input.Recurring,
		Frequency:   input.Frequency,
		Tags:        input.Tags,
	}
	if tx.Recurring {
		tx.NextDueDate = calculateNextDue(tx.Date, tx.Frequency)
	}
	return s.repository.Create(ctx, tx)
}

func (s *transactionService) Update(ctx context.Context, id string, input *models.UpdateTransactionInput) (*models.Transaction, error) {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil { return nil, err }

	update := bson.M{}
	if input.Title       != "" { update["title"]       = input.Title       }
	if input.Amount      != 0  { update["amount"]      = math.Round(input.Amount*100)/100 }
	if input.Type        != "" { update["type"]        = input.Type        }
	if input.Category    != "" { update["category"]    = input.Category    }
	if input.Description != "" { update["description"] = input.Description }
	if !input.Date.IsZero()    { update["date"]        = input.Date        }
	if input.Tags        != nil { update["tags"]       = input.Tags        }
	if input.Recurring        { update["recurring"]   = input.Recurring   }
	if input.Frequency   != "" { update["frequency"]  = input.Frequency   }

	return s.repository.Update(ctx, objID, update)
}

func (s *transactionService) Delete(ctx context.Context, userID primitive.ObjectID, id string) error {
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil { return err }

	tx, err := s.repository.FindByID(ctx, objID)
	if err != nil || tx == nil { return err }
	if tx.UserID != userID { return interfaces.ErrForbidden }
	return s.repository.Delete(ctx, objID)
}

func (s *transactionService) BulkImport(ctx context.Context, userID primitive.ObjectID, items []models.ImportTransactionItem) (int, error) {
	transactions := make([]models.Transaction, 0, len(items))
	for _, item := range items {
		date, err := parseFlexDate(item.Date)
		if err != nil { continue }
		tx := models.Transaction{
			ID:          primitive.NewObjectID(),
			UserID:      userID,
			Title:       item.Title,
			Amount:      math.Round(item.Amount*100) / 100,
			Type:        models.TransactionType(item.Type),
			Category:    item.Category,
			Description: item.Description,
			Date:        date,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		}
		transactions = append(transactions, tx)
	}
	return s.repository.BulkCreate(ctx, transactions)
}

func (s *transactionService) GetSummary(ctx context.Context, userID primitive.ObjectID) (*models.TransactionSummary, error) {
	return s.repository.GetSummary(ctx, userID)
}

func (s *transactionService) UpdateCategoryByTitleSimilarity(ctx context.Context, userID primitive.ObjectID, referenceTitle, newCategory string) (int64, error) {
	txs, err := s.repository.FindAll(ctx, bson.M{"user_id": userID})
	if err != nil { return 0, err }

	var updated int64
	for _, tx := range txs {
		if tx.Category == newCategory { continue }
		if sorensendice(tx.Title, referenceTitle) >= 0.5 {
			if _, err := s.repository.Update(ctx, tx.ID, bson.M{"category": newCategory}); err == nil {
				updated++
			}
		}
	}
	return updated, nil
}

// ---- helpers ----

func parseFlexDate(raw string) (time.Time, error) {
	formats := []string{
		time.RFC3339, "2006-01-02", "02/01/2006", "01/02/2006",
		"2006-01-02T15:04:05Z", "2006-01-02 15:04:05",
	}
	for _, f := range formats {
		if t, err := time.Parse(f, raw); err == nil { return t, nil }
	}
	return time.Time{}, nil
}

func calculateNextDue(from time.Time, freq models.RecurringFrequency) *time.Time {
	var t time.Time
	switch freq {
	case models.FrequencyWeekly:  t = from.AddDate(0, 0, 7)
	case models.FrequencyMonthly: t = from.AddDate(0, 1, 0)
	case models.FrequencyYearly:  t = from.AddDate(1, 0, 0)
	default:                       t = from.AddDate(0, 1, 0)
	}
	return &t
}

// sorensendice calcula coeficiente de similaridade entre dois strings.
func sorensendice(a, b string) float64 {
	a = strings.ToLower(a); b = strings.ToLower(b)
	if a == b { return 1.0 }
	if len(a) < 2 || len(b) < 2 { return 0.0 }
	bigramsA := make(map[string]int)
	for i := 0; i < len(a)-1; i++ { bigramsA[a[i:i+2]]++ }
	intersection := 0
	for i := 0; i < len(b)-1; i++ {
		bigram := b[i : i+2]
		if bigramsA[bigram] > 0 { intersection++; bigramsA[bigram]-- }
	}
	return float64(2*intersection) / float64(len(a)+len(b)-2)
}
