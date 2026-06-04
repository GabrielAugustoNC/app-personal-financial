package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/repositories"
	"github.com/gin-gonic/gin"
)

type AnnualReportHandler struct {
	repo *repositories.MongoAnnualReportRepository
}

func NewAnnualReportHandler(repo *repositories.MongoAnnualReportRepository) *AnnualReportHandler {
	return &AnnualReportHandler{repo: repo}
}

func (h *AnnualReportHandler) GetAnnualReport(c *gin.Context) {
	userID, err := middleware.GetUserID(c)
	if err != nil { c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()}); return }

	year := time.Now().Year()
	if y := c.Query("year"); y != "" {
		if parsed, err := strconv.Atoi(y); err == nil && parsed >= 2000 { year = parsed }
	}

	report, err := h.repo.GetAnnualReport(c.Request.Context(), userID, year)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": report})
}
