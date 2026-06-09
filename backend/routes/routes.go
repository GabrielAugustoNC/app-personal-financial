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

	// ---- Repositories ----
	userRepo        := repositories.NewMongoUserRepositoryConcrete(db)
	transactionRepo := repositories.NewMongoTransactionRepository(db)
	analyticsRepo   := repositories.NewMongoAnalyticsRepository(db)
	walletRepo      := repositories.NewMongoWalletRepository(db)
	categoryRepo    := repositories.NewMongoCategoryRepository(db)
	cardDetailRepo  := repositories.NewMongoCardDetailRepository(db)
	goalRepo        := repositories.NewMongoGoalRepository(db)
	annualRepo      := repositories.NewMongoAnnualReportRepository(db)
	commitmentRepo  := repositories.NewMongoCommitmentRepository(db)

	// ---- Services ----
	authService        := services.NewAuthService(userRepo)
	transactionService := services.NewTransactionService(transactionRepo)
	analyticsService   := services.NewAnalyticsService(analyticsRepo)
	walletService      := services.NewWalletService(walletRepo)
	categoryService    := services.NewCategoryService(categoryRepo)
	goalService        := services.NewGoalService(goalRepo)
	recurringService   := services.NewRecurringService(transactionRepo)
	userMgmtService    := services.NewUserManagementService(
		userRepo, transactionRepo, categoryRepo, goalRepo,
		walletRepo, cardDetailRepo, categoryService,
	)

	// Categorias padrão para admin no startup
	if admin, err := userRepo.FindFirstAdmin(context.Background()); err == nil && admin != nil {
		_ = categoryService.EnsureDefaults(context.Background(), admin.ID)
	}

	// ---- Handlers ----
	authHandler        := handlers.NewAuthHandler(authService)
	transactionHandler := handlers.NewTransactionHandler(transactionService)
	analyticsHandler   := handlers.NewAnalyticsHandler(analyticsService)
	walletHandler      := handlers.NewWalletHandler(walletService)
	categoryHandler    := handlers.NewCategoryHandler(categoryService, transactionService)
	cardDetailHandler  := handlers.NewCardDetailHandler(cardDetailRepo, transactionService)
	goalHandler        := handlers.NewGoalHandler(goalService)
	annualHandler      := handlers.NewAnnualReportHandler(annualRepo)
	recurringHandler   := handlers.NewRecurringHandler(recurringService)
	userHandler        := handlers.NewUserHandler(userMgmtService)
	commitmentHandler  := handlers.NewCommitmentHandler(commitmentRepo)

	// ---- Rotas públicas ----
	auth := router.Group("/api/auth")
	{
		auth.POST("/register", authHandler.Register)
		auth.POST("/login",    authHandler.Login)
	}

	// ---- Rotas protegidas ----
	api := router.Group("/api")
	api.Use(middleware.Auth(authService))
	{
		api.GET("/auth/me", authHandler.Me)

		tx := api.Group("/transactions")
		{
			tx.GET("",                   transactionHandler.GetAll)
			tx.GET("/summary",           transactionHandler.GetSummary)
			tx.GET("/:id",               transactionHandler.GetByID)
			tx.POST("",                  transactionHandler.Create)
			tx.POST("/bulk-import",      transactionHandler.BulkImport)
			tx.PUT("/:id",               transactionHandler.Update)
			tx.DELETE("/:id",            transactionHandler.Delete)
			tx.GET("/:id/card-details",  cardDetailHandler.GetByTransaction)
			tx.POST("/:id/card-details", cardDetailHandler.Import)
		}

		api.GET("/analytics/overview", analyticsHandler.GetOverview)
		api.GET("/analytics/annual",   annualHandler.GetAnnualReport)

		w := api.Group("/wallet")
		{
			w.GET("", walletHandler.Get)
			w.PUT("", walletHandler.Update)
		}

		cat := api.Group("/categories")
		{
			cat.GET("",              categoryHandler.GetAll)
			cat.POST("",             categoryHandler.Create)
			cat.DELETE("/:id",       categoryHandler.Delete)
			cat.POST("/bulk-update", categoryHandler.UpdateCategoryBulk)
		}

		goals := api.Group("/goals")
		{
			goals.GET("",        goalHandler.GetAll)
			goals.POST("",       goalHandler.Upsert)
			goals.DELETE("/:id", goalHandler.Delete)
		}

		api.POST("/recurring/process", recurringHandler.ProcessDue)

		comm := api.Group("/commitments")
		{
			comm.GET("",            commitmentHandler.GetAll)
			comm.POST("",           commitmentHandler.Create)
			comm.PUT("/:id",        commitmentHandler.Update)
			comm.DELETE("/:id",     commitmentHandler.Delete)
			comm.PATCH("/:id/pay",  commitmentHandler.Pay)
			comm.PATCH("/:id/undo", commitmentHandler.Undo)
		}

		users := api.Group("/users")
		{
			users.GET("",         userHandler.ListUsers)
			users.POST("",        userHandler.CreateUser)
			users.POST("/import", userHandler.ImportData)
		}
	}
}
