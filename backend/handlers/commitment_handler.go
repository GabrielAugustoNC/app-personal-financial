package handlers

import (
	"net/http"

	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/models"
	"github.com/user/financas-api/repositories"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type CommitmentHandler struct {
	repo *repositories.MongoCommitmentRepository
}

func NewCommitmentHandler(repo *repositories.MongoCommitmentRepository) *CommitmentHandler {
	return &CommitmentHandler{repo: repo}
}

// GET /api/commitments
func (h *CommitmentHandler) GetAll(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	items, err := h.repo.FindAll(c.Request.Context(), userID)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// POST /api/commitments
func (h *CommitmentHandler) Create(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	var input models.CreateCommitmentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	item := &models.Commitment{
		UserID:            userID,
		Name:              input.Name,
		Description:       input.Description,
		Category:          input.Category,
		TotalAmount:       input.TotalAmount,
		InstallmentAmount: input.InstallmentAmount,
		TotalInstallments: input.TotalInstallments,
		PaidInstallments:  input.PaidInstallments,
		StartDate:         input.StartDate,
		Status:            models.CommitmentActive,
	}
	created, err := h.repo.Create(c.Request.Context(), item)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": created})
}

// PATCH /api/commitments/:id/pay — abate uma parcela
func (h *CommitmentHandler) Pay(c *gin.Context) {
	id, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	updated, err := h.repo.PayInstallment(c.Request.Context(), id)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	if updated == nil { c.JSON(http.StatusBadRequest, gin.H{"error": "Compromisso já está quitado"}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// PATCH /api/commitments/:id/undo — desfaz o último pagamento
func (h *CommitmentHandler) Undo(c *gin.Context) {
	id, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	updated, err := h.repo.UndoPayment(c.Request.Context(), id)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// PUT /api/commitments/:id
func (h *CommitmentHandler) Update(c *gin.Context) {
	id, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	var input models.CreateCommitmentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	updated, err := h.repo.Update(c.Request.Context(), id, map[string]interface{}{
		"name":               input.Name,
		"description":        input.Description,
		"category":           input.Category,
		"total_amount":       input.TotalAmount,
		"installment_amount": input.InstallmentAmount,
		"total_installments": input.TotalInstallments,
		"paid_installments":  input.PaidInstallments,
	})
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// DELETE /api/commitments/:id
func (h *CommitmentHandler) Delete(c *gin.Context) {
	id, err := primitive.ObjectIDFromHex(c.Param("id"))
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "ID inválido"}); return }

	if err := h.repo.Delete(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}
