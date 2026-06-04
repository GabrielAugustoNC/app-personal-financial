// context.go — helpers para extrair dados do contexto Gin.
package middleware

import (
	"errors"

	"github.com/user/financas-api/models"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

const ContextKeyUser = "user"

// GetUserID extrai o ObjectID do usuário autenticado do contexto Gin.
// Retorna erro se o token não estiver presente ou for inválido.
func GetUserID(c *gin.Context) (primitive.ObjectID, error) {
	raw, exists := c.Get(ContextKeyUser)
	if !exists {
		return primitive.NilObjectID, errors.New("usuário não autenticado")
	}
	user, ok := raw.(*models.User)
	if !ok {
		return primitive.NilObjectID, errors.New("contexto de usuário inválido")
	}
	return user.ID, nil
}

// GetUser retorna o usuário completo do contexto Gin.
func GetUser(c *gin.Context) (*models.User, error) {
	raw, exists := c.Get(ContextKeyUser)
	if !exists {
		return nil, errors.New("usuário não autenticado")
	}
	user, ok := raw.(*models.User)
	if !ok {
		return nil, errors.New("contexto de usuário inválido")
	}
	return user, nil
}
