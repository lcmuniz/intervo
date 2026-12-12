# 05: Editar e desarquivar Projeto

**What to build:** O Administrador corrige o nome e a descrição de um Projeto e desarquiva um Projeto arquivado, que volta às listas com tudo o que tinha.

Especificação: `.scratch/intervo-v2/spec.md` (histórias 8 e 9).

**Blocked by:** nenhum

**Status:** done

- [x] Caso de uso `editarProjeto`, só para Administrador; nome vazio é recusado
- [x] Caso de uso `desarquivarProjeto`, só para Administrador; limpa `arquivadoEm`
- [x] A lista de Projetos do Administrador mostra os arquivados num filtro próprio, de onde se desarquiva
- [x] Desarquivar restaura o acesso de quem continua vinculado, sem refazer vínculos
- [x] O formulário público volta a oferecer o Projeto desarquivado

Notas da implementação:

- A edição fica em Configurações, numa seção só do Administrador. Projeto arquivado não é editado: é preciso desarquivar antes.
- Desarquivar pela seção recolhível "Projetos arquivados" da página inicial ou pela aba Pessoas do próprio Projeto.
