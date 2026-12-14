# 01: Base da API

**What to build:** A tabela de rotas com um único arquivo de rota que despacha para ela, as seis rotas atuais migradas sem mudança, `GET /api/v1/eu`, 404 e 405 para caminhos e métodos desconhecidos, e o teste que confere a documentação.

Especificação: `.scratch/intervo-v5/spec.md` (histórias 1 e 2; "Autenticação e alcance", "Rotas", "Documentação").

**Blocked by:** nenhum

**Status:** done

- [x] `src/app/api/v1/[...caminho]/route.ts` despachando para a tabela de `rotas-da-api.ts`
- [x] Seis rotas atuais migradas, com os testes existentes passando sem mudança
- [x] `GET /api/v1/eu`
- [x] 404 para caminho desconhecido; 405 com `Allow` para método não aceito
- [x] Toda rota que não é `GET` exige escopo de escrita
- [x] Teste: toda rota da tabela aparece em `docs/api.md`

## Notas da implementação

- `responderARotaDaApi` (em `rotas-da-api.ts`) acha a rota pelo caminho e depois pelo método. Caminho sem rota dá 404 antes de conferir o token, porque a lista de rotas é pública em `docs/api.md`. Caminho com rota e método errado dá 405 com `Allow`.
- O escopo de escrita sai do método: toda rota que não é `GET` passa `escrita: true` para `responderDaApi`. Um teste percorre a tabela e confere 403 com token só de leitura em todas elas.
- `responderDaApi` passou a entregar também o escopo do token à função, para `GET /eu` responder `escrita`.
- Os testes antigos mantiveram as asserções; só a chamada mudou: um objeto `api` no próprio teste monta o pedido no caminho real e entrega ao despachante.
- O `route.ts` único exporta o despachante para GET, POST, PATCH, PUT e DELETE, para o 405 sair com o nosso `Allow` e não com a resposta padrão do Next.
- Nenhum termo novo no `GLOSSARY.md`.
