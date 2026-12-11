# 13: Anexos

**What to build:** O Usuário de negócio anexa imagens e documentos ao abrir um Chamado, e qualquer pessoa vinculada ao Projeto anexa arquivos a um comentário. Os arquivos ficam no disco do servidor, fora da pasta pública, atrás de uma interface estreita de armazenamento com versão em memória para os testes. O download passa pela aplicação, que só entrega o arquivo a quem pode ver o Chamado ou o comentário correspondente.

Especificação: `.scratch/intervo-v1/spec.md` (histórias 15, 34).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] É possível anexar um ou mais arquivos na abertura do Chamado e em um comentário
- [ ] Tipos aceitos e tamanho máximo vêm de configuração e são validados no servidor; arquivo fora do limite é recusado com mensagem clara
- [ ] Os arquivos são gravados fora da pasta pública, com nome interno que não depende do nome enviado pelo usuário
- [ ] O download exige sessão e vínculo ao Projeto; testes cobrem a recusa para usuário de outro Projeto
- [ ] Anexo de Comentário interno não é listado nem entregue a Usuário de negócio; um teste cobre isso
- [ ] A página do Chamado lista os anexos com nome original e tamanho; imagens têm pré-visualização
- [ ] O arquivo é entregue com o tipo de conteúdo correto e sem permitir execução no navegador
- [ ] Anexos não são apagados
