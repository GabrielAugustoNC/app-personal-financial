// Handler de investimentos — expõe CRUD + aportes + rendimentos.
// Segue o padrão do commitment_handler: handler usa o repositório direto,
// sempre validando middleware.GetUserID e a propriedade do documento.
package handlers

import (
	"fmt"
	"math"
	"net/http"
	"sort"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/models"
	"github.com/user/financas-api/repositories"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// MarginRatePP é a margem de erro da taxa informada, em pontos percentuais (±2 p.p.).
const MarginRatePP = 0.02

type InvestmentHandler struct {
	repo *repositories.MongoInvestmentRepository
}

func NewInvestmentHandler(repo *repositories.MongoInvestmentRepository) *InvestmentHandler {
	return &InvestmentHandler{repo: repo}
}

// resolveInvestment valida userID, parseia o :id e devolve o investimento do usuário.
// Centraliza as checagens comuns a todos os endpoints que recebem um ID.
func (h *InvestmentHandler) resolveInvestment(c *gin.Context) (*models.Investment, error) {
	userID, err := middleware.GetUserID(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return nil, err
	}

	id, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"})
		return nil, err
	}

	existing, err := h.repo.FindByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return nil, err
	}
	if existing == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "investimento não encontrado"})
		return nil, errNotFound
	}
	if existing.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "acesso negado"})
		return nil, errNotFound
	}
	return existing, nil
}

// errNotFound sinaliza que a resposta de erro já foi escrita no contexto.
var errNotFound = errSentinel{}

type errSentinel struct{}

func (errSentinel) Error() string { return "resposta já enviada" }

// parseFlexibleDate aceita "YYYY-MM-DD" ou RFC3339; retorna now se vazio/inválido.
func parseFlexibleDate(value string) time.Time {
	if value == "" {
		return time.Now()
	}
	for _, layout := range []string{"2006-01-02", time.RFC3339} {
		if t, err := time.Parse(layout, value); err == nil {
			return t
		}
	}
	return time.Now()
}

// GET /api/investments
func (h *InvestmentHandler) GetAll(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	items, err := h.repo.FindAll(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// POST /api/investments
func (h *InvestmentHandler) Create(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	var input models.CreateInvestmentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	item := &models.Investment{
		UserID:         userID,
		Name:           input.Name,
		InvestmentType: input.InvestmentType,
		MonthlyRate:    input.MonthlyRate,
		RateLow:        input.MonthlyRate - MarginRatePP,
		RateHigh:       input.MonthlyRate + MarginRatePP,
		Balance:        0,
	}

	// Meta opcional: sem valor informado, usa a escada progressiva automática.
	if input.GoalAmount > 0 {
		item.GoalAmount = input.GoalAmount
		item.GoalCustom = true
	} else {
		item.GoalAmount = models.AutoInvestmentGoal(0)
		item.GoalCustom = false
	}

	created, err := h.repo.Create(c.Request.Context(), item)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": created})
}

// PUT /api/investments/:id — edita nome, taxa e meta.
func (h *InvestmentHandler) Update(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	var input models.CreateInvestmentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	update := bson.M{
		"name":            input.Name,
		"investment_type": input.InvestmentType,
		"monthly_rate":    input.MonthlyRate,
		"rate_low":        input.MonthlyRate - MarginRatePP,
		"rate_high":       input.MonthlyRate + MarginRatePP,
	}

	// Meta: valor > 0 define meta personalizada; ausente volta ao modo automático.
	if input.GoalAmount > 0 {
		update["goal_amount"] = input.GoalAmount
		update["goal_custom"] = true
	} else {
		update["goal_amount"] = models.AutoInvestmentGoal(existing.Balance)
		update["goal_custom"] = false
	}

	updated, err := h.repo.Update(c.Request.Context(), existing.ID, update)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// DELETE /api/investments/:id
func (h *InvestmentHandler) Delete(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	if err := h.repo.Delete(c.Request.Context(), existing.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// POST /api/investments/:id/deposit — registra um aporte manual.
func (h *InvestmentHandler) Deposit(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	var input models.DepositInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	entry := models.InvestmentEntry{
		Date:   parseFlexibleDate(input.Date),
		Amount: input.Amount,
		Type:   "deposit",
		Note:   input.Note,
	}

	updated, err := h.repo.ApplyEntry(c.Request.Context(), existing.ID, entry)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// POST /api/investments/:id/interest — registra o rendimento do período.
func (h *InvestmentHandler) Interest(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	var input models.InterestInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.Amount == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "valor do rendimento deve ser diferente de zero"})
		return
	}

	entry := models.InvestmentEntry{
		Date:   parseFlexibleDate(input.Date),
		Amount: input.Amount,
		Type:   "interest",
	}

	updated, err := h.repo.ApplyEntry(c.Request.Context(), existing.ID, entry)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// monthKey retorna uma chave única "YYYY-MM" para identificar o mês de um entry.
func monthKey(t time.Time) string {
	return t.UTC().Format("2006-01")
}

// truncate2 trunca um float64 a 2 casas decimais.
func truncate2(v float64) float64 {
	return math.Trunc(v*100) / 100
}

// POST /api/investments/:id/accrue — calcula e insere rendimentos mensais automáticos pendentes.
func (h *InvestmentHandler) Accrue(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	if existing.Balance == 0 || existing.MonthlyRate == 0 || len(existing.History) == 0 {
		c.JSON(http.StatusOK, gin.H{"success": true, "data": existing, "accrued": 0})
		return
	}

	sorted := make([]models.InvestmentEntry, len(existing.History))
	copy(sorted, existing.History)
	sort.Slice(sorted, func(i, j int) bool {
		return sorted[i].Date.Before(sorted[j].Date)
	})

	// Mapeia quais meses já têm entry de tipo "interest".
	interestMonths := map[string]bool{}
	for _, e := range sorted {
		if e.Type == "interest" {
			interestMonths[monthKey(e.Date)] = true
		}
	}

	now := time.Now().UTC()
	currentMonthKey := monthKey(now)
	firstDate := sorted[0].Date.UTC()
	startYear, startMonth := firstDate.Year(), firstDate.Month()

	var toInsert []models.InvestmentEntry

	// Remove rendimento automático do mês corrente se existir (será recriado).
	for _, e := range sorted {
		if e.Type == "interest" && monthKey(e.Date) == currentMonthKey && e.Note == "rendimento automático" {
			_, removeErr := h.repo.DeleteHistoryEntry(c.Request.Context(), existing.ID, e.Date, "interest")
			if removeErr != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": removeErr.Error()})
				return
			}
			// Reatualiza sorted/interestMonths após remoção.
			existing, err = h.repo.FindByID(c.Request.Context(), existing.ID)
			if err != nil || existing == nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "investimento não encontrado após remoção"})
				return
			}
			sorted = make([]models.InvestmentEntry, len(existing.History))
			copy(sorted, existing.History)
			sort.Slice(sorted, func(i, j int) bool {
				return sorted[i].Date.Before(sorted[j].Date)
			})
			delete(interestMonths, currentMonthKey)
			break
		}
	}

	// Percorre do mês de início até o mês corrente (inclusive).
	for y, m := startYear, startMonth; ; {
		mk := fmt.Sprintf("%04d-%02d", y, int(m))
		isCurrentMonth := mk == currentMonthKey

		if !interestMonths[mk] {
			// Saldo no início do mês: último entry com date < início do mês atual.
			monthStart := time.Date(y, m, 1, 0, 0, 0, 0, time.UTC)
			var balanceAtStart float64
			for _, e := range sorted {
				if e.Date.UTC().Before(monthStart) {
					balanceAtStart = e.Balance
				}
			}

			if balanceAtStart > 0 {
				amount := truncate2(balanceAtStart * existing.MonthlyRate)
				if amount != 0 {
					entryDate := time.Date(y, m, 1, 0, 0, 0, 0, time.UTC)
					note := "rendimento automático"
					toInsert = append(toInsert, models.InvestmentEntry{
						Date:   entryDate,
						Amount: amount,
						Type:   "interest",
						Note:   note,
					})
					// Atualiza sorted em memória para que meses subsequentes usem o saldo correto.
					var runBal float64
					if len(sorted) > 0 {
						runBal = sorted[len(sorted)-1].Balance
					}
					runBal = math.Round((runBal+amount)*100) / 100
					sorted = append(sorted, models.InvestmentEntry{
						Date:    entryDate,
						Amount:  amount,
						Balance: runBal,
						Type:    "interest",
						Note:    note,
					})
					sort.Slice(sorted, func(i, j int) bool {
						return sorted[i].Date.Before(sorted[j].Date)
					})
				}
			}
		}

		// Avança mês.
		m++
		if m > 12 {
			m = 1
			y++
		}

		if isCurrentMonth {
			break
		}
		if y > now.Year() || (y == now.Year() && int(m) > int(now.Month())+1) {
			break
		}
	}

	updated, err := h.repo.Accrue(c.Request.Context(), existing.ID, toInsert)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated, "accrued": len(toInsert)})
}

// DELETE /api/investments/:id/history — remove um entry do histórico pelo date+type.
func (h *InvestmentHandler) DeleteHistoryEntry(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	var input struct {
		Date string `json:"date"`
		Type string `json:"type"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.Date == "" || input.Type == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "date e type são obrigatórios"})
		return
	}

	entryDate := parseFlexibleDate(input.Date)

	updated, err := h.repo.DeleteHistoryEntry(c.Request.Context(), existing.ID, entryDate, input.Type)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// PUT /api/investments/:id/history — atualiza o amount de um entry de interesse.
func (h *InvestmentHandler) UpdateHistoryEntry(c *gin.Context) {
	existing, err := h.resolveInvestment(c)
	if err != nil {
		return
	}

	var input struct {
		Date   string  `json:"date"`
		Amount float64 `json:"amount"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.Date == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "date é obrigatório"})
		return
	}

	entryDate := parseFlexibleDate(input.Date)

	updated, err := h.repo.ReplaceHistoryEntry(c.Request.Context(), existing.ID, entryDate, input.Amount)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}
