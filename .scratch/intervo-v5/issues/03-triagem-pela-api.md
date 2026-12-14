# 03: Triagem e ciclo do Time pela API

**What to build:** A Triagem e as decisões do Time sobre Chamados: listar o que aguarda Triagem, aceitar, recusar, repassar Chamado externo, mesclar e reabrir.

Especificação: `.scratch/intervo-v5/spec.md` (história 4).

**Blocked by:** 01

**Status:** done

- [x] `GET /triagem`
- [x] `POST /chamados/:id/aceitar`, `/recusar` (`{motivo, duplicadoDeId?}`), `/repassar`, `/mesclar` (`{originalId}`), `/reabrir` (`{motivo}`)
- [x] Testes de rota e de papel
- [x] `docs/api.md`

## Notas da implementação

- `/reabrir` segue o caso de uso, não o `{motivo}` do ticket: `reabrirChamado` não tem motivo. O corpo é `{}` para Recusado e `{itemId}` ou `{novoItem: {titulo, tipo, descricao?}}` para Concluído, como as opções da tela.
- Testes em `src/servidor/api-triagem.test.ts`: o ciclo do Gerente (aceitar, recusar, mesclar, reabrir), o repasse pelo negócio e os papéis que recebem 404.
