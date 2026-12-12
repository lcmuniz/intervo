/**
 * Roteiro que preenche a descrição quando o Chamado é do tipo problema. Fica num módulo
 * sem dependências porque a tela o usa no navegador e a validação o usa no servidor.
 */
export const ROTEIRO_DE_PROBLEMA = `Passos para reproduzir:
1. 

Resultado esperado:


Resultado obtido:
`;

/** O roteiro sem nenhuma alteração conta como descrição vazia. Compara ignorando espaços e quebras de linha. */
export const ehRoteiroIntacto = (texto: string) =>
  texto.replace(/\s+/g, "") === ROTEIRO_DE_PROBLEMA.replace(/\s+/g, "");
