# 14: Percursos de ponta a ponta

**What to build:** Dois testes no navegador, com a ferramenta escolhida na fatia 01, que percorrem os dois caminhos centrais do sistema pela interface real. São a rede de segurança da interface, que não tem testes unitários.

Especificação: `.scratch/intervo-v1/spec.md` (Testing Decisions).

**Blocked by:** 05, 09

**Status:** ready-for-agent

- [ ] Percurso do negócio: um Usuário de negócio entra, abre um Chamado, vê o status evoluir de Aberto a Concluído conforme o Time trabalha, vê a Previsão e a Linha do tempo, e não encontra Comentário interno nem acesso ao Quadro
- [ ] Percurso do Time: o Administrador faz a Triagem de um Chamado, um Desenvolvedor cria Itens, monta e inicia uma Sprint, move os Itens no Quadro até Concluído e encerra a Sprint
- [ ] Os testes rodam contra um banco de teste limpo e criam os próprios dados
- [ ] Os testes rodam com um único comando documentado
- [ ] Os testes localizam elementos por papel e texto acessível, não por classes de estilo
