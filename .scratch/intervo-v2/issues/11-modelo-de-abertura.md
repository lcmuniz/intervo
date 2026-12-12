# 11: Modelo de abertura para problema

**What to build:** Ao escolher o tipo problema, na abertura interna ou no formulário público, a descrição vem preenchida com um roteiro: passos para reproduzir, resultado esperado e resultado obtido. Nenhum campo novo no banco.

Especificação: `.scratch/intervo-v2/spec.md` (história 16; "Modelo de abertura").

**Blocked by:** nenhum

**Status:** done

- [x] O roteiro aparece só se a descrição estiver vazia ou intacta; trocar o tipo não apaga texto que a pessoa escreveu
- [x] Vale para `/projetos/[id]/chamados/novo` e para `/abrir-chamado`
- [x] Um roteiro que não foi alterado é tratado como descrição vazia na validação

## Notas da implementação

- O roteiro fica em `src/casos-de-uso/roteiro-de-problema.ts`, módulo sem dependências para poder ir ao navegador. `ehRoteiroIntacto` compara ignorando espaços e quebras de linha, então o CRLF do navegador não atrapalha.
- `DescricaoDoChamado` (client) escuta a troca do tipo no próprio formulário. Ao escolher Problema, preenche se a descrição estiver vazia ou com o roteiro intacto; ao trocar para Funcionalidade, tira o roteiro intacto. Texto escrito pela pessoa nunca é apagado.
- `validarConteudo` recusa o roteiro intacto com "Informe a descrição.", o que vale para a abertura interna, a pública e a edição.
