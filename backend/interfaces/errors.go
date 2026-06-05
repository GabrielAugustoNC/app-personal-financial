package interfaces

import "errors"

var (
	ErrForbidden = errors.New("acesso negado: recurso não pertence ao usuário")
	ErrNotFound  = errors.New("recurso não encontrado")
)
