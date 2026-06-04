package handlers

import (
	"net/http"
	"strconv"

	"github.com/user/financas-api/interfaces"
	"github.com/user/financas-api/middleware"
	"github.com/gin-gonic/gin"
)

type AnalyticsHandler struct {
	service interfaces.AnalyticsService
}

func NewAnalyticsHandler(service interfaces.AnalyticsService) *AnalyticsHandler {
	return &AnalyticsHandler{service: service}
}

func (h *AnalyticsHandler) GetOverview(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	months := 6
	if m := c.Query("months"); m != "" {
		if parsed, err := strconv.Atoi(m); err == nil && parsed > 0 { months = parsed }
	}

	overview, err := h.service.GetOverview(c.Request.Context(), userID, months)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": overview})
}
