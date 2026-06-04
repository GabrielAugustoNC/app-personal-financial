package main

import (
	"context"
	"log"
	"time"

	"github.com/user/financas-api/config"
	"github.com/user/financas-api/repositories"
	"github.com/user/financas-api/routes"
	"github.com/user/financas-api/services"

	"github.com/gin-gonic/gin"
)

func main() {
	cfg := config.Load()

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	db, err := config.ConnectMongoDB(ctx, cfg)
	if err != nil {
		log.Fatalf("❌ Falha ao conectar ao MongoDB: %v", err)
	}
	log.Println("✅ Conectado ao MongoDB")

	// ---- Migração: atribui dados sem user_id ao primeiro admin ----
	// Encontra ou cria o usuário admin para receber os dados legados.
	userRepo := repositories.NewMongoUserRepositoryConcrete(db)
	admin, err := userRepo.FindFirstAdmin(context.Background())
	if err != nil {
		log.Printf("⚠️  Erro ao buscar admin: %v", err)
	} else if admin != nil {
		services.AssignOrphansToAdmin(context.Background(), db, admin.ID)
		log.Printf("✅ Migração: dados legados atribuídos ao admin '%s'", admin.Email)
	}

	// ---- Recorrências pendentes ----
	txRepo := repositories.NewMongoTransactionRepository(db)
	recurringSvc := services.NewRecurringService(txRepo)
	if created, err := recurringSvc.ProcessDue(context.Background()); err != nil {
		log.Printf("⚠️  Erro ao processar recorrências: %v", err)
	} else if created > 0 {
		log.Printf("🔁 %d transações recorrentes criadas", created)
	}

	// ---- Servidor ----
	router := gin.Default()
	routes.Setup(router, db)

	log.Printf("🚀 Servidor em http://localhost:%s", cfg.Port)
	if err := router.Run(":" + cfg.Port); err != nil {
		log.Fatalf("❌ Falha ao iniciar servidor: %v", err)
	}
}
