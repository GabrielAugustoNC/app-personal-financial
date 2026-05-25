// Modelo de relatório anual consolidado.
// Agregado via pipeline MongoDB — sem transferir todos os documentos para a aplicação.
package models

// AnnualReport consolida todas as métricas de um ano específico.
// Retornado pelo endpoint GET /api/analytics/annual?year=N
// Analogia .NET: ViewModel AnnualReportResponse com DTOs aninhados.
type AnnualReport struct {
	Year              int                  `json:"year"`
	TotalIncome       float64              `json:"total_income"`
	TotalExpenses     float64              `json:"total_expenses"`
	NetBalance        float64              `json:"net_balance"`
	SavingsRate       float64              `json:"savings_rate"`       // % poupada do total recebido
	PositiveMonths    int                  `json:"positive_months"`    // meses com saldo positivo
	NegativeMonths    int                  `json:"negative_months"`    // meses com saldo negativo
	BestMonth         MonthlyEvolution     `json:"best_month"`         // mês com maior saldo
	WorstMonth        MonthlyEvolution     `json:"worst_month"`        // mês com pior saldo
	MonthlyBreakdown  []MonthlyEvolution   `json:"monthly_breakdown"`  // todos os meses do ano
	TopCategories     []CategoryBreakdown  `json:"top_categories"`     // top 5 categorias do ano
	AvgMonthlyIncome  float64              `json:"avg_monthly_income"`
	AvgMonthlyExpense float64              `json:"avg_monthly_expense"`
}
