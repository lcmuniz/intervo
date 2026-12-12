# 05: Editar e desarquivar Projeto

**What to build:** O Administrador corrige o nome e a descrição de um Projeto e desarquiva um Projeto arquivado, que volta às listas com tudo o que tinha.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 8 e 9).

**Blocked by:** nenhum

**Status:** todo

- [ ] Caso de uso `editarProjeto`, só para Administrador; nome vazio é recusado
- [ ] Caso de uso `desarquivarProjeto`, só para Administrador; limpa `arquivadoEm`
- [ ] A lista de Projetos do Administrador mostra os arquivados num filtro próprio, de onde se desarquiva
- [ ] Desarquivar restaura o acesso de quem continua vinculado, sem refazer vínculos
- [ ] O formulário público volta a oferecer o Projeto desarquivado
