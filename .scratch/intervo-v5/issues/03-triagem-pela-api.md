# 03: Triagem e ciclo do Time pela API

**What to build:** A Triagem e as decisões do Time sobre Chamados: listar o que aguarda Triagem, aceitar, recusar, repassar Chamado externo, mesclar e reabrir.

Especificação: `.scratch/intervo-v5/spec.md` (história 4).

**Blocked by:** 01

**Status:** todo

- [ ] `GET /triagem`
- [ ] `POST /chamados/:id/aceitar`, `/recusar` (`{motivo, duplicadoDeId?}`), `/repassar`, `/mesclar` (`{originalId}`), `/reabrir` (`{motivo}`)
- [ ] Testes de rota e de papel
- [ ] `docs/api.md`
