// Handler de investimentos — expõe CRUD + aportes + rendimentos.
// Segue o padrão do commitment_handler: handler usa o repositório direto,
// sempre validando middleware.GetUserID e a propriedade do documento.
package handlers

import (
	"net/http"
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
