package handlers

import (
	"net/http"

	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/models"
	"github.com/user/financas-api/repositories"
	"github.com/user/financas-api/interfaces"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type CardDetailHandler struct {
	repo      *repositories.MongoCardDetailRepository
	txService interfaces.TransactionService
}

func NewCardDetailHandler(repo *repositories.MongoCardDetailRepository, txService interfaces.TransactionService) *CardDetailHandler {
	return &CardDetailHandler{repo: repo, txService: txService}
}

func (h *CardDetailHandler) GetByTransaction(c *gin.Context) {
	txID, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	detail, err := h.repo.GetByTransactionID(c.Request.Context(), txID)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": detail})
}

func (h *CardDetailHandler) Import(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	txID, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	var input struct {
		Items []models.CardDetailItem `json:"items"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	detail := &models.CardDetail{
		UserID:        userID,
		TransactionID: txID,
		Items:         input.Items,
	}

	saved, err := h.repo.Upsert(c.Request.Context(), detail)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": saved})
}
