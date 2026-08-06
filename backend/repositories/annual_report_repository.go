package repositories

import (
	"context"
	"math"
	"time"

	"github.com/user/financas-api/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

// MongoAnnualReportRepository calcula o relatório anual via aggregation pipeline.
// Separado do analytics repository pois tem escopo e granularidade diferentes.
type MongoAnnualReportRepository struct {
	transactions *mongo.Collection
}

func NewMongoAnnualReportRepository(db *mongo.Database) *MongoAnnualReportRepository {
	return &MongoAnnualReportRepository{transactions: db.Collection("transactions")}
}

// GetAnnualReport agrega todas as métricas do ano solicitado em uma única query,
// restrita ao usuário autenticado.
func (r *MongoAnnualReportRepository) GetAnnualReport(ctx context.Context, userID primitive.ObjectID, year int) (*models.AnnualReport, error) {
	yearStart := time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC)
	yearEnd := time.Date(year+1, 1, 1, 0, 0, 0, 0, time.UTC)

	// ---- Pipeline: agrupa receitas e despesas por mês ----
	monthPipeline := mongo.Pipeline{
		{{Key: "$match", Value: bson.D{
			{Key: "user_id", Value: userID},
			{Key: "date", Value: bson.D{
				{Key: "$gte", Value: yearStart},
				{Key: "$lt", Value: yearEnd},
			}},
		}}},
		{{Key: "$group", Value: bson.D{
			{Key: "_id", Value: bson.D{
				{Key: "month", Value: bson.D{{Key: "$month", Value: "$date"}}},
				{Key: "type", Value: "$type"},
			}},
			{Key: "total", Value: bson.D{{Key: "$sum", Value: "$amount"}}},
		}}},
	}

	cursor, err := r.transactions.Aggregate(ctx, monthPipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	type rawMonth struct {
		ID struct {
			Month int    `bson:"month"`
			Type  string `bson:"type"`
		} `bson:"_id"`
		Total float64 `bson:"total"`
	}

	var rawMonths []rawMonth
	if err := cursor.All(ctx, &rawMonths); err != nil {
		return nil, err
	}

	// Constrói mapa mês → {income, expense}
	type monthData struct{ Income, Expense float64 }
	months := make(map[int]*monthData)
	for m := 1; m <= 12; m++ {
		months[m] = &monthData{}
	}
	for _, r := range rawMonths {
		if r.ID.Type == "income" {
			months[r.ID.Month].Income = r.Total
		} else {
			months[r.ID.Month].Expense = r.Total
		}
	}

	// ---- Pipeline: top 5 categorias do ano ----
	catPipeline := mongo.Pipeline{
		{{Key: "$match", Value: bson.D{
			{Key: "user_id", Value: userID},
			{Key: "type", Value: "expense"},
			{Key: "date", Value: bson.D{
				{Key: "$gte", Value: yearStart},
				{Key: "$lt", Value: yearEnd},
			}},
		}}},
		{{Key: "$group", Value: bson.D{
			{Key: "_id", Value: "$category"},
			{Key: "amount", Value: bson.D{{Key: "$sum", Value: "$amount"}}},
			{Key: "count", Value: bson.D{{Key: "$sum", Value: 1}}},
		}}},
		{{Key: "$sort", Value: bson.D{{Key: "amount", Value: -1}}}},
		{{Key: "$limit", Value: 5}},
	}

	catCursor, err := r.transactions.Aggregate(ctx, catPipeline)
	if err != nil {
		return nil, err
	}
	defer catCursor.Close(ctx)

	type rawCat struct {
		Category string  `bson:"_id"`
		Amount   float64 `bson:"amount"`
		Count    int     `bson:"count"`
	}

	var rawCats []rawCat
	if err := catCursor.All(ctx, &rawCats); err != nil {
		return nil, err
	}

	// ---- Monta o relatório ----
	report := &models.AnnualReport{Year: year}

	monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
		"Jul", "Aug", "Sep", "Oct", "Nov", "Dec"}

	var bestMonth, worstMonth *models.MonthlyEvolution
	var totalIncome, totalExpenses float64
	var positiveMonths, negativeMonths, activeMonths int

	for m := 1; m <= 12; m++ {
		d := months[m]
		if d.Income == 0 && d.Expense == 0 {
			continue // ignora meses sem movimentação
		}

		activeMonths++
		balance := d.Income - d.Expense
		totalIncome += d.Income
		totalExpenses += d.Expense

		if balance > 0 {
			positiveMonths++
		} else {
			negativeMonths++
		}

		entry := models.MonthlyEvolution{
			Month:    monthNames[m],
			Year:     year,
			Income:   math.Round(d.Income*100) / 100,
			Expenses: math.Round(d.Expense*100) / 100,
			Balance:  math.Round(balance*100) / 100,
		}
		report.MonthlyBreakdown = append(report.MonthlyBreakdown, entry)

		if bestMonth == nil || balance > bestMonth.Balance {
			bestMonth = &entry
		}
		if worstMonth == nil || balance < worstMonth.Balance {
			worstMonth = &entry
		}
	}

	// Totais e médias
	report.TotalIncome = math.Round(totalIncome*100) / 100
	report.TotalExpenses = math.Round(totalExpenses*100) / 100
	report.NetBalance = math.Round((totalIncome-totalExpenses)*100) / 100
	report.PositiveMonths = positiveMonths
	report.NegativeMonths = negativeMonths

	if totalIncome > 0 {
		savings := ((totalIncome - totalExpenses) / totalIncome) * 100
		report.SavingsRate = math.Round(savings*10) / 10
	}
	if activeMonths > 0 {
		report.AvgMonthlyIncome = math.Round((totalIncome/float64(activeMonths))*100) / 100
		report.AvgMonthlyExpense = math.Round((totalExpenses/float64(activeMonths))*100) / 100
	}

	if bestMonth != nil {
		report.BestMonth = *bestMonth
	}
	if worstMonth != nil {
		report.WorstMonth = *worstMonth
	}

	// Top categorias com percentual
	for _, cat := range rawCats {
		pct := 0.0
		if totalExpenses > 0 {
			pct = math.Round((cat.Amount/totalExpenses)*1000) / 10
		}
		report.TopCategories = append(report.TopCategories, models.CategoryBreakdown{
			Category:   cat.Category,
			Amount:     math.Round(cat.Amount*100) / 100,
			Percentage: pct,
			Count:      cat.Count,
		})
	}

	return report, nil
}
