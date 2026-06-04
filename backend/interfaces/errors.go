package interfaces

import "errors"

// Erros de domínio reutilizáveis entre serviços.
var (
	ErrForbidden = errors.New("acesso negado: recurso não pertence ao usuário")
	ErrNotFound  = errors.New("recurso não encontrado")
)
