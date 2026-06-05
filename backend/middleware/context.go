package middleware

import (
	"errors"
	"github.com/user/financas-api/models"
	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

const ContextKeyUser = "user"

func GetUserID(c *gin.Context) (primitive.ObjectID, error) {
	raw, exists := c.Get(ContextKeyUser)
	if !exists { return primitive.NilObjectID, errors.New("usuário não autenticado") }
	user, ok := raw.(*models.User)
	if !ok { return primitive.NilObjectID, errors.New("contexto de usuário inválido") }
	return user.ID, nil
}

func GetUser(c *gin.Context) (*models.User, error) {
	raw, exists := c.Get(ContextKeyUser)
	if !exists { return nil, errors.New("usuário não autenticado") }
	user, ok := raw.(*models.User)
	if !ok { return nil, errors.New("contexto de usuário inválido") }
	return user, nil
}
