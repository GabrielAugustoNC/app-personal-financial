// user_handler.go — endpoints de gestão de usuários e importação de dados.
// Rotas protegidas: apenas usuários com is_admin podem listar e criar usuários.
package handlers

import (
	"net/http"

	"github.com/user/financas-api/middleware"
	"github.com/user/financas-api/services"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type UserHandler struct {
	service *services.UserManagementService
}

func NewUserHandler(service *services.UserManagementService) *UserHandler {
	return &UserHandler{service: service}
}

// ListUsers retorna todos os usuários. Requer is_admin.
// GET /api/users
func (h *UserHandler) ListUsers(c *gin.Context) {
	if err := requireAdmin(c); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()}); return
	}

	users, err := h.service.ListUsers(c.Request.Context())
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusOK, gin.H{"success": true, "data": users})
}

// CreateUser cadastra um novo usuário. Requer is_admin.
// POST /api/users
func (h *UserHandler) CreateUser(c *gin.Context) {
	if err := requireAdmin(c); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()}); return
	}

	var input struct {
		Name     string `json:"name"     binding:"required"`
		Email    string `json:"email"    binding:"required,email"`
		Password string `json:"password" binding:"required,min=6"`
		IsAdmin  bool   `json:"is_admin"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	user, err := h.service.CreateUser(c.Request.Context(), input.Name, input.Email, input.Password, input.IsAdmin)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": user})
}

// ImportData copia todos os dados de um usuário para outro. Requer is_admin.
// POST /api/users/import
func (h *UserHandler) ImportData(c *gin.Context) {
	if err := requireAdmin(c); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()}); return
	}

	var input struct {
		FromUserID string `json:"from_user_id" binding:"required"`
		ToUserID   string `json:"to_user_id"   binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return
	}

	fromID, err := primitive.ObjectIDFromHex(input.FromUserID)
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "from_user_id inválido"}); return }

	toID, err := primitive.ObjectIDFromHex(input.ToUserID)
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "to_user_id inválido"}); return }

	imported, err := h.service.ImportData(c.Request.Context(), fromID, toID)
	if err != nil { c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()}); return }

	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"imported": imported,
		"message":  "Dados importados com sucesso",
	})
}

// requireAdmin verifica se o usuário do contexto é administrador.
func requireAdmin(c *gin.Context) error {
	user, err := middleware.GetUser(c)
	if err != nil { return err }
	if !user.IsAdmin {
		return gin.Error{Err: nil, Type: gin.ErrorTypePublic, Meta: "acesso restrito a administradores"}
	}
	return nil
}
