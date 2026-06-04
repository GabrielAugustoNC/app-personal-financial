package handlers

import (
	"net/http"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/models"
	"github.com/gin-gonic/gin"
)

type WalletHandler struct {
	service interfaces.WalletService
}

func NewWalletHandler(service interfaces.WalletService) *WalletHandler {
	return &WalletHandler{service: service}
}

func (h *WalletHandler) Get(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	wallet, err := h.service.Get(c.Request.Context(), userID)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": wallet})
}

func (h *WalletHandler) Update(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	var input models.UpdateWalletInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	wallet, err := h.service.Update(c.Request.Context(), userID, &input)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": wallet})
}
