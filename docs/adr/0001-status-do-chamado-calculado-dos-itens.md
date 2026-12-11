# Status do chamado calculado a partir dos itens

O **Usuário de negócio** acompanha o **Chamado**, mas o trabalho acontece nos **Itens**. Decidimos que, de Planejado em diante, o **Status do chamado** não é editado por ninguém: ele é sempre derivado da situação dos **Itens** vinculados, nos dois sentidos. Assim o que o negócio vê nunca diverge do que o **Time** está de fato fazendo, e ninguém precisa lembrar de atualizar o chamado.

As regras:

- **Planejado**: pelo menos um **Item** está em uma **Sprint**.
- **Em desenvolvimento**: pelo menos um **Item** saiu de A fazer.
- **Concluído**: todos os **Itens** estão concluídos.
- Se todos os **Itens** voltam ao **Backlog**, o chamado volta para Em análise e fica sem **Previsão**.

Aberto, Em análise e Recusado continuam manuais, porque são resultado da **Triagem** e não dependem de **Itens**.

## Considered Options

- **Status manual, atualizado pelo Administrador**: mais flexível, mas depende de disciplina e deixa o portal do negócio desatualizado quando alguém esquece. Rejeitado porque a confiança do negócio no portal é o motivo de o sistema existir.
- **Status manual com sugestão automática**: mantém a flexibilidade, mas preserva a possibilidade de divergência que queremos eliminar.

## Consequences

- Não há etapa de aceite pelo negócio: o **Chamado** fecha sozinho quando o último **Item** termina. Discordância entra por **Comentário público** e **Reabertura**.
- Um **Chamado** aceito na **Triagem** fica em Em análise até ter um **Item** em **Sprint**, mesmo que já tenha **Itens** no **Backlog**.
- Corrigir o status de um chamado significa corrigir os **Itens**; não existe ajuste direto.
