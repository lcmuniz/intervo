# O Chamado só fica Concluído depois do aceite do negócio

Pelo ADR 0001, o Chamado ficava Concluído no instante em que o Time concluía o último Item. Na prática o trabalho só termina quando quem pediu confere o resultado. Decidimos:

- **Novo status calculado, Em homologação.** Com todos os Itens concluídos, o Chamado fica Em homologação. Continua sendo derivado dos Itens, sem ação de ninguém do Time.
- **O aceite é o único fato manual novo.** O Chamado guarda `homologadoEm`. Com todos os Itens concluídos e o aceite registrado, o status é Concluído. Quem aceita ou reprova é o Solicitante; o Administrador pode fazê-lo no lugar dele, para o Chamado não travar na ausência da pessoa.
- **O aceite vale para o trabalho que foi conferido.** Sempre que o Chamado volta a ter trabalho por fazer (Reabertura, com Item devolvido ou novo), `homologadoEm` é apagado na mesma transação, em `comRecalculo`. O trabalho novo passa de novo pela homologação. Com o Chamado Em homologação, só o Gerente ou o Administrador devolve um Item no Quadro, para não interromper a conferência do negócio. Depois do aceite, o Quadro não tira o Item de Concluído: só a Reabertura.
- **A reprovação cria trabalho, não desfaz o que foi feito.** O motivo vira um Item do tipo Defeito no Backlog, ligado ao Chamado. Os Itens concluídos e a Sprint em que foram concluídos não mudam, e o progresso das Sprints não depende do negócio.
- **Sem prazo de resposta.** O Chamado espera Em homologação até alguém decidir.
- **Os Itens não ganham status novo.** O Quadro continua com quatro colunas: para o Time, Concluído é o fim do trabalho dele.

## Considered Options

- **Item com status Em homologação e quinta coluna no Quadro.** Rejeitado: o progresso da Sprint passaria a depender de quando o negócio responde, e o Time perderia a noção de trabalho terminado.
- **Reprovação devolve os Itens concluídos ao Backlog.** Rejeitado: reescreve o histórico de Sprints já encerradas.
- **Aceite automático depois de alguns dias.** Rejeitado por ora: exige uma rotina agendada e um prazo que ninguém pediu. O Administrador pode aceitar no lugar do Solicitante.

## Consequences

- Chamados que já estavam Concluídos antes desta mudança receberam `homologadoEm` na migração `0009` e continuam Concluídos.
- Depois de uma reprovação, o Chamado aparece como Em desenvolvimento sem Previsão até o Defeito entrar em uma Sprint, porque já tem Itens concluídos e um Item por fazer no Backlog.
