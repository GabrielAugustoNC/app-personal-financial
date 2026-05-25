package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/user/financas-api/repositories"
	"github.com/gin-gonic/gin"
)

// AnnualReportHandler gerencia o endpoint de relatório anual.
// Analogia .NET: [ApiController] ReportController : ControllerBase
type AnnualReportHandler struct {
	repo *repositories.MongoAnnualReportRepository
}

func NewAnnualReportHandler(repo *repositories.MongoAnnualReportRepository) *AnnualReportHandler {
	return &AnnualReportHandler{repo: repo}
}

// GetAnnualReport retorna o relatório consolidado de um ano.
// GET /api/analytics/annual?year=2026
// Se year não for informado, usa o ano atual.
func (h *AnnualReportHandler) GetAnnualReport(c *gin.Context) {
	year := time.Now().Year()
	if y := c.Query("year"); y != "" {
		if parsed, err := strconv.Atoi(y); err == nil && parsed >= 2000 {
			year = parsed
		}
	}

	report, err := h.repo.GetAnnualReport(c.Request.Context(), year)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": report})
}
