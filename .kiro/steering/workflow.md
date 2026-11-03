---
inclusion: always
---

# Regras de Workflow

## Builds e compilação

**Nunca execute builds, compilações ou verificações de tipo automaticamente.**

Isso inclui, mas não se limita a:
- `tsc`, `tsc --noEmit`
- `vite build`, `npm run build`
- `go build`, `go vet`
- qualquer script de deploy ou CI

Após fazer alterações no código, oriente o usuário a rodar o comando manualmente com a sintaxe exata, por exemplo:

> Para verificar erros de TypeScript, rode no terminal dentro de `frontend/`:
> ```
> node node_modules/typescript/bin/tsc --noEmit
> ```

Essa regra existe para economizar créditos de execução. Nunca desvie dela, mesmo que pareça útil verificar o build.
