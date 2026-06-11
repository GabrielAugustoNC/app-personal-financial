// context.go — helpers para extrair dados do usuário autenticado do contexto Gin.
package middleware

import (
	"errors"

	"github.com/user/financas-api/models"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// ContextKeyUser é a chave para o *models.User completo no contexto.
const ContextKeyUser = "user"

// GetUserID extrai o ObjectID do usuário autenticado.
// Suporta tanto *models.User (novo middleware) quanto string/ObjectID (legado).
func GetUserID(c *gin.Context) (primitive.ObjectID, error) {
	// Tenta o novo formato: *models.User sob "user"
	if raw, exists := c.Get(ContextKeyUser); exists {
		if user, ok := raw.(*models.User); ok {
			return user.ID, nil
		}
	}
	// Fallback: user_id como string (formato antigo do middleware)
	if raw, exists := c.Get(ContextKeyUserID); exists {
		switch v := raw.(type) {
		case string:
			id, err := primitive.ObjectIDFromHex(v)
			if err == nil { return id, nil }
		case primitive.ObjectID:
			return v, nil
		}
	}
	return primitive.NilObjectID, errors.New("usuário não autenticado")
}

// GetUser retorna o *models.User completo do contexto.
// Requer que o middleware tenha buscado o usuário no banco.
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
