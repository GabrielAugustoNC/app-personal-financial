package handlers

import (
	"math"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/models"
	"github.com/user/financas-api/repositories"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type CardDetailHandler struct {
	repo *repositories.MongoCardDetailRepository
}

func NewCardDetailHandler(repo *repositories.MongoCardDetailRepository) *CardDetailHandler {
	return &CardDetailHandler{repo: repo}
}

// GET /api/transactions/:id/card-details
func (h *CardDetailHandler) GetByTransaction(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	txID, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"})
		return
	}

	detail, err := h.repo.FindByTransactionID(c.Request.Context(), userID, txID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": detail})
}

// POST /api/transactions/:id/card-details
// Recebe a lista de itens (vindos do CSV parseado no frontend),
// calcula totais e persiste como detalhe da fatura.
func (h *CardDetailHandler) Import(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	txID, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"})
		return
	}

	var input models.ImportCardDetailInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if len(input.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "nenhum item recebido"})
		return
	}

	// Calcula o total alocado (soma dos itens importados)
	var allocated float64
	for _, item := range input.Items {
		allocated += item.Amount
	}
	allocated = math.Round(allocated*100) / 100

	detail := &models.CardDetail{
		UserID:         userID,
		TransactionID:  txID,
		Items:          input.Items,
		InvoiceTotal:   input.InvoiceTotal,
		AllocatedTotal: allocated,
		Remaining:      math.Round((input.InvoiceTotal-allocated)*100) / 100,
	}

	saved, err := h.repo.Upsert(c.Request.Context(), detail)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": saved})
}
