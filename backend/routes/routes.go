package routes

import (
	"context"

	"github.com/user/financas-api/handlers"
	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/repositories"
	"github.com/user/financas-api/services"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/mongo"
)

func Setup(router *gin.Engine, db *mongo.Database) {

	router.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://localhost:5174", "http://financas.local"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	// ---- Composition Root ----
	userRepo := repositories.NewMongoUserRepository(db)
	authService := services.NewAuthService(userRepo)
	authHandler := handlers.NewAuthHandler(authService)

	transactionRepo := repositories.NewMongoTransactionRepository(db)
	transactionService := services.NewTransactionService(transactionRepo)
	transactionHandler := handlers.NewTransactionHandler(transactionService)

	analyticsRepo := repositories.NewMongoAnalyticsRepository(db)
	analyticsService := services.NewAnalyticsService(analyticsRepo)
	analyticsHandler := handlers.NewAnalyticsHandler(analyticsService)
	annualReportRepo := repositories.NewMongoAnnualReportRepository(db)
	annualReportHandler := handlers.NewAnnualReportHandler(annualReportRepo)

	walletRepo := repositories.NewMongoWalletRepository(db)
	walletService := services.NewWalletService(walletRepo)
	walletHandler := handlers.NewWalletHandler(walletService)

	categoryRepo := repositories.NewMongoCategoryRepository(db)
	categoryService := services.NewCategoryService(categoryRepo, transactionRepo)
	categoryHandler := handlers.NewCategoryHandler(categoryService, transactionService)

	// EnsureDefaults exige userID — busca o admin para inicializar as categorias padrão.
	userRepoConcrete := repositories.NewMongoUserRepositoryConcrete(db)
	if admin, err := userRepoConcrete.FindFirstAdmin(context.Background()); err == nil && admin != nil {
		_ = categoryService.EnsureDefaults(context.Background(), admin.ID)
	}

	// CardDetail: handler usa o repositório direto, sem service intermediário.
	cardDetailRepo := repositories.NewMongoCardDetailRepository(db)
	cardDetailHandler := handlers.NewCardDetailHandler(cardDetailRepo)

	// GoalService agora recebe transactionRepo para calcular gasto real por categoria.
	goalRepo := repositories.NewMongoGoalRepository(db)
	goalService := services.NewGoalService(goalRepo, transactionRepo)
	goalHandler := handlers.NewGoalHandler(goalService)

	recurringSvc := services.NewRecurringService(transactionRepo)
	recurringHandler := handlers.NewRecurringHandler(recurringSvc)

	// Compromissos financeiros (empréstimos, financiamentos).
	commitmentRepo := repositories.NewMongoCommitmentRepository(db)
	commitmentHandler := handlers.NewCommitmentHandler(commitmentRepo)

	// Simulações de quitação antecipada.
	settlementSimRepo := repositories.NewMongoSettlementSimulationRepository(db)
	settlementSimHandler := handlers.NewSettlementSimulationHandler(settlementSimRepo)

	// Investimentos — aportes manuais, juros compostos e metas progressivas.
	investmentRepo := repositories.NewMongoInvestmentRepository(db)
	investmentHandler := handlers.NewInvestmentHandler(investmentRepo)

	// ---- Rotas públicas ----
	authPublic := router.Group("/api/auth")
	{
		authPublic.POST("/register", authHandler.Register)
		authPublic.POST("/login", authHandler.Login)
	}

	// ---- Rotas protegidas ----
	api := router.Group("/api")
	api.Use(middleware.Auth(authService))
	{
		api.GET("/auth/me", authHandler.Me)

		tx := api.Group("/transactions")
		{
			tx.GET("", transactionHandler.GetAll)
			tx.GET("/summary", transactionHandler.GetSummary)
			tx.GET("/:id", transactionHandler.GetByID)
			tx.POST("", transactionHandler.Create)
			tx.POST("/bulk-import", transactionHandler.BulkImport)
			tx.PUT("/:id", transactionHandler.Update)
			tx.DELETE("/:id", transactionHandler.Delete)
			tx.GET("/:id/card-details", cardDetailHandler.GetByTransaction)
			tx.POST("/:id/card-details", cardDetailHandler.Import)
		}

		api.GET("/analytics/overview", analyticsHandler.GetOverview)
		api.GET("/analytics/annual", annualReportHandler.GetAnnualReport)

		w := api.Group("/wallet")
		{
			w.GET("", walletHandler.Get)
			w.PUT("", walletHandler.Update)
			w.GET("/history", walletHandler.GetHistory)
		}

		cat := api.Group("/categories")
		{
			cat.GET("", categoryHandler.GetAll)
			cat.POST("", categoryHandler.Create)
			cat.PUT("/:id", categoryHandler.Update)
			cat.DELETE("/:id", categoryHandler.Delete)
			cat.POST("/bulk-update", categoryHandler.UpdateCategoryBulk)
			cat.POST("/:id/migrate", categoryHandler.Migrate)
		}

		goals := api.Group("/goals")
		{
			goals.GET("", goalHandler.GetAll)
			goals.POST("", goalHandler.Upsert)
			goals.DELETE("/:id", goalHandler.Delete)
		}

		api.POST("/recurring/process", recurringHandler.ProcessDue)

		comm := api.Group("/commitments")
		{
			comm.GET("", commitmentHandler.GetAll)
			comm.POST("", commitmentHandler.Create)
			comm.PUT("/:id", commitmentHandler.Update)
			comm.DELETE("/:id", commitmentHandler.Delete)
			comm.PATCH("/:id/pay", commitmentHandler.Pay)
			comm.PATCH("/:id/undo", commitmentHandler.Undo)
		}

		ss := api.Group("/settlement-simulations")
		{
			ss.GET("", settlementSimHandler.GetAll)
			ss.POST("", settlementSimHandler.Create)
			ss.PUT("/:id", settlementSimHandler.Update)
			ss.DELETE("/:id", settlementSimHandler.Delete)
		}

		inv := api.Group("/investments")
		{
			inv.GET("", investmentHandler.GetAll)
			inv.POST("", investmentHandler.Create)
			inv.PUT("/:id", investmentHandler.Update)
			inv.DELETE("/:id", investmentHandler.Delete)
			inv.POST("/:id/deposit", investmentHandler.Deposit)
			inv.POST("/:id/interest", investmentHandler.Interest)
			inv.POST("/:id/accrue", investmentHandler.Accrue)
			inv.DELETE("/:id/history", investmentHandler.DeleteHistoryEntry)
			inv.PUT("/:id/history", investmentHandler.UpdateHistoryEntry)
		}
	}
}
